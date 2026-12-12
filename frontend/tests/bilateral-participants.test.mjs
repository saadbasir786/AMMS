import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server, Card
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()],
    resolve: { alias: { '@': path.resolve('src') } },
    server: { middlewareMode: true, hmr: false }, appType: 'custom',
  })
  Card = (await server.ssrLoadModule('/src/features/scheduling/components/bilateral-participants-card.tsx')).BilateralParticipantsCard
})
after(async () => { await server?.close() })

const employees = [
  { id: 1, full_name: 'احمد', unit_scope_ids: [10] },
  { id: 2, full_name: 'مریم', unit_scope_ids: [11, 10] },
  { id: 3, full_name: 'فرید', unit_scope_ids: [20] },
  { id: 4, full_name: 'نافعال', unit_scope_ids: [10], status: 'INACTIVE' },
].map(person => ({ status: 'ACTIVE', ...person }))

function render(side, overrides = {}, permissions = { nominate: true, confirm: true }) {
  const request = {
    units: [
      { role: 'REQUESTER', organizational_unit_id: 10, unit: { name: 'تکنالوژی' } },
      { role: 'TARGET', organizational_unit_id: 20, unit: { name: 'مالی' } },
    ],
    participants: employees.map(employee => ({ participant_type: 'PROPOSED', employee })),
    nominations: [],
    ...overrides,
  }
  return renderToStaticMarkup(React.createElement(Card, { request, side, employees, permissions, busy: false }))
}

test('each side initially selects only eligible suggestions, including subordinate units', () => {
  const requester = render('REQUESTER')
  assert.match(requester, /احمد.*مریم/s)
  assert.doesNotMatch(requester, /نافعال|فرید|تأیید فهرست/)
  const target = render('TARGET')
  assert.match(target, /فرید/)
  assert.doesNotMatch(target, /احمد|مریم/)
})

test('saved selections, including an intentionally cleared roster, override proposals for that unit only', () => {
  const actions = [{ action: 'PARTICIPANT_LIST_SAVED', metadata: { unit_id: 10 } }]
  assert.doesNotMatch(render('REQUESTER', { actions }), /احمد|مریم|تأیید فهرست ریاست/)
  assert.match(render('TARGET', { actions }), /فرید/)
  const nominations = [{ participant_stage: 'FINAL', employee_id: 2, employee: employees[1], nominated_by_unit_id: 10 }]
  const saved = render('REQUESTER', { nominations })
  assert.match(saved, /مریم.*تأیید فهرست/s)
  assert.doesNotMatch(saved, /احمد/)
  for (const html of [
    render('REQUESTER', { nominations, requester_participants_confirmed_at: '2026-12-12' }),
    render('REQUESTER', { nominations }, { nominate: false, confirm: false }),
  ]) {
    assert.match(html, /مریم/)
    assert.doesNotMatch(html, /<button|ذخیرهٔ فهرست|تأیید فهرست/)
  }
})
