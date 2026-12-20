import { test, expect } from '@playwright/test'
import { mount, seedLegacy } from './fixture'
import { samples } from '../src/sample'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

test.use({
  viewport: { width: 1280, height: 800 },
  timezoneId: 'UTC',
  locale: 'en-US',
  deviceScaleFactor: 1,
})
test('listing images show the packaged workspace, pins, formatting and templates', async ({
  context,
  page,
}) => {
  test.setTimeout(45000)
  const requests = await mount(context)
  const stamp = Date.parse('2026-12-20T14:30:00Z')
  await page.clock.setFixedTime(new Date(stamp))
  const state = samples()
  const shift = stamp - state.clips[0].recent - 120000
  for (const clip of state.clips) {
    clip.created += shift
    clip.recent += shift
  }
  state.clips[3].pinned = true
  state.clips[4].pinned = true
  state.clips[6].pinned = false
  state.clips[2].title = 'Project configuration'
  state.clips[2].text = '{"project":"Copyflow","config":{"mode":"local","history":200,"sync":false}}'
  state.clips[5].text = 'Thanks for joining us. I’ll share the revised project schedule by Friday.'
  state.clips[6].title = 'Project design system'
  state.clips[7].title = 'Start the project locally'
  state.clips[12].title = 'Project update'
  state.clips[12].text =
    'Hi {{name}},\n\nThe {{project}} draft is ready for review. Can you send feedback by {{day}}?\n\nThanks!'
  await seedLegacy(page, state)
  await page.evaluate(() => document.fonts.ready)
  const folder = resolve('release/listing/screenshots')
  mkdirSync(folder, { recursive: true })
  async function shot(name: string) {
    await page.mouse.move(1, 1)
    await page.evaluate(
      () => document.activeElement instanceof HTMLElement && document.activeElement.blur()
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(1280)
    await page.screenshot({
      path: resolve(folder, name + '.png'),
      animations: 'disabled',
      caret: 'hide',
    })
  }
  await shot('01-library')
  await page.locator('nav .pinned').click()
  await page.getByRole('button', { name: 'Grid view' }).click()
  await page.getByRole('button', { name: 'Preview Brand primary color' }).click()
  await expect(page.locator('.bigSwatch')).toBeVisible()
  await shot('02-pinned')
  await page.getByRole('button', { name: 'List view' }).click()
  await page.locator('nav .all').click()
  await page.getByLabel('Search clips').fill('project')
  await page.getByRole('button', { name: 'Preview Project configuration' }).click()
  await page.getByLabel('Copy format').selectOption('json')
  await expect(page.locator('.content')).toContainText('"history": 200')
  await shot('03-search-format')
  await page.locator('nav .templates').click()
  await page.getByRole('button', { name: 'Fill template' }).click()
  const f = page.getByRole('dialog')
  await f.getByLabel('name').fill('Sam')
  await f.getByLabel('project').fill('website')
  await f.getByLabel('day').fill('Friday')
  await expect(f.locator('.fillpreview')).toContainText('by Friday?')
  await shot('04-template')
  await page.keyboard.press('Escape')
  Object.assign(state.clips[1], {
    title: 'Review request',
    text: 'Can you send your notes by Thursday afternoon?',
  })
  Object.assign(state.clips[2], { title: 'Signature', text: 'Best,\nAlex from Product Design' })
  await seedLegacy(page, state)
  await page.getByRole('button', { name: 'Combine clips' }).click()
  for (const name of ['Meeting follow-up', 'Review request', 'Signature']) {
    await page.getByRole('button', { name: 'Select ' + name, exact: true }).click()
  }
  await page.getByLabel('Separator', { exact: true }).selectOption('paragraph')
  await expect(page.locator('dialog .content')).toContainText('Alex from Product Design')
  await shot('05-combine')
  expect(requests).toEqual([])
})
