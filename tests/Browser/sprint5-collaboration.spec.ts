import { expect, test } from '@playwright/test'

test.use({ launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' } })

test('scoped shares support pinned reviews, revocation and remixing', async ({ page, browser, baseURL }) => {
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.getByRole('button', { name: 'Start with a blank canvas' }).click()
  const name = page.getByRole('textbox', { name: 'Design name' })
  await name.fill('Launch review')
  await name.press('Tab')
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const modal = page.getByRole('dialog', { name: 'Share design' })
  await expect(modal).toBeVisible()

  const links = new Map<string, string>()
  for (const [role, label] of [['view', 'Preview'], ['comment', 'Feedback'], ['remix', 'Template']]) {
    await modal.getByLabel('Link role').selectOption(role)
    await modal.getByLabel('Label (optional)').fill(label)
    await modal.getByLabel('Expiry').selectOption(role === 'comment' ? '24' : '0')
    const created = page.waitForResponse(response => response.url().endsWith('/share-links') && response.request().method() === 'POST')
    await modal.getByRole('button', { name: 'Create link' }).click()
    const response = await created
    expect(response.status()).toBe(201)
    links.set(role, new URL((await response.json()).url).pathname)
    await expect(modal.getByText(label, { exact: true })).toBeVisible()
  }
  const previewLink = modal.getByRole('listitem').filter({ hasText: 'Preview' })
  await previewLink.getByRole('button', { name: 'Copy link' }).click()
  await expect(modal.getByRole('status')).toHaveText('Link copied.')
  expect(new URL(await page.evaluate(() => navigator.clipboard.readText())).pathname).toBe(links.get('view'))
  await page.keyboard.press('Escape')
  await expect(modal).toBeHidden()

  const visitor = await browser.newContext({ baseURL })
  try {
    const shared = await visitor.newPage()
    const viewPath = links.get('view')!
    await shared.goto('/?share=' + viewPath.split('/').pop())
    await expect(shared.getByText('View only', { exact: true })).toBeVisible()
    await expect(shared.getByRole('button', { name: 'Remix a copy' })).toHaveCount(0)

    await shared.goto(links.get('comment')!)
    await expect(shared.getByRole('heading', { name: 'Launch review' })).toBeVisible()
    await expect(shared.getByText('Can comment', { exact: true })).toBeVisible()
    await expect(shared.getByRole('button', { name: 'Remix a copy' })).toHaveCount(0)
    await shared.getByRole('textbox', { name: 'Reviewer name' }).fill('Alex')
    await shared.getByRole('button', { name: 'Comments', exact: true }).click()
    const panel = shared.getByRole('complementary', { name: 'Comments' })
    await panel.getByRole('button', { name: 'Pin on canvas' }).click()
    await shared.getByRole('button', { name: 'Place a comment pin on the canvas' }).click()
    await panel.getByRole('textbox', { name: 'Pinned comment' }).fill('Check the center alignment')
    await panel.getByRole('button', { name: 'Post comment' }).click()
    const pin = shared.getByRole('button', { name: 'Comment pin 1' })
    await expect(pin).toBeVisible()
    await pin.click()
    await expect(pin).toHaveAttribute('aria-pressed', 'true')
    await expect(panel.getByText('Check the center alignment')).toBeVisible()
    await panel.getByRole('button', { name: 'Reply', exact: true }).click()
    await panel.getByRole('textbox', { name: 'Reply', exact: true }).fill('Looks centered on my screen')
    await panel.getByRole('button', { name: 'Post reply' }).click()
    await expect(panel.getByText('Looks centered on my screen')).toBeVisible()
    await panel.getByRole('button', { name: 'Resolve', exact: true }).click()
    await panel.getByRole('button', { name: 'Resolved', exact: true }).click()
    await expect(panel.getByText('Resolved by Alex')).toBeVisible()
    const denied = await shared.evaluate(async token => {
      const csrf = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') || ''
      const response = await fetch('/studio-api/shared/' + token + '/remix', {
        method: 'POST', headers: { Accept: 'application/json', 'X-CSRF-TOKEN': csrf },
      })
      return response.status
    }, links.get('comment')!.split('/').pop())
    expect(denied).toBe(403)

    await page.getByRole('button', { name: 'Comments', exact: true }).click()
    const ownerPanel = page.getByRole('complementary', { name: 'Comments' })
    await ownerPanel.getByRole('button', { name: 'Resolved', exact: true }).click()
    await expect(ownerPanel.getByText('Resolved by Alex')).toBeVisible()
    await ownerPanel.getByRole('button', { name: 'Reopen', exact: true }).click()
    await ownerPanel.getByRole('button', { name: 'Open', exact: true }).click()
    await expect(ownerPanel.getByText('Check the center alignment')).toBeVisible()

    await page.getByRole('button', { name: 'Share', exact: true }).click()
    const feedbackLink = modal.getByRole('listitem').filter({ hasText: 'Feedback' })
    await expect(feedbackLink.getByText(/1 view/)).toBeVisible()
    await feedbackLink.getByRole('button', { name: 'Revoke' }).click()
    await expect(feedbackLink.getByText(/Revoked/)).toBeVisible()
    await shared.reload()
    await expect(shared.getByRole('heading', { name: 'Shared design unavailable' })).toBeVisible()
    await expect(shared.getByText('This share link has expired or been revoked.')).toBeVisible()

    await shared.goto(links.get('remix')!)
    await shared.getByRole('button', { name: 'Remix a copy' }).click()
    await expect(shared.getByRole('textbox', { name: 'Design name' })).toHaveValue('Remix of Launch review')
    await expect(shared).toHaveURL('/')
  } finally {
    await visitor.close()
  }
})
