import { expect, test, type Page } from '@playwright/test'

/* The mission sheet on small screens: what stays visible, and dragging it with a finger. */

const views = ['Plan', 'Terrain', 'Simulate', 'Summary', 'Sources']

async function fits(page: Page) {
  const { width, height } = page.viewportSize()!
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width)
  for (const name of views) {
    const b = (await page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name }).boundingBox())!
    expect(b.x, name).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width, name).toBeLessThanOrEqual(width)
  }
  const note = page.getByText(/Not for operational navigation/)
  const b = (await note.boundingBox())!
  expect(b.y + b.height).toBeLessThanOrEqual(height)
  expect(b.x + b.width).toBeLessThanOrEqual(width)
}

for (const [width, height] of [[390, 844], [390, 664], [360, 640], [768, 1024], [844, 390], [740, 360]] as const) {
  test(`${width} by ${height}: everything needed to decide and calculate is on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const use = page.getByRole('button', { name: /^Use nearest usable spot,/ })
    await expect(use).toBeVisible()
    await page.waitForTimeout(300)
    await fits(page)

    // Not only laid out: nothing may cover the choice or push it outside its scroll area.
    await expect(use).toBeInViewport({ ratio: 1 })
    await use.click()
    const verdict = page.getByRole('status', { name: 'Mission verdict' }).getByText('Feasible under selected assumptions')
    await expect(verdict).toBeInViewport({ ratio: 1 })
    await page.waitForTimeout(500)
    await expect(verdict).toBeInViewport({ ratio: 1 })
    await fits(page)

    const map = (await page.locator('.map-window').boundingBox())!
    if (height > width) {
      const sheet = (await page.locator('.sheet').boundingBox())!
      expect(sheet.y - map.y).toBeGreaterThanOrEqual(height > 700 ? 200 : 170)
      // The terrain is framed in what is left of the map, not shrunk to a thumbnail.
      expect(await page.evaluate(() => document.querySelector('.leaflet-tile-pane img')!.getBoundingClientRect().height)).toBeGreaterThanOrEqual(120)
      expect(sheet.width).toBeLessThanOrEqual(560)
    } else {
      // A phone on its side has no height to spare, so the panel stands beside the map.
      const dock = (await page.locator('.dock').boundingBox())!
      expect(dock.width).toBeCloseTo(340, -1)
      expect(map.x).toBeGreaterThanOrEqual(dock.x + dock.width - 1)
      expect(map.width).toBeGreaterThan(width - 360)
      expect(map.height).toBeGreaterThan(width > 800 ? 200 : 170)
    }
  })
}

for (const width of [320, 390, 1568]) {
  test(`${width} wide: the theme slider is at the top right, and one press recolours page and map`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/')
    await fits(page)
    const slider = page.getByRole('switch', { name: 'Dark mode' })
    const b = (await slider.boundingBox())!
    expect(b.y + b.height).toBeLessThanOrEqual(60)
    expect(width - (b.x + b.width)).toBeLessThanOrEqual(24)
    expect(b.height).toBeGreaterThanOrEqual(44)
    const nav = (await page.getByRole('navigation', { name: 'Views' }).boundingBox())!
    expect(nav.x + nav.width).toBeLessThanOrEqual(b.x)
    // A dark page unless light was chosen here before, on every load.
    const look = () => page.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.querySelector('path.route-line')?.getAttribute('stroke')])
    await page.getByRole('button', { name: /^Use nearest usable spot,/ }).click()
    await expect(page.locator('path.route-line')).toHaveCount(2)
    const dark = await look()
    await slider.click()
    await expect(slider).not.toBeChecked()
    const light = await look()
    expect(light[0]).not.toBe(dark[0])
    expect(light[1]).not.toBe(dark[1])
    await page.reload()
    await expect(slider).not.toBeChecked()
    expect((await look())[0]).toBe(light[0])
  })
}

test('the sheet follows a drag, settles at a rest and still opens from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable spot,/ }).click()
  await expect(page.getByRole('status', { name: 'Mission verdict' })).toBeVisible()
  const sheet = page.locator('.sheet')
  const height = async () => Math.round((await sheet.boundingBox())!.height)
  const half = await height()

  const grip = (await page.getByRole('button', { name: 'Expand mission panel' }).boundingBox())!
  await page.mouse.move(195, grip.y + 10)
  await page.mouse.down()
  await page.mouse.move(195, grip.y - 50, { steps: 4 })
  expect(await height()).toBeCloseTo(half + 60, -1)
  await page.waitForTimeout(150)
  await page.mouse.move(195, grip.y - 190, { steps: 6 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Collapse mission panel' })).toBeVisible()
  const full = await height()
  expect(full).toBeGreaterThan(half + 100)

  // From the tab row too, and a drag that ends on a tab does not switch it.
  const setup = (await page.getByRole('tab', { name: 'Setup' }).boundingBox())!
  await page.mouse.move(setup.x + 40, setup.y + 20)
  await page.mouse.down()
  await page.mouse.move(setup.x + 40, setup.y + 480, { steps: 8 })
  await page.mouse.up()
  const handle = page.getByRole('button', { name: 'Expand mission panel' })
  await expect(handle).toHaveAttribute('aria-expanded', 'false')
  await expect(page.getByRole('tab', { name: 'Result' })).toHaveAttribute('aria-selected', 'true')
  await expect.poll(height).toBe(74)

  await handle.focus()
  await page.keyboard.press('Enter')
  await expect.poll(height).toBe(half)
})

/** Start late, so the walk ends after its deadline, and stay on Setup. */
async function startLate(page: Page, hour: string) {
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable spot,/ }).click()
  await expect(page.getByRole('status', { name: 'Mission verdict' })).toBeVisible()
  await page.getByRole('tab', { name: 'Setup' }).click()
  await page.getByRole('button', { name: /^Speed, limits and start time/ }).click()
  const start = page.getByRole('spinbutton', { name: /^Start time/ })
  await start.fill(hour)
  await start.press('Enter')
  await expect(page.locator('.strip-overrun')).toBeAttached()
  await page.waitForTimeout(500)
}

for (const [width, height, hour] of [[390, 844, '17'], [360, 640, '17'], [844, 390, '17'], [1440, 900, '21'], [1440, 900, '16.5']] as const) {
  test(`${width} by ${height}, start ${hour}: a late start is reported beside the field and in full on the strip`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await startLate(page, hour)
    const said = page.getByRole('tabpanel', { name: 'Mission planner' }).locator('.plan-state')
    await expect(said).toBeInViewport({ ratio: 1 })
    await expect(said).toContainText('Infeasible')
    await expect(said).toContainText('min')
    const label = (await page.locator('.strip-overrun .strip-label').boundingBox())!
    const band = (await page.locator('.sky-band').boundingBox())!
    expect(label.x).toBeGreaterThanOrEqual(band.x)
    expect(label.x + label.width).toBeLessThanOrEqual(band.x + band.width)
  })
}

for (const [width, height] of [[844, 390], [740, 360], [360, 640]] as const) {
  test(`${width} by ${height}: the terrain can be tapped while placing`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    await page.getByRole('button', { name: 'Pick another spot' }).click()
    await page.waitForTimeout(500)
    const enter = page.locator('#map-workspace').getByRole('button', { name: 'Enter coordinates' })
    await expect(enter).toBeInViewport({ ratio: 1 })
    const open = await page.evaluate(() => {
      const terrain = document.querySelector('.leaflet-tile-pane img')!.getBoundingClientRect()
      let hit = 0
      for (let i = 0; i < 20; i++)
        for (let j = 0; j < 20; j++) {
          const el = document.elementFromPoint(terrain.x + ((i + 0.5) / 20) * terrain.width, terrain.y + ((j + 0.5) / 20) * terrain.height)
          if (el?.closest('.leaflet-container')) hit++
        }
      return hit / 400
    })
    expect(open).toBeGreaterThan(0.5)
  })
}

test('the panel never slides sideways to follow a control', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  await expect(page.getByRole('button', { name: /^Use nearest usable spot,/ })).toBeVisible()
  expect(await page.locator('#dock-pages').evaluate((el) => {
    el.scrollLeft = 40
    return el.scrollLeft
  })).toBe(0)
})

test('a swipe up that starts on the summary strip scrolls the page and leaves the clock alone', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, reducedMotion: 'reduce' })
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable spot,/ }).tap()
  await expect(page.getByRole('status', { name: 'Mission verdict' })).toBeVisible()
  await page.getByRole('button', { name: 'Summary', exact: true }).tap()
  const strip = page.locator('.sky-strip-large .sky-field')
  await strip.scrollIntoViewIfNeeded()
  const clock = page.getByRole('slider', { name: 'Mission clock' })
  const before = await clock.inputValue()
  const from = (await strip.boundingBox())!
  const cdp = await context.newCDPSession(page)
  const x = from.x + from.width * 0.5
  const y = from.y + from.height * 0.5
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
  for (let i = 1; i <= 8; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - i * 20 }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await expect.poll(async () => (await strip.boundingBox())!.y).toBeLessThan(from.y - 60)
  expect(await clock.inputValue()).toBe(before)

  // A tap still moves it.
  const now = (await strip.boundingBox())!
  if (now.y > 60) {
    await page.touchscreen.tap(now.x + now.width * 0.4, now.y + now.height / 2)
    await expect(clock).not.toHaveValue(before)
  }
  await context.close()
})

test('after Calculate the strip fills in order', async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  const page = await context.newPage()
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable spot,/ }).click()
  await page.locator('.sky-block').first().waitFor({ state: 'attached' })
  const delays = await page.evaluate(() =>
    document.getAnimations().filter((a) => (a as CSSAnimation).animationName === 'strip-fill').map((a) => a.effect!.getTiming().delay!),
  )
  expect(delays.length).toBeGreaterThan(3)
  expect([...delays].sort((a, b) => a - b)).toEqual(delays)
  expect(new Set(delays).size).toBe(delays.length)
  await context.close()
})
