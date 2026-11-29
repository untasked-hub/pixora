import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('a shape gets an outline from the inspector and undo removes it',async({page})=>{
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Rectangle',exact:true}).click()
 const stroked=page.locator('.canvas-element [stroke-width]')
 await expect(stroked).toHaveCount(0)
 const width=page.getByLabel('Outline width',{exact:true})
 await width.fill('8')
 await width.blur()
 await expect(stroked).toHaveCount(1)
 await expect(stroked).toHaveAttribute('stroke-width','8')
 await page.getByLabel('Outline color',{exact:true}).fill('#ff0000')
 await expect(stroked).toHaveAttribute('stroke','#ff0000')
 await page.locator('.artboard').focus()
 await page.keyboard.press('Control+z')
 await page.keyboard.press('Control+z')
 await expect(stroked).toHaveCount(0)
})
