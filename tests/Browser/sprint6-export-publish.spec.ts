import { readFile, writeFile } from 'node:fs/promises'
import { expect, test, type Locator, type Page } from '@playwright/test'

test.use({ launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/local/bin/google-chrome' } })

async function download(page: Page, button: Locator) {
  const pending = page.waitForEvent('download')
  await button.click()
  const result = await pending
  return { bytes: await readFile(await result.path()), name: result.suggestedFilename() }
}

test('Studio exports all formats, validates ranges and packages multiple pages', async ({ page }, testInfo) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start with a blank canvas' }).click()
  await page.getByTitle('Add blank page').click()
  const trigger = page.getByTestId('export-menu-button')
  const modal = page.getByRole('dialog', { name: 'Export options' })
  const downloadButton = modal.getByTestId('export-download-btn')
  const signatures = {
    png: [0, '89504e470d0a1a0a'],
    jpeg: [0, 'ffd8ff'],
    webp: [8, Buffer.from('WEBP').toString('hex')],
    svg: [0, Buffer.from('<svg').toString('hex')],
    pdf: [0, Buffer.from('%PDF-1.4').toString('hex')],
  } as const

  for (const [format, [offset, signature]] of Object.entries(signatures)) {
    await trigger.click()
    await modal.getByLabel('Export format').selectOption(format)
    if (format !== 'svg') {
      const previous = await modal.locator('.publish-summary').textContent()
      await modal.getByLabel('Export scale').selectOption('2')
      if (format === 'png') await expect(modal.locator('.publish-summary')).not.toHaveText(previous!)
      if (format === 'jpeg' || format === 'webp') await modal.getByLabel('Export quality').fill('75')
    }
    if (['png', 'webp', 'svg'].includes(format)) await modal.getByLabel('Transparent background').check()
    await modal.getByLabel('Filename').fill('Sprint 6 / Demo!')
    const dimensions = (await modal.locator('.publish-summary').innerText()).match(/(\d+) × (\d+) px/)!.slice(1).map(Number)
    const result = await download(page, downloadButton)
    expect(result.name).toBe('sprint-6-demo.' + (format === 'jpeg' ? 'jpg' : format))
    expect(result.bytes.subarray(offset, offset + signature.length / 2).toString('hex')).toBe(signature)
    if (format === 'png') {
      expect([result.bytes.readUInt32BE(16), result.bytes.readUInt32BE(20)]).toEqual(dimensions)
      expect(result.bytes[25]).toBe(6)
    }
    if (format === 'svg') expect(result.bytes.toString()).not.toContain('width="100%"')
    if (format === 'pdf') expect(result.bytes.toString()).toContain('/Count 1 /Kids')
    await expect(modal).toBeHidden()
  }

  await trigger.click()
  await modal.getByLabel('Export format').selectOption('png')
  await modal.getByLabel('Page scope').selectOption('custom')
  await modal.getByLabel('Page range').fill('1-3')
  await expect(downloadButton).toBeDisabled()
  await expect(modal.getByRole('alert')).toContainText('between 1 and 2')
  await modal.getByLabel('Page range').fill('1-2')
  const zip = await download(page, downloadButton)
  expect(zip.name).toMatch(/\.zip$/)
  expect(zip.bytes.subarray(0, 4).toString('hex')).toBe('504b0304')
  expect(zip.bytes.readUInt16LE(zip.bytes.length - 12)).toBe(2)

  await trigger.click()
  await modal.getByLabel('Export format').selectOption('pdf')
  await modal.getByLabel('Page scope').selectOption('all')
  const pdf = await download(page, downloadButton)
  expect(pdf.name).toMatch(/\.pdf$/)
  expect(pdf.bytes.toString()).toContain('%PDF-1.4')
  expect(pdf.bytes.toString()).toContain('/Count 2 /Kids')
  await writeFile(testInfo.outputPath('multi-page.pdf'), pdf.bytes)
})

test('share links publish social previews, downloads and an embeddable viewer', async ({ page, request, context }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Start with a blank canvas' }).click()
  const title = page.getByRole('textbox', { name: 'Design name' })
  await title.fill('Publishing preview')
  await title.press('Tab')
  await page.getByTitle('Add blank page').click()
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const share = page.getByRole('dialog', { name: 'Share design' })
  const created = page.waitForResponse(response => response.url().endsWith('/share-links') && response.request().method() === 'POST')
  await share.getByRole('button', { name: 'Create link' }).click()
  const { url } = await (await created).json()
  const sharePath = new URL(url).pathname
  await share.getByText('Embed', { exact: true }).click()
  await expect(share.getByLabel('Embed code')).toHaveValue(/<iframe src=".*\/embed\/.*aspect-ratio:16\/9/)
  await share.getByLabel('Frame size').selectOption({ label: 'Fixed 640 × 360' })
  await expect(share.getByLabel('Embed code')).toHaveValue(/width="640" height="360"/)
  const embedPath = (await share.getByRole('link', { name: 'Preview embed' }).getAttribute('href'))!
  await page.goto(sharePath)
  await expect(page.getByRole('heading', { name: 'Publishing preview' })).toBeVisible()
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute('content', 'Publishing preview')
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', /\/preview\.png$/)
  const svg = await request.get(sharePath + '/preview.svg')
  expect(svg.ok()).toBe(true)
  expect(await svg.text()).toMatch(/^<svg/)
  const png = await request.get(sharePath + '/preview.png')
  expect(png.ok()).toBe(true)
  expect((await png.body()).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')

  for (const [name, signature] of [['PNG', '89504e47'], ['SVG', '3c737667'], ['PDF', '25504446']]) {
    await page.getByText('Download', { exact: true }).click()
    const result = await download(page, page.getByRole('button', { name, exact: true }))
    expect(result.bytes.subarray(0, 4).toString('hex')).toBe(signature)
  }
  const host = await context.newPage()
  const hostUrl = new URL('/up', embedPath)
  // An alternate loopback hostname gives Chrome a real cross-origin parent in local runs.
  if (hostUrl.hostname === '127.0.0.1') hostUrl.hostname = 'localhost'
  else if (hostUrl.hostname === 'localhost') hostUrl.hostname = '127.0.0.1'
  await host.goto(hostUrl.href)
  await host.setContent(`<iframe src="${embedPath}" width="480" height="270"></iframe>`)
  const frame = host.frameLocator('iframe')
  await expect(frame.getByRole('img', { name: 'Publishing preview' })).toBeVisible()
  await expect(frame.getByRole('link', { name: 'Made with Pixora' })).toHaveAttribute('href', sharePath)
  await frame.getByLabel('Page').selectOption('1')
  await expect(frame.getByLabel('Page')).toHaveValue('1')
  await expect(frame.getByRole('button', { name: 'Share', exact: true })).toHaveCount(0)
  await host.close()
})
