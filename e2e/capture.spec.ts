import { test, expect } from '@playwright/test'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'

// Real browser input and IndexedDB. Only the extension API boundary is stubbed.
test('capture skips editable controls and synthetic events', async ({ page }) => {
  await page.setContent(
    '<p>Example selection</p><textarea>Private field</textarea><div contenteditable>Draft text</div>'
  )
  await page.evaluate(() => {
    Object.assign(window, { sent: [] })
    Object.assign(window.chrome ?? (window.chrome = {} as typeof chrome), {
      runtime: {
        id: 'fixture',
        sendMessage: async (m: { type: string; text: string }) => {
          if (m.type === 'capture-allowed') return true
          ;(window as unknown as { sent: string[] }).sent.push(m.text)
        },
      },
    })
  })
  await page.addScriptTag({ path: resolve('dist/capture.js') })
  await page.locator('p').selectText()
  await page.evaluate(() => document.dispatchEvent(new ClipboardEvent('copy', { bubbles: true })))
  const captured = () => page.evaluate(() => (window as unknown as { sent: string[] }).sent)
  expect(await captured()).toEqual([])
  await page.keyboard.press('Control+c')
  expect(await captured()).toEqual(['Example selection'])
  for (const field of ['textarea', 'div']) {
    await page.locator(field).click()
    await page.keyboard.press('Control+a')
    await page.keyboard.press('Control+c')
  }
  expect(await captured()).toEqual(['Example selection'])
})
test('bundled worker processes a menu selection, validates origins and respects revocation', async ({
  page,
}) => {
  const file = pathToFileURL(resolve('release/LKNZMZD-Copyflow-Preview.html')).href
  await page.goto(file)
  await expect(page.locator('article')).toHaveCount(12)
  await page.evaluate(() => {
    const fixture = { grant: true, registered: true }
    const hook = (key: string) => ({
      addListener: (fn: unknown) => Object.assign(fixture, { [key]: fn }),
    })
    Object.assign(window, { fixture })
    Object.assign(window.chrome ?? (window.chrome = {} as typeof chrome), {
      runtime: { id: 'ext', onMessage: hook('msg'), onInstalled: hook('install') },
      contextMenus: { onClicked: hook('menu') },
      commands: { onCommand: hook('command') },
      permissions: { onRemoved: hook('removed'), contains: async () => fixture.grant },
      scripting: {
        getRegisteredContentScripts: async () =>
          fixture.registered ? [{ js: ['capture.js'], matches: ['https://allowed.example/*'] }] : [],
      },
      action: { setBadgeBackgroundColor: async () => {}, setBadgeText: async () => {} },
    })
  })
  await page.addScriptTag({ type: 'module', content: readFileSync('dist/worker.js', 'utf8') })
  const result = await page.evaluate(async () => {
    type Fixture = {
      grant: boolean
      registered: boolean
      menu: (a: object, b: object) => void
      msg: (m: object, s: object, r: (v: boolean) => void) => boolean
    }
    const f = (window as unknown as { fixture: Fixture }).fixture
    const send = (url: string, opts = {}) =>
      new Promise<boolean>((resolve) => {
        const wait = f.msg(
          { type: 'copied-selection', text: 'From page' },
          { id: 'ext', tab: { id: 5 }, frameId: 0, url, ...opts },
          resolve
        )
        if (!wait) resolve(false)
      })
    f.menu(
      {
        menuItemId: 'save-selection',
        selectionText: 'Context clip',
        pageUrl: 'https://demo.example/private?x=3',
      },
      { id: 5 }
    )
    const site = 'https://allowed.example/a'
    const values = [
      await send(site),
      await send(site),
      await send(site, { tab: { incognito: true } }),
      await send(site, { frameId: 1 }),
      await send(site, { id: 'other' }),
      await send('https://unlisted.example/a'),
    ]
    f.grant = false
    values.push(await send(site))
    f.grant = true
    f.registered = false
    values.push(await send(site))
    return values
  })
  expect(result).toEqual([true, true, false, false, false, false, false, false])
  await expect(page.locator('article')).toHaveCount(14)
  await page.getByLabel('Search clips').fill('context clip')
  await expect(page.locator('.metadata')).toContainText('demo.example')
  await expect(page.locator('.metadata')).not.toContainText('/private')
  await page.getByLabel('Search clips').fill('From page')
  await expect(page.locator('.metadata')).toContainText('2 times')
})
test('a range spanning editable content is skipped even with plain endpoints', async ({ page }) => {
  await page.setContent(
    '<section><b>Before</b><div contenteditable>Draft text</div><b>After</b></section>'
  )
  await page.evaluate(() => {
    Object.assign(window, { sent: 0 })
    Object.assign(window.chrome ?? (window.chrome = {} as typeof chrome), {
      runtime: {
        id: 'fixture',
        sendMessage: async () => {
          ;(window as unknown as { sent: number }).sent++
        },
      },
    })
  })
  await page.addScriptTag({ path: resolve('dist/capture.js') })
  await page.locator('section').selectText()
  await page.keyboard.press('Control+c')
  expect(await page.evaluate(() => (window as unknown as { sent: number }).sent)).toBe(0)
})
test('a stale listener sends no selection after capture is revoked', async ({ page }) => {
  await page.setContent('<p>Private selection</p>')
  await page.evaluate(() => {
    Object.assign(window, { sent: [] })
    Object.assign(window.chrome ?? (window.chrome = {} as typeof chrome), {
      runtime: {
        id: 'fixture',
        sendMessage: async (m: object) => {
          ;(window as unknown as { sent: object[] }).sent.push(m)
          return false
        },
      },
    })
  })
  await page.addScriptTag({ path: resolve('dist/capture.js') })
  await page.locator('p').selectText()
  await page.keyboard.press('Control+c')
  expect(await page.evaluate(() => (window as unknown as { sent: object[] }).sent)).toEqual([
    { type: 'capture-allowed' },
  ])
})
