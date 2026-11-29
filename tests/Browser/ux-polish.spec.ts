import { expect, test, type Page } from '@playwright/test'

test.use({ launchOptions: { executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome' } })

async function expectNoPageOverflow(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth <= window.innerWidth + 1
  )).toBe(true)
}

test('toast allows pointer input and dialogs close with Escape', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('dialog', { name: 'Sign in to your account' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeFocused()

  await page.getByRole('button', { name: 'Create a design', exact: true }).click()
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click()
  await page.getByRole('button', { name: 'Select all layers', exact: true }).click()
  const toast = page.locator('.notice')
  await expect(toast).toContainText('Selected 1 layer')
  await expect(toast).toHaveCSS('pointer-events', 'none')
  const toastText = toast.locator('span')
  expect(await toastText.evaluate(el => {
    const { left, top, width, height } = el.getBoundingClientRect()
    return !el.contains(document.elementFromPoint(left + width / 2, top + height / 2))
  })).toBe(true)

  await page.getByTestId('image-file-input').setInputFiles({
    name: 'pixel.png', mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
  })
  const crop = page.getByRole('button', { name: /Crop image/ })
  await crop.click()
  const dialog = page.getByRole('dialog', { name: 'Crop image' })
  await dialog.getByRole('button', { name: 'Inset 70%' }).click()
  await expect(dialog.getByRole('slider', { name: 'Crop width' })).toHaveValue('70')
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(crop).toBeFocused()

  const shortcuts = page.getByRole('button', { name: /Keyboard shortcuts/ })
  await shortcuts.click()
  await expect(page.getByRole('dialog', { name: /handy shortcuts/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(shortcuts).toBeFocused()
})

for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1024, height: 768 }]) {
  test.describe(`studio at ${viewport.width} × ${viewport.height}`, () => {
    test.use({ viewport })

    test('home and editor fit, and panels and export remain reachable', async ({ page }) => {
      await page.goto('/')
      await expectNoPageOverflow(page)
      await page.getByRole('button', { name: 'Start with a blank canvas' }).click()
      const panels = page.getByRole('navigation', { name: 'Editor panels' })
      await panels.getByRole('button', { name: 'Tools & layers' }).click()
      await page.getByRole('button', { name: 'Rectangle', exact: true }).click()
      await page.getByRole('button', { name: 'Media Library', exact: true }).click()
      await expect(page.getByText('Uploaded images will appear here.')).toBeVisible()
      await expectNoPageOverflow(page)
      await panels.getByRole('button', { name: 'Properties', exact: true }).click()
      await expect(page.getByRole('spinbutton', { name: 'X position' })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(panels.getByRole('button', { name: 'Canvas', exact: true })).toHaveAttribute('aria-pressed', 'true')
      await expect(page.locator('.artboard')).toBeVisible()

      const exportButton = page.getByRole('button', { name: 'Export', exact: true })
      await exportButton.press('Enter')
      const exportOptions = page.getByRole('dialog', { name: 'Export options' })
      await expect(exportOptions.getByLabel('Export format')).toBeFocused()
      await expect(exportOptions.getByRole('button', { name: 'Download PNG' })).toBeInViewport()
      await expectNoPageOverflow(page)
      await page.keyboard.press('Escape')
      await expect(exportOptions).toBeHidden()
      await expect(exportButton).toBeFocused()
    })
  })
}

test('lint selects the affected layer, fixes it, and updates the empty state', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Create a design', exact: true }).click()
  await page.getByRole('button', { name: 'Lint · Clean' }).click()
  const lint = page.getByRole('region', { name: 'Design lint' })
  await expect(lint.getByText('No issues found.')).toBeVisible()
  await page.getByRole('button', { name: 'Rectangle', exact: true }).click()
  const x = page.getByRole('spinbutton', { name: 'X position' })
  await x.fill('-80')
  await x.press('Tab')
  await page.locator('.artboard').click({ position: { x: 2, y: 2 } })
  await lint.getByRole('button', { name: /Layer extends beyond the canvas/ }).click()
  await expect(x).toHaveValue('-80')
  await lint.getByRole('button', { name: 'Apply fix' }).click()
  await expect(x).toHaveValue('0')
  await expect(lint.getByText('No issues found.')).toBeVisible()
  await expect(page.locator('.notice')).toContainText('Lint fix applied.')
})
