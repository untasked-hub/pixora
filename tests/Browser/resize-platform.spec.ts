import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('duplicate saved design to another platform canvas size without altering original',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))

 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Rectangle',exact:true}).click()
 await page.getByRole('textbox',{name:'Design name',exact:true}).fill('Summer Launch')
 await page.getByRole('textbox',{name:'Design name',exact:true}).press('Tab')
 await page.getByRole('button',{name:'Save now',exact:true}).click()
 await expect(page.locator('.save-status')).toHaveText('Saved to this browser session')

 await page.getByRole('button',{name:'Back to designs',exact:true}).click()
 await expect(page.locator('.saved-open').filter({hasText:'Summer Launch'})).toBeVisible()
 await expect(page.locator('.saved-open').filter({hasText:'Summer Launch'})).toContainText('1080 × 1080')

 // Open resize modal from saved design card
 await page.getByRole('button',{name:'Resize Summer Launch to another platform',exact:true}).click()
 const dialog=page.getByRole('dialog',{name:'Duplicate for another platform'})
 await expect(dialog).toBeVisible()

 // Pick Instagram Story / Reel (1080 x 1920) and check "Open resized copy in editor"
 await dialog.locator('label.resize-option').filter({hasText:'Instagram Story / Reel'}).click()
 await expect(dialog).toContainText('Summer Launch (Instagram Story / Reel)')
 await dialog.getByLabel('Open resized copy in editor').check()
 await dialog.getByRole('button',{name:'Duplicate & resize',exact:true}).click()

 // Opens in editor at 1080 x 1920
 await expect(dialog).toBeHidden()
 await expect(page.getByRole('textbox',{name:'Design name',exact:true})).toHaveValue('Summer Launch (Instagram Story / Reel)')
 await expect(page.getByLabel('Canvas width')).toHaveValue('1080')
 await expect(page.getByLabel('Canvas height')).toHaveValue('1920')

 // Back to gallery: both original (1080x1080) and resized copy (1080x1920) are listed
 await page.getByRole('button',{name:'Back to designs',exact:true}).click()
 await expect(page.locator('.saved-open').filter({hasText:'Summer Launch'}).filter({hasText:'1080 × 1080'})).toBeVisible()
 await expect(page.locator('.saved-open').filter({hasText:'Summer Launch (Instagram Story / Reel)'}).filter({hasText:'1080 × 1920'})).toBeVisible()

 expect(errors).toEqual([])
})
