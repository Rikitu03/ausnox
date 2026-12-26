import { expect, test, type Page } from '@playwright/test'

/*
 * What someone reads without opening anything, on the real data: short pieces, in words that need no
 * background in space or mapping. Exact terms and figures stay, one tap away, behind the disclosures.
 */

const JARGON =
  /\b(EVA|DTM|DEM|LTST|MSD|Ls|A\*|WMTS|CTX|MOLA|HiRISE|X2b|areoid|planetocentric|planimetric|orthomosaic|georeference|deterministic|traversable|metadata|checksum|cells?|solar time|registration|derived|epistemic)\b|A\*|T\+\d/i

/** Text on show, block by block: no closed disclosures, nothing for screen readers only, no data credits. */
const blocks = (page: Page, root: string) =>
  page.locator(root).evaluate((node) => {
    const out: string[] = []
    for (const el of node.querySelectorAll<HTMLElement>('p, li, dt, dd, h1, h2, h3, h4, button, label, summary, th, td, option, a')) {
      if (el.querySelector('p, li, dt, dd, h1, h2, h3, button, label, summary, td')) continue
      if (el.closest('.sr-only, [aria-hidden=true], [inert]') || el.offsetParent === null) continue
      const closed = el.closest('details:not([open])')
      if (closed && !el.closest('summary')) continue
      const text = el.innerText.replace(/\s+/g, ' ').trim()
      if (text) out.push(text)
    }
    return out
  })

async function reads(page: Page, root: string, where: string) {
  const found = await blocks(page, root)
  expect(found.length, where).toBeGreaterThan(3)
  expect(found.filter((t) => JARGON.test(t)), `${where}: words to explain or move behind a tap`).toEqual([])
  expect(found.filter((t) => t.length > 130), `${where}: paragraphs to break up`).toEqual([])
}

const view = (page: Page, name: string) => page.getByRole('navigation', { name: 'Views' }).getByRole('button', { name }).click()

test('plan, result, terrain, simulate and summary read in short plain pieces', async ({ page }) => {
  await page.goto('/')
  const use = page.getByRole('button', { name: /^Use nearest usable spot,/ })
  await expect(use).toBeVisible()
  await reads(page, '#main', 'choosing a spot')
  await use.click()
  await expect(page.getByRole('button', { name: 'Start simulation', exact: true })).toBeEnabled()
  await reads(page, '#main', 'result')
  await page.getByRole('tab', { name: 'Setup' }).click()
  await page.getByRole('button', { name: /^Speed, limits and start time/ }).click()
  await reads(page, '#main', 'setup')
  await view(page, 'Terrain')
  await reads(page, '#main', 'terrain layers')
  await page.getByRole('button', { name: /View place/ }).first().click()
  await reads(page, '#main', 'a place')
  await page.getByRole('button', { name: 'Show on map' }).click()
  await page.getByRole('tab', { name: 'Surface' }).click()
  await reads(page, '#main', 'surface')
  await view(page, 'Simulate')
  await reads(page, '#main', 'playback')
  await page.getByRole('tab', { name: 'Timeline' }).click()
  await reads(page, '#main', 'timeline')
  await view(page, 'Summary')
  await reads(page, '#main', 'summary')
})

test('a plan that fails says why, in plain words, with the exact finding one tap away', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable spot,/ }).click()
  await page.getByRole('tab', { name: 'Setup' }).click()
  await page.getByRole('button', { name: /^Speed, limits and start time/ }).click()
  const start = page.getByRole('spinbutton', { name: /^Start time/ })
  await start.fill('17')
  await start.press('Enter')
  await page.getByRole('tab', { name: 'Result' }).click()
  await expect(page.getByRole('status', { name: 'Mission verdict' })).toContainText('Not enough time for this walk')
  await reads(page, '#main', 'a late result')
  await page.getByText('Exact finding').first().click()
  await expect(page.getByText(/Return before sunset with reserve/)).toBeVisible()
})

test('what is real, help and sources read in short plain pieces', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^What is real/ }).click()
  await reads(page, '[role=dialog]', 'what is real')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Help' }).click()
  for (const tab of ['Getting started', 'Understanding results', 'Data and science', 'About Ausnox']) {
    await page.getByRole('tab', { name: tab }).click()
    await reads(page, '[role=dialog]', `help, ${tab}`)
  }
  await page.keyboard.press('Escape')
  await view(page, 'Sources')
  await reads(page, '#main', 'sources')
})
