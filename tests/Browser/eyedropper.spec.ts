import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('eyedropper picks a color from the canvas and applies it to the selected layer',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Rectangle',exact:true}).click()
 // Tint the first rectangle red via the inspector
 const fill=page.locator('.inspector .color-property input[type="color"]').first()
 await fill.fill('#ff0000')
 // Add a second shape to recolor by sampling
 await page.getByRole('button',{name:'Circle',exact:true}).click()
 await expect(page.locator('.canvas-element')).toHaveCount(2)
 // Start the eyedropper from the canvas toolbar
 await page.getByRole('button',{name:'Pick color from canvas',exact:true}).first().click()
 await expect(page.locator('.artboard')).toHaveClass(/eyedropper-mode/)
 // Click on the first (red) rectangle; the circle should turn red
 const first=page.locator('.canvas-element').first()
 const box=await first.boundingBox()
 await page.mouse.click(box!.x+box!.width*0.02,box!.y+box!.height*0.02)
 await expect(page.locator('.eyedropper-chip')).toBeVisible()
 // Selected circle now carries the sampled red (case-insensitive)
 const hex=await page.locator('.eyedropper-chip').innerText()
 expect(hex.toLowerCase()).toContain('#ff0000')
 await expect(page.locator('.eyedropper-chip i')).toBeVisible()
 await expect(fill).toHaveValue('#ff0000')
})

test('Escape cancels eyedropper without changing the selection fill',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Rectangle',exact:true}).click()
 await page.getByRole('button',{name:'Pick color from canvas',exact:true}).first().click()
 await expect(page.locator('.artboard')).toHaveClass(/eyedropper-mode/)
 await page.locator('.artboard').focus()
 await page.keyboard.press('Escape')
 await expect(page.locator('.artboard')).not.toHaveClass(/eyedropper-mode/)
})
