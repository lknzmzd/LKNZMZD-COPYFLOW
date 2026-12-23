import { test, expect } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { website, filename } from './webFixture'
import { mount, home } from './fixture'
import { webOrigin } from '../src/website'

test('website sample search, pins and clipboard work without uploading text', async ({
  page,
  context,
}, info) => {
  const outside = await website(context)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(webOrigin)
  await page.evaluate(() => document.fonts.ready)
  await expect(page.locator('.sampleRow:visible')).toHaveCount(4)
  await page.screenshot({ path: info.outputPath('desktop.png'), fullPage: true })
  const search = page.getByLabel('Search sample clips')
  await search.fill('brand')
  await expect(page.locator('.sampleRow:visible')).toHaveCount(1)
  await page.getByLabel('Pin Brand orange').click()
  await page.getByRole('button', { name: 'Pinned', exact: true }).click()
  await expect(page.locator('.sampleRow:visible')).toHaveCount(3)
  await page.getByLabel('Copy Brand orange').click()
  await expect(page.getByRole('status')).toHaveText('Copied to clipboard')
  await search.focus()
  await page.keyboard.press('Control+v')
  await expect(search).toHaveValue('#FF6036')
  await page.getByRole('button', { name: 'Templates', exact: true }).click()
  await expect(page.locator('.sampleRow:visible')).toHaveCount(2)
  await page.reload()
  await expect(page.getByLabel('Pin Brand orange')).toHaveAttribute('aria-pressed', 'false')
  expect(outside).toEqual([])
  expect(errors).toEqual([])
})

test('setup help, mobile menus, guide, download and policy are usable without an extension', async ({
  page,
  context,
}, info) => {
  const outside = await website(context)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(webOrigin)
  await page.screenshot({ path: info.outputPath('mobile.png'), fullPage: true })
  await page.getByRole('button', { name: 'Open library' }).click()
  await expect(page.getByRole('dialog')).toHaveText(/Enable buttons/)
  await page.getByRole('link', { name: 'Installation guide' }).click()
  await expect(page.getByRole('heading', { name: 'Install or update' })).toBeVisible()
  const started = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download for Chrome' }).click()
  const download = await started
  expect(download.suggestedFilename()).toBe(filename)
  expect(readFileSync(await download.path()).equals(readFileSync('release/LKNZMZD-Copyflow-Chrome.zip'))).toBe(true)
  await page.getByRole('button', { name: 'Navigation' }).click()
  await page.getByRole('navigation').getByText('Privacy').click()
  await expect(page.getByRole('heading', { name: 'Optional website buttons' })).toBeVisible()
  expect((await page.goto(webOrigin + '/unknown'))?.status()).toBe(404)
  await page.getByText('Back to Copyflow').click()
  await expect(page.locator('h1')).toContainText('Paste smarter.')
  expect(outside).toEqual([])
})

test('homepage and documentation fit phone, tablet and desktop widths', async ({ page, context }) => {
  await website(context)
  for (const path of ['/', '/guide/', '/privacy/']) {
    await page.goto(webOrigin + path)
    await page.evaluate(() => document.fonts.ready)
    for (const width of [320, 375, 418, 768, 920, 1280, 1600]) {
      await page.setViewportSize({ width, height: 820 })
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path + ' ' + width).toBe(
        width
      )
    }
  }
})

test('website buttons are independent of capture for the same host', async ({ page, context }) => {
  await mount(context)
  await page.goto(home + '?settings')
  await page.getByText('Enable buttons', { exact: true }).click()
  await expect(page.getByText('Disable buttons', { exact: true })).toBeVisible()
  await expect(page.locator('.site')).toHaveCount(0)
  await page.getByLabel('Website', { exact: true }).fill(webOrigin)
  await page.getByRole('button', { name: 'Enable', exact: true }).click()
  await expect(page.locator('.site')).toHaveCount(1)
  await page.getByText('Disable buttons', { exact: true }).click()
  await expect(page.getByText('Enable buttons', { exact: true })).toBeVisible()
  await expect(page.locator('.site')).toHaveCount(1)
  await page.getByLabel('Disable capture').click()
  await expect(page.locator('.site')).toHaveCount(0)
})

test('only trusted button clicks send an allowlisted action and failed launches show help', async ({
  context,
  page,
}) => {
  await website(context)
  await context.addInitScript(() => {
    Object.assign(window, { sent: [] })
    Object.assign(window.chrome ?? (window.chrome = {} as typeof chrome), {
      runtime: {
        id: 'fixture',
        sendMessage: async (m: { action: string }) => {
          ;(window as unknown as { sent: object[] }).sent.push(m)
          return m.action !== 'settings'
        },
      },
    })
  })
  await context.addInitScript({ path: 'dist/launcher.js' })
  await page.goto(webOrigin)
  const sent = () => page.evaluate(() => (window as unknown as { sent: object[] }).sent)
  await page.evaluate(() => document.querySelector<HTMLButtonElement>('.openTop')!.click())
  expect(await sent()).toEqual([])
  await page.keyboard.press('Escape')
  const target = page.locator('.tools [data-copyflow-open="new"]')
  await target.click()
  expect(await sent()).toEqual([{ type: 'website-open', action: 'new' }])
  await expect(page.getByRole('dialog')).not.toBeVisible()
  await page.locator('.tools [data-copyflow-open="settings"]').click()
  await expect(page.getByRole('dialog')).toBeVisible()
})
