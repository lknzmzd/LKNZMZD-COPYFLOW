import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { website } from './webFixture'
import { webOrigin, webPattern } from '../src/website'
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

// This separate test copy pre-grants the single website origin to avoid the
// native permission prompt. Never change dist/ or the release manifest here.
test('website opens only the four local screens and respects opt-out on open tabs', async () => {
  test.setTimeout(45000)
  const dir = mkdtempSync(resolve(tmpdir(), 'copyflow-web-test-'))
  cpSync(resolve('dist'), dir, { recursive: true })
  const manifestPath = resolve(dir, 'manifest.json')
  const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'))
  manifest.host_permissions = [webPattern]
  writeFileSync(manifestPath, JSON.stringify(manifest))
  const context = await chromium.launchPersistentContext('', {
    channel: 'chromium',
    headless: true,
    executablePath: process.env.CHROMIUM_PATH,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--disable-extensions-except=' + dir, '--load-extension=' + dir],
  })
  try {
    const sw =
      context.serviceWorkers()[0] || (await context.waitForEvent('serviceworker', { timeout: 8000 }))
    const base = sw.url().split('/worker.js')[0] + '/index.html'
    const settings = await context.newPage()
    await settings.goto(base + '?settings')
    await settings.getByRole('button', { name: 'Enable buttons' }).click()
    await expect(settings.getByRole('button', { name: 'Disable buttons' })).toBeVisible()
    const scripts = await sw.evaluate(() => chrome.scripting.getRegisteredContentScripts())
    expect(scripts.map((s) => s.js)).toEqual([['launcher.js']])
    await website(context)
    const web = await context.newPage()
    await web.goto(webOrigin)
    await web.bringToFront()
    for (const [action, suffix] of [
      ['library', ''],
      ['new', '?new'],
      ['templates', '?templates'],
      ['settings', '?settings'],
    ]) {
      const opened = context.waitForEvent('page', { timeout: 6000 })
      await web.locator('.tools [data-copyflow-open="' + action + '"]').click()
      const page = await opened
      await expect(page).toHaveURL(base + suffix)
      if (action === 'new') await expect(page.getByLabel('Clip text')).toHaveValue('')
      if (action === 'templates')
        await expect(page.getByRole('heading', { name: 'Templates', exact: true })).toBeVisible()
      if (action === 'settings')
        await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible()
      if (action === 'library') await expect(page.getByText('Save your first clip')).toBeVisible()
      await page.close()
      await web.bringToFront()
    }
    await sw.evaluate(() =>
      chrome.scripting.unregisterContentScripts({ ids: ['copyflow-website-buttons'] })
    )
    await web.locator('.openTop').click()
    await expect(web.getByRole('dialog', { name: 'Connect Copyflow' })).toBeVisible()
    await expect(settings.locator('article')).toHaveCount(0)
  } finally {
    await context.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
