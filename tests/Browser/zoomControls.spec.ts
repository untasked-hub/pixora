import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('quick zoom buttons step through presets and stop at the limits',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 const zoomSelect=page.getByLabel('Canvas zoom',{exact:true})
 const zoomIn=page.getByRole('button',{name:'Zoom in',exact:true})
 const zoomOut=page.getByRole('button',{name:'Zoom out',exact:true})
 await expect(zoomSelect).toHaveValue('fit')
 await zoomIn.click()
 await expect(zoomSelect).toHaveValue(/^(25|50|75|100|150)$/)
 await zoomSelect.selectOption('50')
 await zoomOut.click()
 await expect(zoomSelect).toHaveValue('25')
 await expect(zoomOut).toBeDisabled()
 await zoomIn.click()
 await expect(zoomSelect).toHaveValue('50')
 await page.getByLabel('Canvas zoom',{exact:true}).selectOption('150')
 await expect(zoomIn).toBeDisabled()
 await zoomOut.click()
 await expect(zoomSelect).toHaveValue('100')
 await page.getByLabel('Canvas zoom',{exact:true}).selectOption('fit')
 await expect(zoomSelect).toHaveValue('fit')
 expect(errors).toEqual([])
})
