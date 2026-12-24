import { expect, test, type Page } from '@playwright/test'
import { createEmulatorUser, installFakeApi } from './fake-api.ts'

/**
 * The project chat: open the Chat tab, read a teammate's message, send one,
 * edit it, delete it. Fails on any console error.
 */

function failOnConsoleErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

test('project chat: read, send, edit and delete a message', async ({ page, request }) => {
  const errors = failOnConsoleErrors(page)
  const user = await createEmulatorUser(request, 'demo-flowvantage')
  const api = await installFakeApi(page, user)

  api.projects.push({
    id: 'p-chat',
    name: 'Warehouse move',
    description: null,
    status: 'active',
    color: '#ec721d',
    workspace_id: 'ws-personal',
    owner_id: user.uid,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    members: [{ user_id: user.uid, role: 'owner' }],
    tags: [],
    objectives: [],
  })
  api.messages.push({
    id: 'm-teammate',
    project_id: 'p-chat',
    author_id: 'teammate',
    author_name: 'Ama Mensah',
    author_avatar_url: null,
    author_email: 'ama@example.com',
    body: 'Trucks arrive at 8 on Friday',
    created_at: new Date().toISOString(),
    edited_at: null,
    deleted_at: null,
  })

  await page.goto('/login')
  await page.getByPlaceholder('Example@email.com').fill(user.email)
  await page.locator('input[type="password"]').fill(user.password)
  await page.locator('button[type="submit"]').click()
  await expect(page).toHaveURL(/\/dashboard$/)

  await page.goto('/dashboard/projects/p-chat')
  await page.getByRole('tab', { name: /Chat/ }).click()

  // A teammate's message shows, and opening the thread marks it read.
  await expect(page.getByText('Trucks arrive at 8 on Friday')).toBeVisible()
  await expect(page.getByText('Ama Mensah')).toBeVisible()
  await expect.poll(() => api.readMarks).toContain('p-chat')

  // Enter sends.
  const composer = page.getByPlaceholder('Message the project team…')
  await composer.fill('I will bring the pallet jack')
  await composer.press('Enter')
  await expect.poll(() => api.messages.map((m) => m.body)).toContain('I will bring the pallet jack')
  await expect(page.getByText('I will bring the pallet jack')).toBeVisible()
  await expect(composer).toHaveValue('')

  // Only your own message offers Edit.
  await expect(page.getByRole('button', { name: 'Edit' })).toHaveCount(1)
  await page.getByRole('button', { name: 'Edit' }).click()
  await page.locator('li').filter({ hasText: 'E2E User' }).getByRole('textbox').fill('I will bring two pallet jacks')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByText('I will bring two pallet jacks')).toBeVisible()
  await expect(page.getByText('edited')).toBeVisible()

  // As the project owner you may delete a teammate's message too (moderation),
  // but never edit it: two Delete buttons, one Edit.
  await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(2)

  // Deleting your own leaves a tombstone in place.
  await page.locator('li').filter({ hasText: 'I will bring two pallet jacks' }).getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText('Message deleted')).toBeVisible()
  await expect(page.getByText('I will bring two pallet jacks')).toHaveCount(0)
  await expect(page.getByText('Trucks arrive at 8 on Friday')).toBeVisible()

  await page.screenshot({ path: 'test-results/project-chat.png', fullPage: true })
  expect(errors).toEqual([])
})
