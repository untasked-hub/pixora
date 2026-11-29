import { test, expect } from '@playwright/test'
import fs from 'node:fs'

test.use({
  launchOptions: {
    executablePath: process.env.CHROME_PATH || '/usr/bin/google-chrome',
  },
})

// Minimal valid 2x2 solid purple PNG (base64)
const TINY_LOGO_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAEklEQVR42mP8z8BQz0AEYBxVSF8F/wE8xQAAAABJRU5ErkJggg==',
  'base64'
)

test('guest flow: open LinkedIn template, double-click edit headline, upload & crop logo, export matching PNG, and see saved thumbnail', async ({ page }) => {
  const consoleErrors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('pageerror', (err) => consoleErrors.push(err.message))

  await page.goto('/')

  // 1. Homepage features 3 editable templates including LinkedIn post
  const featured = page.getByTestId('featured-templates')
  await expect(featured).toBeVisible()
  await expect(featured.locator('.featured-card')).toHaveCount(3)

  const linkedinCard = page.getByTestId('featured-template-linkedin-post')
  await expect(linkedinCard).toBeVisible()
  await linkedinCard.click()

  // 2. Editor opens directly as a guest with LinkedIn 1200x627 canvas
  const artboard = page.locator('svg.artboard')
  await expect(artboard).toBeVisible()
  await expect(artboard).toHaveAttribute('viewBox', '0 0 1200 627')

  // 3. Double-click the main headline text on canvas to edit inline
  const textEls = artboard.locator('g.canvas-element[data-element-type="text"]')
  const count = await textEls.count()
  expect(count).toBeGreaterThan(0)

  // Pick the largest text element (headline)
  await textEls.nth(1).dblclick({ force: true })
  const inlineEditor = page.getByTestId('inline-text-editor')
  await expect(inlineEditor).toBeVisible()

  // Trigger clipped-text warning with a very long text first
  await inlineEditor.fill(
    'Shipping faster with Pixora means every single LinkedIn launch visual stays crisp, aligned, and readable across desktop and mobile feeds without overflowing the frame ever again.'
  )
  await inlineEditor.press('Escape')
  await expect(inlineEditor).toBeHidden()

  // Clipped warning should appear in Inspector and on canvas
  const clipWarning = page.getByTestId('clipped-text-warning')
  await expect(clipWarning).toBeVisible()
  await expect(page.getByTestId('text-clipped-badge')).toBeVisible()

  // Click Shrink to fit to resolve clipping
  await clipWarning.getByRole('button', { name: 'Shrink to fit' }).click()
  await expect(clipWarning).toBeHidden()

  // Edit headline cleanly via double-click again
  await textEls.nth(1).dblclick({ force: true })
  await expect(inlineEditor).toBeVisible()
  await inlineEditor.fill('Launch your brand in minutes')
  await inlineEditor.blur()
  await expect(artboard).toContainText('Launch your brand')

  // 4. Upload image button is right beside Text -> upload a PNG logo
  const uploadBtn = page.getByTestId('upload-image-btn')
  await expect(uploadBtn).toBeVisible()
  await page.getByTestId('image-file-input').setInputFiles({
    name: 'brand-logo.png',
    mimeType: 'image/png',
    buffer: TINY_LOGO_PNG,
  })

  // Image element appears on canvas and Inspector shows Crop image button
  await expect(artboard.locator('g.canvas-element[data-element-type="image"]')).toHaveCount(1)
  const cropBtn = page.getByTestId('crop-image-btn')
  await expect(cropBtn).toBeVisible()

  // Crop the logo using the Crop modal (Inset 70% preset)
  await cropBtn.click()
  const cropModal = page.getByTestId('image-crop-modal')
  await expect(cropModal).toBeVisible()
  await cropModal.getByRole('button', { name: 'Inset 70%' }).click()
  await page.getByTestId('apply-crop-btn').click()
  await expect(cropModal).toBeHidden()

  // 5. Single Export menu -> Download PNG matching 1200x627 canvas
  const exportBtn = page.getByTestId('export-menu-button')
  await expect(exportBtn).toBeVisible()
  await exportBtn.click()
  const exportMenu = page.getByTestId('export-menu')
  await expect(exportMenu).toBeVisible()

  const downloadPromise = page.waitForEvent('download')
  await page.getByTestId('export-download-btn').click()
  const download = await downloadPromise
  expect(download.suggestedFilename()).toMatch(/\.png$/i)

  const filePath = await download.path()
  expect(filePath).toBeTruthy()
  const pngBytes = fs.readFileSync(filePath!)
  // Verify PNG signature and exact IHDR width/height (1200x627 at 1x)
  expect(pngBytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true)
  const pngWidth = pngBytes.readUInt32BE(16)
  const pngHeight = pngBytes.readUInt32BE(20)
  expect(pngWidth).toBe(1200)
  expect(pngHeight).toBe(627)

  // 6. Verify Export button remains visible on mobile viewport (375x812)
  await page.setViewportSize({ width: 375, height: 812 })
  await expect(exportBtn).toBeVisible()
  await page.setViewportSize({ width: 1280, height: 800 })

  // 7. Return home -> saved design has a live SVG thumbnail
  await page.getByRole('button', { name: 'Back to designs' }).click()
  const savedThumb = page.locator('.saved-thumb svg').first()
  await expect(savedThumb).toBeVisible()

  expect(consoleErrors).toEqual([])
})
