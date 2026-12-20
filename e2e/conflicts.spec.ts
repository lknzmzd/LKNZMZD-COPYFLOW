import { expect, test } from '@playwright/test'
import { home, mount } from './fixture'

for (const action of ['Edit', 'Delete', 'Clear history']) {
  test(action + ' from an outdated view cannot discard newer work', async ({ context, page }) => {
    await mount(context)
    await page.goto(home)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('New clip').click()
    await page.getByLabel('Clip text').fill('First version')
    await button('Save clip').click()
    await expect(page.locator('.content')).toHaveText('First version')
    if (action === 'Clear history') await button('Settings').click()
    await button(action).click()
    if (action === 'Edit') await page.getByLabel('Clip text').fill('Unsaved draft')
    const second = await context.newPage()
    await second.goto(home)
    await second.getByRole('button', { name: 'Edit', exact: true }).click()
    await second.getByLabel('Clip text').fill('Newer work')
    await second.getByRole('button', { name: 'Save clip' }).click()
    await expect(page.locator('.content')).toHaveText('Newer work')
    const dialog = page.getByRole('dialog')
    const submit = action === 'Clear history' ? 'Confirm' : action === 'Edit' ? 'Save clip' : 'Delete'
    await dialog.getByRole('button', { name: submit, exact: true }).click()
    await expect(page.getByText(/changed in another window/)).toBeVisible()
    if (action === 'Edit') await expect(page.getByLabel('Clip text')).toHaveValue('Unsaved draft')
    await page.reload()
    await expect(page.locator('.content')).toHaveText('Newer work')
  })
}
