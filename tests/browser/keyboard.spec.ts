import { expect, test, type Locator, type Page } from '@playwright/test'

const calculate = async (page: Page) => {
  await page.goto('/')
  await page.getByRole('button', { name: /^Use nearest usable spot,/ }).click()
  await expect(page.getByRole('button', { name: 'Start simulation', exact: true })).toBeEnabled()
}

test('desktop coordinate dialog restores its external keyboard opener', async ({ page }) => {
  await calculate(page)
  await page.getByRole('tab', { name: 'Setup' }).click()
  const disclosure = page.getByRole('button', { name: 'Habitat coordinates', exact: true })
  await disclosure.focus()
  await page.keyboard.press('Enter')
  const opener = page.getByRole('button', { name: 'Enter coordinates', exact: true }).first()
  await opener.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Enter habitat coordinates' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(opener).toBeFocused()
})

test('tablet: source drawer and coordinate dialog return focus inside the sheet, Escape then lowers it', async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 })
  await calculate(page)
  await page.getByRole('tab', { name: 'Setup' }).focus()
  await page.keyboard.press('Enter')
  const sheet = page.getByRole('tabpanel', { name: 'Mission planner' })
  await expect(sheet).toBeVisible()
  const details = sheet.locator('summary').filter({ hasText: 'How routes are chosen' })
  await details.focus()
  await page.keyboard.press('Enter')
  const source = sheet.getByRole('button', { name: /Show source:/ }).first()
  await source.focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(sheet).toBeVisible()
  await expect(source).toBeFocused()

  await sheet.getByRole('button', { name: 'Habitat coordinates', exact: true }).focus()
  await page.keyboard.press('Enter')
  const entry = sheet.getByRole('button', { name: 'Enter coordinates', exact: true }).first()
  await entry.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Enter habitat coordinates' })
  await expect(dialog).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).not.toBeVisible()
  await expect(entry).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(sheet).toBeHidden()
  await expect(page.locator('#dock-control')).toBeFocused()
})

test('a whole mission can be planned, calculated, simulated and read from the keyboard', async ({ page }) => {
  await page.goto('/')
  // Tab until a control is reached, the way a person would, so an unreachable control fails here.
  const tabTo = async (target: Locator) => {
    for (let i = 0; i < 70; i++) {
      if (await target.evaluate((n) => n === document.activeElement).catch(() => false)) return
      await page.keyboard.press('Tab')
    }
    await expect(target).toBeFocused({ timeout: 100 })
  }
  const enterPoint = async (button: Locator, x: string, y: string) => {
    await tabTo(button)
    await page.keyboard.press('Enter')
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.type(x)
    await page.keyboard.press('Tab')
    await page.keyboard.type(y)
    await page.keyboard.press('Enter')
  }
  await tabTo(page.getByRole('button', { name: 'Reset', exact: true }))
  await page.keyboard.press('Enter')
  const enter = page.getByRole('button', { name: 'Enter coordinates', exact: true })
  await enterPoint(enter.first(), '900', '700')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await enterPoint(enter.last(), '850', '750')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await tabTo(page.getByRole('button', { name: /^Calculate/ }))
  await page.keyboard.press('Enter')
  const verdict = page.getByRole('status', { name: 'Mission verdict' })
  await expect(verdict).toContainText('under selected assumptions')
  await tabTo(page.getByRole('button', { name: 'Start simulation', exact: true }))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'Pause simulation' })).toBeFocused()
  await tabTo(page.getByRole('button', { name: 'Full summary' }))
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: 'Your day on Mars' })).toBeVisible()
})

test('with reduced motion nothing is still moving 100 ms after Calculate', async ({ page }) => {
  await calculate(page)
  await page.getByRole('tab', { name: 'Setup' }).click()
  await page.getByRole('radiogroup', { name: 'Route preference' }).getByText('Gentler slopes', { exact: true }).click()
  await page.getByRole('button', { name: 'Recalculate mission' }).click()
  await expect(page.getByRole('status', { name: 'Mission verdict' })).toBeVisible()
  await page.waitForTimeout(100)
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a as CSSAnimation).animationName ?? 'transition'))
  expect(running).toEqual([])
})
