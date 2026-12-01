import assert from 'node:assert/strict'
import { copyFile } from 'node:fs/promises'
import { chromium } from 'playwright'

const record = process.argv.includes('--record')
const baseURL = process.env.TECHNOFIX_URL || 'http://127.0.0.1:5173'
const browser = await chromium.launch({
  channel: process.env.TECHNOFIX_BROWSER || 'msedge',
})
const viewport = { width: 1280, height: 800 }
const context = await browser.newContext({
  baseURL,
  viewport,
  geolocation: { latitude: 18.1476, longitude: 73.975 },
  permissions: ['geolocation'],
  ...(record && { recordVideo: { dir: '.bootstrap/video', size: viewport } }),
})
const page = await context.newPage()
const videoPath = record ? await page.video().path() : null
const password = 'RoadsideDemo42!'
const workshop = record
  ? 'Shirwal Mobile Repair'
  : 'Test Workshop ' + Date.now()
const stamp = Date.now()
const driver = 'aarav-' + stamp + '@example.test'
const mechanic = 'raj-' + stamp + '@example.test'
const button = (name) => page.getByRole('button', { name, exact: true })
const fill = (label, value) =>
  page.getByLabel(label, { exact: true }).fill(value)
const click = (name) => button(name).click()
const heading = (name) =>
  page.getByRole('heading', { name, exact: true }).waitFor()
const status = (text) =>
  page.getByRole('status').filter({ hasText: text }).waitFor()
const notice = (text) =>
  page.getByRole('alert').filter({ hasText: text }).waitFor()
const started = Date.now()
const sleep = (ms) => (record ? page.waitForTimeout(ms) : Promise.resolve())

async function caption(title, message) {
  if (!record) return
  await page.evaluate(
    ({ title, message }) => {
      let box = document.querySelector('#demo-caption')
      if (!box) {
        box = document.createElement('aside')
        box.id = 'demo-caption'
        Object.assign(box.style, {
          position: 'fixed',
          right: '20px',
          bottom: '18px',
          zIndex: '99',
          width: '385px',
          padding: '16px 20px',
          background: '#102237',
          color: '#e0edff',
          border: '1px solid #26bfdc',
          borderRadius: '12px',
          boxShadow: '0 8px 28px #0008',
          pointerEvents: 'none',
          fontSize: '15px',
        })
        document.body.append(box)
      }
      const heading = document.createElement('strong')
      heading.style.color = '#62e5ff'
      heading.textContent = title
      const text = document.createElement('div')
      text.textContent = message
      box.replaceChildren(heading, text)
    },
    { title, message }
  )
  await sleep(4300)
}

async function signUp(role, name, email) {
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'Sign up' })
    .click()
  await fill('Full name', name)
  await page.getByLabel('Account type').selectOption(role)
  await fill('Email', email)
  await fill('Password', password)
  await sleep(2400)
  await click('Create account')
}
async function login(email, secret = password) {
  await click('My account')
  await fill('Email', email)
  await fill('Password', secret)
  await click('Log in')
}
async function request(problem) {
  await click('Send a repair request')
  assert.equal(
    await page
      .getByLabel('Problem description')
      .evaluate((field) => field.validity.valueMissing),
    true
  )
  const missing = await page.request.post('/api/requests', {
    data: { car: 'Honda City', location: 'Shirwal' },
  })
  assert.equal(missing.status(), 400)
  await fill('Car type', 'Honda City')
  await fill('Problem description', problem)
  await fill('Service location', 'NH48 near Shirwal')
  await sleep(4300)
  await click('Send request')
  await status('Status: Pending.')
}

try {
  await page.goto('/')
  await heading('Stranded? We’ve got your back.')
  if (!record) {
    const logo = page.locator('header img')
    await logo.waitFor()
    assert.equal(await logo.evaluate((img) => img.naturalWidth), 128)
    await page.getByRole('button', { name: /Share location/ }).click()
    await heading('Help is nearby.')
    await page.getByRole('button', { name: 'Techno Fix' }).click()
    await page.getByRole('button', { name: /Describe the problem/ }).click()
    await fill('Car type', 'Honda City')
    await fill('Problem description', 'Flat tyre')
    await fill('Service location', 'NH48 near Shirwal')
    await click('Find mechanics')
    await heading('Help is nearby.')
    await click('Search')
    await page
      .locator('article')
      .filter({ hasText: 'Raj Auto Care' })
      .getByRole('button')
      .click()
    await click('Send a repair request')
    assert.equal(
      await page.getByLabel('Problem description').inputValue(),
      'Flat tyre'
    )
    await click('Sign in to send request')
    await heading('Welcome back.')
    await click('New to TechnoFix? Create an account')
    await fill('Full name', 'Guest Driver')
    await fill('Email', 'guest-' + stamp + '@example.test')
    await fill('Password', password)
    await click('Create account')
    await heading('Request roadside help.')
    assert.equal(
      await page.getByLabel('Problem description').inputValue(),
      'Flat tyre'
    )
    await click('Send request')
    await status('Status: Pending.')
    await click('Sign out')
    await page.getByRole('button', { name: /Get help/ }).click()
    await page
      .getByRole('heading', { name: /mechanics.*nearest first/ })
      .waitFor()
    await page.reload()
    await page.getByRole('heading', { name: /Stranded/ }).waitFor()
  }

  await caption(
    'TechnoFix · Team 16',
    'Milestone 4 demonstration. A driver finds help, sends requests and checks the workshop’s decisions.'
  )
  await caption(
    'US-05 · Mechanic account',
    'Create a mechanic account, then verify that it can log in with the same credentials.'
  )
  await signUp('mechanic', 'Raj', mechanic)
  await heading('Welcome, Raj.')
  await click('Sign out')
  await login(mechanic, 'incorrect-password')
  await notice('Email or password is incorrect')
  await sleep(5500)
  await fill('Password', password)
  await click('Log in')
  await heading('Welcome, Raj.')
  await sleep(4500)
  await caption(
    'US-06 · Workshop profile',
    'Publish a workshop name, services, location and phone number. Then edit the services.'
  )
  await click('Edit profile')
  await fill('Workshop name', workshop)
  await fill('Services', 'Tyres & batteries')
  await fill('Location', 'Shirwal')
  await fill('Phone number', '+91 90000 01301')
  await sleep(4700)
  await click('Save profile')
  await status('Profile saved.')
  await fill('Services', 'Tyres, batteries & roadside diagnostics')
  await click('Save profile')
  await status('Profile saved.')
  await sleep(5200)
  await click('Sign out')
  await caption(
    'US-01 · Driver account',
    'Register as a driver. Check duplicate-email feedback and sign in using the original account.'
  )
  await signUp('driver', 'Aarav', driver)
  await heading('Welcome, Aarav.')
  await click('Sign out')
  await signUp('driver', 'Aarav', driver)
  await notice('This email is already registered')
  await sleep(5500)
  await login(driver, 'incorrect-password')
  await notice('Email or password is incorrect')
  await sleep(4200)
  await fill('Password', password)
  await click('Log in')
  await heading('Welcome, Aarav.')
  await caption(
    'US-02 · Search nearby',
    'Start in an area with no results, then search Shirwal and compare mechanics nearest first.'
  )
  await click('Find mechanics')
  await fill('Search area', 'Pune')
  await click('Search')
  await heading('No mechanics found')
  await sleep(5700)
  await fill('Search area', 'Shirwal')
  await click('Search')
  await page
    .getByRole('heading', { name: /mechanics · nearest first/ })
    .waitFor()
  const values = await page.locator('.distance').allTextContents()
  const distances = values.map(parseFloat)
  assert.deepEqual(
    distances,
    [...distances].sort((a, b) => a - b)
  )
  await sleep(6000)
  await click('Use current location')
  await page
    .locator('.map-pin')
    .filter({ hasText: 'Current location' })
    .waitFor()
  await sleep(4000)
  await click('Search')
  const shop = page.locator('article').filter({ hasText: workshop }).last()
  await shop.getByRole('button').click()
  await heading(workshop)
  await page
    .getByText('Tyres, batteries & roadside diagnostics', { exact: false })
    .waitFor()
  await caption(
    'US-06 · Driver view',
    'The workshop’s updated services and phone number are visible in its profile.'
  )
  await caption(
    'US-03 · Send repair requests',
    'Enter the vehicle, problem and location. The confirmation gives a request ID and Pending status.'
  )
  await request('Front left tyre is flat.')
  await page.getByText('Pending', { exact: true }).first().waitFor()
  await sleep(5000)
  await click('Mechanics')
  await shop.getByRole('button').click()
  await request('Battery will not start.')
  await heading('My requests')
  await sleep(5500)
  await click('Sign out')
  await login(mechanic)
  await heading('Welcome, Raj.')
  await click('View incoming requests')
  await heading('Incoming requests')
  await caption(
    'US-07 · Respond as the mechanic',
    'Open each request to see its details. Accept the flat tyre request and decline the battery request.'
  )
  const cards = page.locator('article')
  for (const [index, choice, result] of [
    [1, 'Accept', 'Accepted'],
    [0, 'Decline', 'Declined'],
  ]) {
    const card = cards.nth(index)
    await card.getByText('View details').click()
    await sleep(4200)
    await card.getByRole('button', { name: choice, exact: true }).click()
    await card.getByText(result, { exact: true }).waitFor()
    await sleep(5200)
  }
  await click('Sign out')
  await login(driver)
  await heading('Welcome, Aarav.')
  await page
    .getByRole('navigation')
    .getByRole('button', { name: 'My requests' })
    .click()
  await heading('My requests')
  await caption(
    'US-04 · Verify saved status',
    'The driver sees both decisions after signing back in. Refresh the list, then open the accepted request for contact details.'
  )
  await click('Refresh requests')
  await cards.nth(0).getByText('Declined', { exact: true }).waitFor()
  await cards.nth(1).getByText('Accepted', { exact: true }).waitFor()
  await cards.nth(1).getByText('View details').click()
  await page
    .getByText('Mechanic contact · +91 90000 01301', { exact: true })
    .waitFor()
  await sleep(6200)
  await caption(
    'TechnoFix · 7 of 7 MVP stories',
    'The demo follows the five Milestone 3 workflows and shows the saved result for both roles.'
  )
  if (record) await sleep(Math.max(0, 191000 - (Date.now() - started)))
  console.log(
    'Verified US-01 through US-07 in ' +
      (process.env.TECHNOFIX_BROWSER || 'msedge')
  )
} finally {
  await context.close()
  await browser.close()
}
if (record)
  await copyFile(videoPath, 'submission/Team16- Milestone 4- Demo.webm')
