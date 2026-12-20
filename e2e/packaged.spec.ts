import { expect, test } from '@playwright/test'
import { mount, home } from './fixture'
test('store archive opens empty, respects its CSP and shows permission controls', async ({
  page,
  context,
}) => {
  const requests = await mount(context)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.setViewportSize({ width: 418, height: 578 })
  await page.goto(home + '?popup')
  await expect(page.getByText('Save your first clip')).toBeVisible()
  await expect(page.locator('article')).toHaveCount(0)
  await page.getByRole('button', { name: 'Settings' }).click()
  await expect(page.getByLabel('Website')).toHaveValue('https://demo.example')
  await page.getByRole('button', { name: 'Enable', exact: true }).click()
  await expect(page.locator('.site')).toHaveText('https://demo.example')
  await page.getByRole('button', { name: 'Disable capture' }).click()
  await expect(page.locator('.site')).toHaveCount(0)
  const newTab = context.waitForEvent('page')
  await page.getByText('Privacy and permissions').click()
  const policy = await newTab
  await expect(policy.getByRole('heading', { name: 'Privacy and permissions' })).toBeVisible()
  expect(requests).toEqual([])
  expect(errors).toEqual([])
})
test('clipboard round trip preserves untouched JSON and URL tokens', async ({ page, context }) => {
  await mount(context)
  await page.goto(home)
  const samples = [
    [
      'json',
      '{"id":9007199254740993,"key":0,"key":1}',
      '{\n  "id": 9007199254740993,\n  "key": 0,\n  "key": 1\n}',
    ],
    [
      'url',
      'https://Example.org/search?x=a%20b&gclid=q&y=~#frag',
      'https://Example.org/search?x=a%20b&y=~#frag',
    ],
  ]
  for (const [mode, input, expected] of samples) {
    await page.getByRole('button', { name: 'New clip' }).click()
    await page.getByLabel('Clip text').fill(input)
    await page.getByRole('button', { name: 'Save clip' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await page.getByLabel('Copy format').selectOption(mode)
    await page.getByRole('button', { name: 'Copy to clipboard' }).click()
    await expect(page.getByRole('status')).toContainText('Copied')
    await page.getByRole('button', { name: 'New clip' }).click()
    await page.getByLabel('Clip text').focus()
    await page.keyboard.press('Control+v')
    await expect(page.getByLabel('Clip text')).toHaveValue(expected)
    await page.getByRole('button', { name: 'Cancel' }).click()
  }
})
