import { test, expect, chromium } from '@playwright/test'
import { resolve } from 'node:path'

// Requires the full Chromium binary with extension support.
test('load the unpacked extension, create a clip and open it in the popup', async () => {
  const dir = resolve('dist')
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    executablePath: process.env.CHROMIUM_PATH,
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
  })
  try {
    const sw =
      context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 8000 }))
    const base = sw.url().split('/worker.js')[0] + '/index.html'
    const page = await context.newPage()
    await page.goto(base)
    await expect(page.getByText('Save your first clip')).toBeVisible()
    await page.getByRole('button', { name: 'Add clip' }).click()
    await page.getByLabel('Clip text').fill('Offline test')
    await page.getByRole('button', { name: 'Save clip' }).click()
    await expect(page.locator('.content')).toHaveText('Offline test')
    const popup = await context.newPage()
    await popup.setViewportSize({ width: 418, height: 578 })
    await popup.goto(base + '?popup')
    await expect(popup.locator('article')).toHaveCount(1)
    await popup.getByRole('button', { name: 'Preview Offline test' }).click()
    await expect(popup.locator('.content')).toHaveText('Offline test')
    await popup.getByRole('button', { name: 'Pin', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Unpin', exact: true })).toBeVisible()
    await popup.getByRole('button', { name: 'Back to clips' }).click()
    await popup.getByRole('button', { name: 'New clip', exact: true }).click()
    await popup.getByLabel('Clip text').fill('From the popup')
    await popup.getByRole('button', { name: 'Save clip' }).click()
    await popup.getByRole('button', { name: 'Combine clips' }).click()
    await popup.getByRole('button', { name: 'Select Offline test' }).click()
    await popup.getByRole('button', { name: 'Select From the popup' }).click()
    await popup.getByRole('button', { name: 'Review selection (2)' }).click()
    await popup.getByLabel('Separator', { exact: true }).selectOption('comma')
    await popup.getByRole('button', { name: 'Save as clip' }).click()
    await expect(popup.getByLabel('Clip text')).toHaveValue('Offline test, From the popup')
    await popup.getByRole('button', { name: 'Save clip' }).click()
    await expect(page.locator('article')).toHaveCount(3)
    await expect(
      page.getByRole('button', { name: 'Preview Offline test, From the popup' })
    ).toBeVisible()
    await popup.getByRole('button', { name: 'Settings' }).click()
    await expect(popup.getByText('Automatic capture', { exact: true })).toBeVisible()
    expect(await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts())).toEqual([])
  } finally {
    await context.close()
  }
})
