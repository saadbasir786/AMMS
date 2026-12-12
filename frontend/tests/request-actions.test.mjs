import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router-dom'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server, RequestActionsCard
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()],
    resolve: { alias: { '@': path.resolve('src') } },
    server: { middlewareMode: true, hmr: false }, appType: 'custom',
  })
  const module = await server.ssrLoadModule('/src/features/meeting-requests/components/request-actions-card.tsx')
  RequestActionsCard = module.RequestActionsCard
})
after(async () => { await server?.close() })

const review = { approve: true, return_for_revision: true, reject: true }
function render(flow_type, status, capabilities) {
  const units = ['ریاست تکنالوژی', 'ریاست مالی', 'ریاست منابع بشری'].map((name, index) => ({
    organizational_unit_id: index + 1, unit: { name },
  }))
  const card = React.createElement(RequestActionsCard, {
    request: { id: 8, requesting_unit_id: 1, flow_type, status, units },
    capabilities, async onAction() {}, onEdit() {}, onReload() {},
  })
  return renderToStaticMarkup(React.createElement(MemoryRouter, null, card))
}

test('all requester decisions show the same ordered controls and require a reason before return or rejection', () => {
  for (const flow of ['INTERNAL_DIRECTORATE', 'INTER_DIRECTORATE', 'MULTI_DIRECTORATE']) {
    const internal = flow === 'INTERNAL_DIRECTORATE'
    const html = render(flow, internal ? 'PENDING_INTERNAL_APPROVAL' : 'PENDING_REQUESTER_APPROVAL',
      internal ? review : { directorate_reviews: [{ ...review, unit_id: 1 }] })
    assert.match(html, /اقدامات قابل انجام.*تأیید درخواست جلسه.*<textarea.*برگشت جهت اصلاح.*رد درخواست/s)
    assert.equal(html.match(/<button\b[^>]* disabled=""/g)?.length, 2)
  }
})

test('delegated internal approval exposes only approval', () => {
  const html = render('INTERNAL_DIRECTORATE', 'PENDING_INTERNAL_APPROVAL', { approve: true, approve_with_delegation: true })
  assert.match(html, /تأیید درخواست جلسه.*تفویض‌شده/s)
  assert.doesNotMatch(html, /<textarea|برگشت جهت اصلاح|رد درخواست/)
})

test('only assigned targets appear, with independent reasons and permitted actions', () => {
  const html = render('MULTI_DIRECTORATE', 'TARGET_ACTION_REQUIRED', { directorate_reviews: [
    { unit_id: 2, return_for_revision: true }, { unit_id: 3, reject: true },
  ] })
  assert.doesNotMatch(html, /ریاست تکنالوژی|تأیید درخواست جلسه/)
  assert.match(html, /ریاست مالی.*برگشت جهت وضاحت.*ریاست منابع بشری.*رد درخواست/s)
  const ids = [...html.matchAll(/<textarea[^>]* id="([^"]+)"/g)].map(match => match[1])
  assert.equal(new Set(ids).size, 2)
})

test('starting a target review does not give the executive director approval controls', () => {
  const html = render('INTER_DIRECTORATE', 'SUBMITTED_TO_TARGET', {
    directorate_reviews: [{ unit_id: 2, start_review: true }],
  })
  assert.match(html, /ریاست مالی.*آغاز بررسی درخواست/s)
  assert.doesNotMatch(html, /<textarea|تأیید درخواست جلسه|رد درخواست/)
})
