import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('picking any canvas size for a blank design immediately opens a blank canvas at that size',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))

 await page.goto('/')
 await page.getByRole('button',{name:/Social Portrait \(4:5\)/}).click()

 await expect(page.getByLabel('Canvas width')).toHaveValue('1080')
 await expect(page.getByLabel('Canvas height')).toHaveValue('1350')

 await page.getByRole('button',{name:'Back to designs',exact:true}).click()
 await page.getByRole('button',{name:/Story \/ Reel \(9:16\)/}).click()

 await expect(page.getByLabel('Canvas width')).toHaveValue('1080')
 await expect(page.getByLabel('Canvas height')).toHaveValue('1920')

 expect(errors).toEqual([])
})
