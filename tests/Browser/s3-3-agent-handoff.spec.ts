import { execFile } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rm } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { promisify } from 'node:util'
import { expect, test } from '@playwright/test'
import sequence from '../Fixtures/s3_3_handoff_sequence.json' with { type: 'json' }

const exec = promisify(execFile)
const cli = resolve('cli/pixora.mjs')

test.use({
  launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' },
  trace: 'off',
  screenshot: 'off',
  video: 'off',
})

test('a Studio owner issues a token, edits the agent draft, and revokes access', async ({ page, browser, baseURL }, info) => {
  test.setTimeout(90_000)
  const email = `handoff-${randomUUID()}@example.test`
  const password = randomUUID()
  await page.goto('/')
  await page.getByRole('button', { name: 'Create account', exact: true }).click()
  const registration = page.getByRole('dialog', { name: 'Create your Pixora account' })
  await registration.locator('#auth-name').fill('Handoff owner')
  await registration.locator('#auth-email').fill(email)
  await registration.locator('#auth-password').fill(password)
  await registration.locator('#auth-password-confirm').fill(password)
  await registration.getByRole('button', { name: 'Create account', exact: true }).click()
  await expect(page.getByTestId('account-badge')).toContainText('Handoff owner')

  await page.getByRole('button', { name: 'API & CLI' }).click()
  const tokens = page.getByRole('dialog', { name: 'API & CLI' })
  await tokens.getByLabel('Token name').fill('Handoff client')
  await tokens.getByLabel('Expires after').selectOption({ label: '7 days' })
  await tokens.getByRole('button', { name: 'Create token' }).click()
  const tokenValue = tokens.getByTestId('api-token-value')
  await expect(tokenValue).toBeVisible()
  const token = await tokenValue.textContent()
  if (!token || !baseURL) throw new Error('Test requires a token and a running Pixora server.')
  expect((await tokens.locator('pre').textContent())?.includes('npx pixora templates list')).toBe(true)
  await page.keyboard.press('Escape')
  await expect(tokens).toBeHidden()

  const invoke = async (...args: string[]) => {
    // Never put the token in argv or attach command output to Playwright reports.
    return exec(process.execPath, [cli, ...args, '--json'], {
      env: { PIXORA_URL: baseURL, PIXORA_TOKEN: token }, timeout: 20_000,
    })
  }
  const run = async (...args: string[]) => JSON.parse((await invoke(...args)).stdout)
  const templates = await run('templates', 'list', '--category', sequence.templates.category)
  expect(templates.some((item: { id: string }) => item.id === sequence.create.template_id)).toBe(true)
  const draft = await run('designs', 'create', '--template', sequence.create.template_id, '--title', sequence.create.title,
    '--width', String(sequence.create.width), '--height', String(sequence.create.height))
  const selected = draft.document.pages[sequence.target.page_index]
  const layer = selected.elements[sequence.target.element_index]
  const patched = await run('designs', 'patch', draft.id, '--title', sequence.patch.title, '--command', JSON.stringify({
    ...sequence.command, page_id: selected.id, element_id: layer.id,
  }))
  expect(patched.revision).toBe(draft.revision + 2)
  const lint = await run('designs', 'lint', draft.id)
  expect(lint.summary.errors).toBe(sequence.lint.errors)
  const render = await run('designs', 'render', draft.id, '--format', sequence.render.format)
  expect(render.design_id).toBe(draft.id)
  expect(render.design_revision).toBe(patched.revision)
  const job = await run('renders', 'status', render.id, '--wait', '--poll-interval', '100', '--timeout', '12000')
  expect(job.status).toBe('succeeded')
  const artifact = info.outputPath('handoff.png')
  await mkdir(dirname(artifact), { recursive: true })
  try {
    await run('renders', 'download', job.id, '--out', artifact)
    expect((await readFile(artifact)).subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a')
  } finally {
    await rm(artifact, { force: true })
  }
  const share = await run('designs', 'share', draft.id, '--scope', sequence.share.role)
  expect(share.share_link.role).toBe('comment')
  expect(new URL(share.url).pathname.startsWith(sequence.handoff.share_path)).toBe(true)
  const handoff = await run('designs', 'handoff', draft.id)
  expect(handoff.design_id).toBe(draft.id)
  expect(handoff.studio_url).toContain(sequence.handoff.studio_path + draft.id)
  const studioPath = new URL(handoff.studio_url).pathname + new URL(handoff.studio_url).search

  await page.goto(studioPath)
  const name = page.getByRole('textbox', { name: 'Design name' })
  await expect(name).toHaveValue(sequence.patch.title)
  await expect(page.getByRole('img', { name: /Design canvas/ }).getByText(sequence.command.text, { exact: true })).toBeVisible()
  await name.fill(sequence.human.title)
  await name.press('Tab')
  await page.getByRole('button', { name: 'Save now' }).click()
  await expect(page.getByText('Saved to your account', { exact: true })).toBeVisible()
  const updated = await run('designs', 'get', draft.id)
  expect(updated.id).toBe(draft.id)
  expect(updated.title).toBe(sequence.human.title)
  expect(updated.revision).toBe(patched.revision + 1)

  const fresh = await browser.newContext({ baseURL })
  try {
    const visitor = await fresh.newPage()
    await visitor.goto(studioPath)
    const banner = visitor.getByRole('region', { name: 'Design handoff' })
    await expect(banner).toContainText('Sign in to open handed-off design in Pixora Studio.')
    await banner.getByRole('button', { name: 'Sign in' }).click()
    const login = visitor.getByRole('dialog', { name: 'Sign in to your account' })
    await login.getByLabel('Email').fill(email)
    await login.getByLabel('Password', { exact: true }).fill(password)
    await login.getByRole('button', { name: 'Sign in', exact: true }).click()
    await expect(visitor.getByRole('textbox', { name: 'Design name' })).toHaveValue(sequence.human.title)
    await expect(banner).toBeHidden()
  } finally {
    await fresh.close()
  }

  await page.getByRole('button', { name: 'API & CLI' }).click()
  await expect(tokenValue).toBeHidden()
  await tokens.getByRole('button', { name: 'Revoke Handoff client' }).click()
  await expect(tokens.getByText('No API tokens yet.')).toBeVisible()
  await expect(invoke('designs', 'list')).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('HTTP 401') })

  await page.goto('/?design=' + randomUUID())
  await expect(page.getByRole('alert')).toContainText('Could not open the handed-off design.')
  await expect(page.getByRole('region', { name: 'Design handoff' })).toBeHidden()
  await expect(page.getByRole('button', { name: 'Create a design', exact: true })).toBeVisible()
})

test('a guest can reopen their own draft through the handoff URL', async ({ page }) => {
  await page.goto('/')
  const created = page.waitForResponse(response => response.url().endsWith('/studio-api/designs') && response.request().method() === 'POST')
  await page.getByRole('button', { name: 'Start with a blank canvas' }).click()
  const { id } = await (await created).json()
  await expect(page.getByText('Saved to this browser session')).toBeVisible()
  await page.goto('/?design=' + id)
  await expect(page.getByRole('textbox', { name: 'Design name' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Design handoff' })).toBeHidden()
})
