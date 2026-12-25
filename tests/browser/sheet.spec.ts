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

for (const [width, height] of [[390, 844], [768, 1024], [844, 390]] as const) {
  test(`${width} by ${height}: everything needed to decide and calculate is on screen`, async ({ page }) => {
    await page.setViewportSize({ width, height })
    await page.goto('/')
    const use = page.getByRole('button', { name: /^Use nearest usable cell,/ })
    await expect(use).toBeVisible()
    await page.waitForTimeout(300)
    await fits(page)

    // Not only laid out: nothing may cover the choice or push it outside its scroll area.
    await expect(use).toBeInViewport({ ratio: 1 })
    await use.click()
    await expect(page.getByRole('status', { name: 'Mission verdict' })).toBeInViewport()
    await page.waitForTimeout(300)
    await fits(page)

    const map = (await page.locator('.map-window').boundingBox())!
    if (height > width) {
      const sheet = (await page.locator('.sheet').boundingBox())!
      expect(sheet.y - map.y).toBeGreaterThanOrEqual(200)
      expect(sheet.width).toBeLessThanOrEqual(560)
    } else {
      // A phone on its side has no height to spare, so the panel stands beside the map.
      const dock = (await page.locator('.dock').boundingBox())!
      expect(dock.width).toBeCloseTo(340, -1)
      expect(map.x).toBeGreaterThanOrEqual(dock.x + dock.width - 1)
      expect(map.width).toBeGreaterThan(400)
      expect(map.height).toBeGreaterThan(200)
    }
  })
}

test('the sheet follows a drag, settles at a rest and still opens from the keyboard', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable cell,/ }).click()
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
