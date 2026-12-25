import { expect, test } from '@playwright/test'

/* What the map draws, with NASA Mars Trek unreachable and with motion on. */

test.use({ reducedMotion: 'no-preference' })

test('terrain overlays stay above the relief that replaces missing imagery', async ({ page }) => {
  await page.route('**://trek.nasa.gov/**', (r) => r.abort())
  await page.goto('/')
  const images = page.locator('.leaflet-map-pane img.leaflet-image-layer')
  await expect(images).toHaveCount(2)
  const layers = await images.evaluateAll((nodes) =>
    nodes.map((n) => ({ overlay: n.classList.contains('cells'), z: Number(getComputedStyle(n.closest('.leaflet-pane')!).zIndex) })),
  )
  const base = layers.find((l) => !l.overlay)!
  const overlay = layers.find((l) => l.overlay)!
  expect(overlay.z).toBeGreaterThan(base.z)
})

test('an edit while the route is still drawing leaves only the finished new route', async ({ page }) => {
  await page.goto('/')
  const line = page.locator('path.route-line')
  const lengths = () => line.evaluateAll((l) => l.map((p) => Math.round((p as SVGPathElement).getTotalLength())))
  await page.getByRole('button', { name: /^Use nearest usable cell,/ }).click()
  await expect(line).toHaveCount(2)
  // The other preference takes a different line, so a drawing left running would put the old one back.
  // The click is made inside the page to stay well within the 1.6 s the drawing takes.
  await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('[role=radiogroup] label')].find((n) => n.textContent === 'Lower slope')!.click())
  await page.waitForTimeout(2200)
  await expect(line).toHaveCount(2)
  const afterEdit = await lengths()

  await page.getByRole('tab', { name: 'Setup' }).click()
  const choose = (name: string) => page.getByRole('radiogroup', { name: 'Route preference' }).getByText(name, { exact: true })
  await choose('Shortest traversable').click()
  await page.waitForTimeout(600)
  const shortest = await lengths()
  await choose('Lower slope').click()
  await page.waitForTimeout(600)
  expect(shortest).not.toEqual(await lengths())
  expect(afterEdit).toEqual(await lengths())
})
