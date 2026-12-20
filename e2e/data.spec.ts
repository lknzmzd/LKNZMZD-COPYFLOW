import { expect, test } from '@playwright/test'
import { mount, home, seedLegacy, inspect } from './fixture'
import { samples } from '../src/sample'

test('v0.1 plaintext is migrated without losing text, pins or templates', async ({ context, page }) => {
  const requests = await mount(context)
  const sample = samples()
  await seedLegacy(page, sample)
  await expect(page.locator('.content')).toHaveText(sample.clips[0].text)
  expect(await inspect(page)).toEqual({ encrypted: true, extractable: false, algorithm: 'AES-GCM' })
  await page.reload()
  await expect(page.locator('article')).toHaveCount(12)
  await page.locator('nav .pinned').click()
  await expect(page.locator('article')).toHaveCount(3)
  await page.locator('nav .templates').click()
  await expect(page.locator('article')).toHaveCount(3)
  expect(requests).toEqual([])
})
test('unreadable encrypted library is preserved if its key goes missing', async ({ context, page }) => {
  await mount(context)
  await seedLegacy(page, samples())
  expect((await inspect(page, true)).encrypted).toBe(true)
  await page.reload()
  await expect(page.getByText('Couldn’t open this library')).toBeVisible()
  expect((await inspect(page)).encrypted).toBe(true)
})
test('simultaneous writes survive a popup and library reload', async ({ context, page }) => {
  await mount(context)
  const p2 = await context.newPage()
  await Promise.all([page.goto(home), p2.goto(home + '?popup')])
  await Promise.all(
    [page, p2].map(async (p, i) => {
      await p.getByRole('button', { name: 'New clip' }).click()
      await p.getByLabel('Clip text').fill('Parallel ' + i)
    })
  )
  await Promise.all([page, p2].map((p) => p.getByRole('button', { name: 'Save clip' }).click()))
  await expect(page.locator('article')).toHaveCount(2)
  await expect(p2.locator('article')).toHaveCount(2)
  await page.reload()
  await expect(page.locator('article')).toHaveCount(2)
  expect((await inspect(page)).encrypted).toBe(true)
})
