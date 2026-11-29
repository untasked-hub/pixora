import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('canvas displays smart platform safe-zone overlay guides and toggles cleanly without polluting SVG export',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))

 await page.goto('/')
 await page.getByRole('button',{name:/Story \/ Reel \(9:16\)/}).click()

 const toggle=page.getByLabel('Show safe zones')
 await expect(toggle).toBeChecked()
 await expect(page.locator('.safe-zone-chip')).toContainText('Story / Reel Safe Zone')
 await expect(page.locator('svg.artboard .safe-zone-overlay')).toBeVisible()
 await expect(page.locator('svg.artboard .safe-zone-overlay')).toContainText('Caption & CTA')

 // Switch canvas size inside Inspector to YouTube Thumbnail (1280 x 720) and verify guide adapts
 await page.getByLabel('Canvas width').fill('1280')
 await page.getByLabel('Canvas width').dispatchEvent('change')
 await page.getByLabel('Canvas height').fill('720')
 await page.getByLabel('Canvas height').dispatchEvent('change')

 await expect(page.locator('.safe-zone-chip')).toContainText('YouTube Thumbnail Safe Zone')
 await expect(page.locator('svg.artboard .safe-zone-overlay')).toContainText('Duration badge')

 // Toggle safe zones off and back on
 await toggle.uncheck()
 await expect(page.locator('svg.artboard .safe-zone-overlay')).toHaveCount(0)
 await toggle.check()
 await expect(page.locator('svg.artboard .safe-zone-overlay')).toBeVisible()

 // Export SVG and confirm safe-zone overlay is omitted from exported artwork
 await page.getByRole('button',{name:'Export',exact:true}).click()
 await page.getByLabel('Export format').selectOption('svg')
 const downloadPromise=page.waitForEvent('download')
 await page.getByRole('button',{name:/Download SVG/}).click()
 const download=await downloadPromise
 const stream=await download.createReadStream()
 const chunks:Buffer[]=[]
 if(stream){
  for await(const chunk of stream)chunks.push(Buffer.from(chunk))
 }
 const svgContent=Buffer.concat(chunks).toString('utf8')
 expect(svgContent).toContain('<svg')
 expect(svgContent).not.toContain('safe-zone-overlay')
 expect(errors).toEqual([])
})
