import { expect, test } from '@playwright/test'

test('Pagesの入口で対局形式の説明を切り替えられる', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: '四風荘。' })).toBeVisible()
  await expect(page.getByText('東一局 〜 東四局')).toBeVisible()
  await page.getByRole('button', { name: '半荘戦' }).click()
  await expect(page.getByRole('button', { name: '半荘戦' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByText('東一局 〜 南四局')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('招待URLを直接開き、再読込してもルームIDが表示される', async ({ page }) => {
  await page.goto('./#/room/ab2c9d')
  await page.reload()
  await expect(page.getByRole('complementary')).toContainText('AB2C9D')
})
