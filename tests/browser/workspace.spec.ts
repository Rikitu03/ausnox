import { expect, test, type Locator, type Page } from '@playwright/test'

/*
 * The immersive workspace: one mission panel, focus map and the shared map container. These checks measure
 * real layout in Chromium, which jsdom cannot: map and canvas sizes, markers holding still while the panel
 * moves, and the 3D camera aspect following the canvas.
 */

const TILE = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mM8u2BhPQAHZgKzl0FIzgAAAABJRU5ErkJggg==', 'base64')

async function openMission(page: Page) {
  // Stand-in imagery, so these layout checks give the same answer whether or not NASA Mars Trek can be reached.
  await page.route('**://trek.nasa.gov/**', (r) =>
    r.fulfill({ status: 200, contentType: 'image/png', headers: { 'access-control-allow-origin': '*' }, body: TILE }),
  )
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable cell,/ }).click()
  await expect(page.getByRole('button', { name: 'Start simulation', exact: true })).toBeEnabled()
}

const box = async (l: Locator) => (await l.boundingBox())!
const settle = (page: Page) => page.waitForTimeout(350)

test('desktop: hiding the panel gives the map its space and moves nothing on the map', async ({ page }) => {
  await openMission(page)
  const map = page.locator('.map-window')
  const habitat = page.locator('.mk-habitat')
  const viewport = page.viewportSize()!
  const full = await box(map)
  const planner = page.getByRole('tabpanel', { name: 'Mission planner' })
  const status = page.getByRole('tabpanel', { name: 'Mission status' })
  const dock = await box(page.locator('.dock'))
  expect(dock.width).toBeGreaterThanOrEqual(320)
  expect(dock.width).toBeLessThanOrEqual(380)
  expect(full.width).toBeGreaterThan(viewport.width - dock.width - 60)
  await expect(status).toBeVisible()
  // The scale bar is drawn from the zoom level, so an unchanged bar means an unchanged zoom.
  const scaleBar = page.getByLabel(/^Map scale: bar is/)
  const scale = { label: await scaleBar.getAttribute('aria-label'), width: (await box(scaleBar.locator('span').first())).width }

  const before = await box(habitat)
  await page.getByRole('button', { name: 'Hide mission panel' }).click()
  await settle(page)
  await expect(status).toBeHidden()
  await expect(planner).toBeHidden()
  const wide = await box(map)
  expect(wide.width).toBeGreaterThan(viewport.width - 40)
  expect(wide.width - full.width).toBeGreaterThan(dock.width - 20)
  const after = await box(habitat)
  expect(Math.abs(after.x - before.x)).toBeLessThan(2)
  expect(Math.abs(after.y - before.y)).toBeLessThan(2)
  await expect(page.getByRole('button', { name: 'Show mission panel' })).toBeFocused()

  // Zoom never changed with any of it, and imagery reaches the newly exposed left edge.
  expect(await scaleBar.getAttribute('aria-label')).toBe(scale.label)
  expect((await box(scaleBar.locator('span').first())).width).toBeCloseTo(scale.width, 0)
  await expect
    .poll(() =>
      page.evaluate(() => {
        const m = document.querySelector('.map-window')!.getBoundingClientRect()
        return [...document.querySelectorAll<HTMLImageElement>('.leaflet-tile-loaded')].some((t) => {
          const r = t.getBoundingClientRect()
          return r.left <= m.left + 2 && r.right > m.left + 40 && r.top < m.top + m.height / 2 && r.bottom > m.top + m.height / 2
        })
      }),
    )
    .toBe(true)

  await page.getByRole('button', { name: 'Show mission panel' }).click()
  await settle(page)
  expect((await box(map)).width).toBeCloseTo(full.width, -1)
  expect(Math.abs((await box(habitat)).x - before.x)).toBeLessThan(2)
  await expect(status).toBeVisible()
})

test('focus map in 2D and 3D: full workspace, camera kept, exact layout restored', async ({ page }) => {
  await openMission(page)
  const planner = page.getByRole('tabpanel', { name: 'Mission planner' })
  const status = page.getByRole('tabpanel', { name: 'Mission status' })
  await page.getByRole('tab', { name: 'Setup' }).click()
  await page.getByRole('button', { name: 'Focus map', exact: true }).click()
  await settle(page)
  const map = page.locator('.map-window')
  expect((await box(map)).width).toBeGreaterThan(page.viewportSize()!.width - 40)
  await expect(planner).toBeHidden()
  await expect(page.getByRole('button', { name: 'Exit focus map' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('button', { name: 'Legend' })).toBeVisible()

  // Simulation keeps working while focused.
  const clock = page.getByRole('region', { name: 'Simulated mission clock' })
  await clock.getByRole('button', { name: 'Start simulation' }).click()
  await expect(page.locator('.mk-walker')).toBeVisible()
  await clock.getByRole('button', { name: 'Pause simulation' }).click()

  // 3D while focused: the canvas fills the workspace with an undistorted camera.
  await page.getByRole('button', { name: '3D terrain view', exact: true }).click()
  const canvas = page.locator('canvas[aria-label^="3D Jezero"]')
  await expect(canvas).toHaveAttribute('data-triangles', '80000')
  await page.getByLabel('3D surface').selectOption('elevation')
  await settle(page)
  const c = await box(canvas)
  expect(c.width).toBeGreaterThan(page.viewportSize()!.width - 40)
  const aspect = await canvas.evaluate((n) => (n as HTMLCanvasElement).width / (n as HTMLCanvasElement).height)
  expect(aspect).toBeCloseTo(c.width / c.height, 1)
  await page.getByRole('button', { name: 'Camera and inspect' }).click()
  await page.getByRole('button', { name: 'Focus route', exact: true }).click()
  await page.keyboard.press('Escape') // closes the popover, not focus mode
  await expect(page.getByRole('button', { name: 'Exit focus map' })).toBeVisible()
  await settle(page)
  const target = await canvas.getAttribute('data-camera-target')

  // Exit: the panel comes back on the tab it was left on, and the camera does not move.
  await page.keyboard.press('Escape')
  await settle(page)
  await expect(planner).toBeVisible()
  await expect(status).toBeHidden()
  await expect(canvas).toHaveAttribute('data-camera-target', target!)
  const narrower = await box(canvas)
  expect(narrower.width).toBeLessThan(c.width - 300)
  const aspect2 = await canvas.evaluate((n) => (n as HTMLCanvasElement).width / (n as HTMLCanvasElement).height)
  expect(aspect2).toBeCloseTo(narrower.width / narrower.height, 1)

  // A panel that was already hidden stays hidden after focus mode, and 2D and 3D share it.
  await page.getByRole('button', { name: 'Hide mission panel' }).click()
  await page.getByRole('button', { name: 'Focus map', exact: true }).click()
  await page.getByRole('button', { name: 'Exit focus map' }).click()
  await expect(page.getByRole('button', { name: 'Show mission panel' })).toBeVisible()
  const scene = await canvas.getAttribute('data-scene-id')
  await page.getByRole('button', { name: '3D terrain view', exact: true }).click()
  await expect(page.locator('.leaflet-container')).toBeVisible()
  await expect(planner).toBeHidden()
  await page.getByRole('button', { name: '3D terrain view', exact: true }).click()
  await expect(canvas).toHaveAttribute('data-scene-id', scene!)
  await expect(page.getByLabel('3D surface')).toHaveValue('elevation')
})

test('browser resize across breakpoints keeps the map filling the workspace', async ({ page }) => {
  await openMission(page)
  for (const [width, height, sheet] of [[1024, 768, false], [768, 1024, true], [390, 844, true], [1568, 1040, false]] as const) {
    await page.setViewportSize({ width, height })
    await settle(page)
    const m = await box(page.locator('.map-window'))
    if (sheet) expect(m.width).toBeGreaterThan(width - 40)
    else expect(m.width).toBeGreaterThan(width - 420)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true)
  }
})

test('phone sheet: opens on one tab at a time, Escape lowers it, the map takes taps again', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await openMission(page)
  const planner = page.getByRole('tabpanel', { name: 'Mission planner' })
  const status = page.getByRole('tabpanel', { name: 'Mission status' })
  await expect(status).toBeVisible()
  await expect(planner).toBeHidden()
  expect((await box(page.locator('.sheet'))).width).toBeCloseTo(390, -1)
  await page.getByRole('tab', { name: 'Setup' }).click()
  await expect(planner).toBeVisible()
  await expect(status).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(planner).toBeHidden()
  await settle(page)

  const m = await box(page.locator('.map-window'))
  await page.mouse.click(m.x + m.width / 2, m.y + m.height * 0.4)
  await expect(page.getByText(/^(Measured|Demo) terrain, /)).toBeVisible()
  await page.getByRole('button', { name: '3D terrain view', exact: true }).click()
  await expect(page.locator('canvas[aria-label^="3D Jezero"]')).toHaveAttribute('data-triangles', '80000')
})
