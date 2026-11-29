import {test,expect} from '@playwright/test'

test.use({launchOptions:{executablePath:process.env.CHROME_PATH||'/usr/local/bin/chrome-headless'}})

test('register claims guest design, logout hides account designs, login reopens them',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))

 const unique=`pixora-${Date.now()}-${Math.floor(Math.random()*10000)}@example.com`

 // 1. Create and save a design as a guest
 await page.goto('/')
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Rectangle',exact:true}).click()
 await page.getByRole('textbox',{name:'Design name',exact:true}).fill('Guest Poster')
 await page.getByRole('textbox',{name:'Design name',exact:true}).press('Tab')
 await page.getByRole('button',{name:'Save now',exact:true}).click()
 await expect(page.locator('.save-status')).toHaveText('Saved to this browser session')
 await page.getByRole('button',{name:'Back to designs',exact:true}).click()
 await expect(page.locator('.saved-open').filter({hasText:'Guest Poster'})).toBeVisible()

 // 2. Register an account -> guest design is automatically claimed
 await page.getByRole('button',{name:'Create account',exact:true}).click()
 await expect(page.getByRole('dialog')).toBeVisible()
 await page.getByLabel('Name',{exact:true}).fill('Maya Creator')
 await page.getByLabel('Email',{exact:true}).fill(unique)
 await page.getByLabel('Password',{exact:true}).fill('secretpass123')
 await page.getByLabel('Confirm password',{exact:true}).fill('secretpass123')
 await page.getByRole('dialog').getByRole('button',{name:'Create account',exact:true}).click()

 await expect(page.getByTestId('account-badge')).toContainText('Maya Creator')
 await expect(page.locator('.saved-open').filter({hasText:'Guest Poster'})).toBeVisible()

 // 3. Create and save another design while authenticated
 await page.getByRole('button',{name:'Create a design',exact:true}).click()
 await page.getByRole('button',{name:'Circle',exact:true}).click()
 await page.getByRole('textbox',{name:'Design name',exact:true}).fill('Account Slide')
 await page.getByRole('textbox',{name:'Design name',exact:true}).press('Tab')
 await page.getByRole('button',{name:'Save now',exact:true}).click()
 await expect(page.locator('.save-status')).toHaveText('Saved to your account')
 await page.getByRole('button',{name:'Back to designs',exact:true}).click()
 await expect(page.locator('.saved-open').filter({hasText:'Account Slide'})).toBeVisible()

 // 4. Sign out -> account designs are no longer shown
 await page.getByRole('button',{name:'Sign out',exact:true}).click()
 await expect(page.getByRole('button',{name:'Sign in',exact:true})).toBeVisible()
 await expect(page.locator('.saved-open').filter({hasText:'Guest Poster'})).toHaveCount(0)
 await expect(page.locator('.saved-open').filter({hasText:'Account Slide'})).toHaveCount(0)

 // 5. Sign back in and verify session persistence across reload + reopen
 await page.getByRole('button',{name:'Sign in',exact:true}).click()
 await expect(page.getByRole('dialog')).toBeVisible()
 await page.getByLabel('Email',{exact:true}).fill(unique)
 await page.getByLabel('Password',{exact:true}).fill('secretpass123')
 await page.getByRole('dialog').getByRole('button',{name:'Sign in',exact:true}).click()

 await expect(page.getByTestId('account-badge')).toContainText('Maya Creator')
 await page.reload()
 await expect(page.getByTestId('account-badge')).toContainText('Maya Creator')
 await expect(page.locator('.saved-open').filter({hasText:'Guest Poster'})).toBeVisible()
 await expect(page.locator('.saved-open').filter({hasText:'Account Slide'})).toBeVisible()

 await page.locator('.saved-open').filter({hasText:'Account Slide'}).click()
 await expect(page.getByRole('textbox',{name:'Design name',exact:true})).toHaveValue('Account Slide')
 await expect(page.locator('.canvas-element')).toHaveCount(1)
 expect(errors).toEqual([])
})
