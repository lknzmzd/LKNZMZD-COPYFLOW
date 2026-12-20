import { expect, test, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { home, mount, inspect, seedLegacy } from './fixture'
import { emptyLibrary, upsert } from '../src/model'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const pass = 'A sample phrase 123'
test('download, reject an incorrect passphrase, review and restore in a fresh profile', async ({
  page,
  context,
  browser,
}) => {
  test.setTimeout(40000)
  const requests = await mount(context)
  const library = emptyLibrary()
  const pin = { text: 'Sample clip — Bakı', title: 'Saved note', pinned: true, template: false }
  upsert(library, pin)
  upsert(library, { ...pin, pinned: false, text: 'Local text', title: 'Original title' })
  upsert(library, {
    ...pin,
    pinned: false,
    text: 'Welcome {{name}}!',
    template: true,
    title: 'Greeting',
  })
  await seedLegacy(page, library)
  await button(page, 'Settings').click()
  await button(page, 'Export backup').click()
  await page.getByLabel('Backup passphrase').fill(pass)
  await page.getByLabel('Confirm passphrase').fill('Different value')
  await button(page, 'Download backup').click()
  await expect(page.getByRole('alert')).toContainText('do not match')
  await page.getByLabel('Confirm passphrase').fill(pass)
  const download = page.waitForEvent('download')
  await button(page, 'Download backup').click()
  const file = await download
  expect(file.suggestedFilename()).toMatch(/\.copyflow$/)
  const path = await file.path()
  const bytes = await readFile(path)
  expect(bytes.includes(pin.text)).toBe(false)
  const destination = await browser.newContext({ viewport: { width: 375, height: 720 } })
  try {
    const otherRequests = await mount(destination)
    const p = await destination.newPage()
    const local = emptyLibrary()
    upsert(local, { ...pin, text: 'Local text', title: 'New title', pinned: false })
    await seedLegacy(p, local)
    await p.goto(home + '?settings')
    await button(p, 'Restore backup').click()
    await p.getByLabel('Backup file').setInputFiles(path)
    await p.getByLabel('Backup passphrase').fill('Wrong phrase 123')
    await button(p, 'Review backup').click()
    await expect(p.getByRole('alert')).toContainText('Incorrect passphrase')
    await expect(p.locator('article')).toHaveCount(1)
    await p.getByLabel('Backup passphrase').fill(pass)
    await button(p, 'Review backup').click()
    await expect(p.locator('.restoreSummary dd')).toHaveText(['2', '1', '0'])
    await expect(p.locator('article')).toHaveCount(1)
    const dialog = p.getByRole('dialog')
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await button(p, 'Restore items').click()
    await expect(p.getByRole('status')).toHaveText('2 items restored')
    await p.goto(home)
    await expect(p.locator('article')).toHaveCount(2)
    await expect(p.locator('.clips')).toContainText('New title')
    await button(p, 'Menu').click()
    await p.locator('nav .pinned').click()
    await expect(p.locator('.clips')).toContainText(pin.text)
    await button(p, 'Menu').click()
    await p.locator('nav .templates').click()
    await expect(p.locator('.clips')).toContainText('Welcome {{name}}!')
    expect((await inspect(p)).encrypted).toBe(true)
    expect(otherRequests).toEqual([])
    expect(requests).toEqual([])
  } finally {
    await destination.close()
  }
})
test('popup opens backup tools in a tab and refuses an invalid file', async ({ page, context }) => {
  await mount(context)
  await page.setViewportSize({ width: 418, height: 578 })
  await page.goto(home + '?popup')
  await button(page, 'Settings').click()
  const opened = context.waitForEvent('page')
  await button(page, 'Manage backups in the library').click()
  const p = await opened
  await expect(button(p, 'Export backup')).toBeDisabled()
  await button(p, 'Restore backup').click()
  await p
    .getByLabel('Backup file')
    .setInputFiles({
      name: 'invalid.copyflow',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('invalid'),
    })
  await p.getByLabel('Backup passphrase').fill(pass)
  await button(p, 'Review backup').click()
  await expect(p.getByRole('alert')).toContainText('valid Copyflow backup')
  await button(p, 'Cancel').click()
  await button(p, 'Done').click()
  await expect(p.getByText('Save your first clip')).toBeVisible()
})
