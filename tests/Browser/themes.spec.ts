import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('color theme swap recolors template background and layers with undo support',async({page})=>{
 await page.goto('/')
 await page.locator('.template-card').first().click()
 await expect(page.locator('.inspector')).toContainText('Color themes')
 const midnightBtn=page.getByRole('button',{name:'Apply Midnight Slate theme',exact:true})
 await midnightBtn.click()
 await expect(midnightBtn).toHaveClass(/active/)
 await expect(page.locator('.inspector .color-property code').first()).toHaveText('#141b2d')
 // Undo restores original template background
 await page.getByRole('button',{name:'Undo',exact:true}).click()
 await expect(page.locator('.inspector .color-property code').first()).not.toHaveText('#141b2d')
})

test('all-pages toggle applies color theme across every slide',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.locator('.add-page').click()
 await expect(page.locator('.page-thumb')).toHaveCount(2)
 await page.getByLabel('Apply theme to all pages').check()
 await page.getByRole('button',{name:'Apply Forest Canopy theme',exact:true}).click()
 await expect(page.locator('.inspector .color-property code').first()).toHaveText('#1c2d24')
 // Switch to page 1 and verify it also received the Forest Canopy background
 await page.locator('.page-thumb').first().click()
 await expect(page.locator('.inspector .color-property code').first()).toHaveText('#1c2d24')
})
