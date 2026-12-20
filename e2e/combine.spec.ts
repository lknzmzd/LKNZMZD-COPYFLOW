import { test, expect, type Page } from '@playwright/test'
import { mount, seedLegacy, home, inspect } from './fixture'
import { emptyLibrary, upsert } from '../src/model'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const data = () => {
  const s = emptyLibrary()
  upsert(s, { title: 'First', text: ' Hello   Bakı ', template: false, pinned: true })
  upsert(s, { title: 'Second', text: 'Next\nline', template: false })
  upsert(s, { title: 'Third', text: 'Finish', template: false })
  upsert(s, { title: 'Template', text: 'Hi {{name}}!', template: true, pinned: true })
  return s
}

test('combines across searches, previews exact output and counts each copy once', async ({
  page,
  context,
}) => {
  const requests = await mount(context)
  await seedLegacy(page, data())
  await page.keyboard.press('m')
  const dialog = page.getByRole('dialog')
  const find = dialog.getByLabel('Find clips to combine')
  await expect(find).toBeFocused()
  await expect(dialog.locator('.sourceRow')).toHaveCount(3)
  await button(page, 'Pinned only').click()
  await expect(dialog.locator('.sourceRow')).toHaveCount(1)
  await button(page, 'Select First').click()
  await expect(button(page, 'Copy combined')).toBeDisabled()
  await button(page, 'Pinned only').click()
  await find.fill('second')
  await button(page, 'Select Second').click()
  await find.fill('finish')
  await button(page, 'Select Third').click()
  await button(page, 'Remove Third').click()
  await button(page, 'Move Second up').click()
  await expect(dialog.locator('.orderTitle')).toHaveText(['Second', 'First'])
  await dialog.getByLabel('Separator', { exact: true }).selectOption('custom')
  await dialog.getByLabel('Custom separator').fill(' • ')
  await dialog.getByLabel('Copy format').selectOption('single')
  const expected = 'Next line • Hello Bakı'
  await expect(dialog.locator('.content')).toHaveText(expected)
  await button(page, 'Copy combined').click()
  await expect(page.getByRole('status')).toHaveText('Copied 2 clips together')
  await button(page, 'New clip').click()
  await page.getByLabel('Clip text').focus()
  await page.keyboard.press('Control+v')
  await expect(page.getByLabel('Clip text')).toHaveValue(expected)
  await button(page, 'Cancel').click()
  await page.reload()
  for (const [title, n] of [
    ['First', '1 time'],
    ['Second', '1 time'],
    ['Third', '0 times'],
  ]) {
    await button(page, 'Preview ' + title).click()
    await expect(page.locator('.metadata')).toContainText(n)
  }
  await expect(page.locator('article')).toHaveCount(3)
  expect(requests).toEqual([])
})

test('popup can backtrack, edit the preview, and save it without changing either source', async ({
  page,
  context,
}) => {
  await mount(context)
  await seedLegacy(page, data())
  await page.setViewportSize({ width: 418, height: 578 })
  await page.goto(home + '?popup')
  await button(page, 'Combine clips').click()
  await button(page, 'Select Third').click()
  await button(page, 'Select Second').click()
  await button(page, 'Review selection (2)').click()
  await button(page, 'Choose clips').click()
  await expect(button(page, 'Select Third')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Review selection (2)').click()
  await page.getByLabel('Separator', { exact: true }).selectOption('paragraph')
  await button(page, 'Move Third down').click()
  const combined = 'Next\nline\n\nFinish'
  expect(await page.locator('dialog .content').textContent()).toBe(combined)
  expect(await page.getByRole('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await button(page, 'Save as clip').click()
  await expect(page.getByLabel('Clip text')).toHaveValue(combined)
  await button(page, 'Cancel').click()
  await button(page, 'Save as clip').click()
  await page.getByLabel('Title (optional)').fill('My combination')
  await page.getByLabel('Clip text').fill(combined + '!')
  await button(page, 'Save clip').click()
  await expect(page.locator('article')).toHaveCount(4)
  await page.goto(home)
  await page.setViewportSize({ width: 1200, height: 800 })
  for (const [name, value] of [
    ['My combination', combined + '!'],
    ['Third', 'Finish'],
    ['Second', 'Next\nline'],
  ]) {
    await button(page, 'Preview ' + name).click()
    expect(await page.locator('.content').textContent()).toBe(value)
  }
  expect((await inspect(page)).encrypted).toBe(true)
})

test('changes in another window invalidate selected content and prevent stale saves', async ({
  page,
  context,
}) => {
  await mount(context)
  await seedLegacy(page, data())
  const other = await context.newPage()
  await other.goto(home)
  await button(page, 'Combine clips').click()
  for (const name of ['First', 'Second', 'Third']) await button(page, 'Select ' + name).click()
  await button(page, 'Save as clip').click()
  await button(other, 'Preview Second').click()
  await button(other, 'Edit').click()
  await other.getByLabel('Clip text').fill('A revised clip')
  await button(other, 'Save clip').click()
  await expect(other.locator('.content')).toHaveText('A revised clip')
  await button(page, 'Save clip').click()
  await expect(page.getByRole('alert')).toContainText('changed in another window')
  await button(page, 'Cancel').click()
  await expect(page.getByRole('alert')).toContainText('changed or was deleted')
  await expect(button(page, 'Copy combined')).toBeDisabled()
  await expect(page.locator('dialog .content')).not.toContainText('Next')
  await button(page, 'Dismiss').click()
  await expect(button(page, 'Copy combined')).toBeEnabled()
  await button(page, 'Clear').click()
  await expect(page.getByText('0 selected')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('article')).toHaveCount(3)
})

test('large combined text remains copyable but cannot be saved as one oversized clip', async ({
  page,
  context,
}) => {
  await mount(context)
  const s = emptyLibrary()
  for (const name of ['a', 'b']) upsert(s, { title: name, text: name.repeat(30000), template: false })
  await seedLegacy(page, s)
  await button(page, 'Combine clips').click()
  await button(page, 'Select a').click()
  await button(page, 'Select b').click()
  await expect(button(page, 'Save as clip')).toBeDisabled()
  await expect(button(page, 'Copy combined')).toBeEnabled()
  await expect(page.getByText(/shorten the result/)).toBeVisible()
})
