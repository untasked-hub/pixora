import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('Flip H mirrors the selected shape and toggling off restores it',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByText('Icons & stickers',{exact:true}).click()
 await page.getByRole('button',{name:'Add Heart sticker',exact:true}).click()
 await expect(page.locator('.canvas-element')).toHaveCount(1)
 const flipH=page.getByRole('button',{name:'Flip H',exact:true})
 await flipH.click()
 await expect(flipH).toHaveAttribute('aria-pressed','true')
 const html=await page.locator('.canvas-element').innerHTML()
 expect(html).toContain('scale(-1 1)')
 await page.getByRole('button',{name:'Flip H',exact:true}).click()
 await expect(flipH).toHaveAttribute('aria-pressed','false')
 expect(await page.locator('.canvas-element').innerHTML()).not.toContain('scale(-1 1)')
 // Undo restores the mirrored artwork and clears selection.
 await page.locator('.artboard').focus()
 await page.keyboard.press('Control+z')
 expect(await page.locator('.canvas-element').innerHTML()).toContain('scale(-1 1)')
 await page.locator('.layer-row').click()
 await expect(page.getByRole('button',{name:'Flip H',exact:true})).toHaveAttribute('aria-pressed','true')
})

test('Flip V works on a plain rectangle too',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Rectangle',exact:true}).click()
 const flipV=page.getByRole('button',{name:'Flip V',exact:true})
 await flipV.click()
 await expect(flipV).toHaveAttribute('aria-pressed','true')
 const html=await page.locator('.canvas-element').innerHTML()
 expect(html).toContain('scale(1 -1)')
})
