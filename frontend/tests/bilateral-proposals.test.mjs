import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import path from 'node:path'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

let server, Card, schedules
before(async () => {
  server = await createServer({
    configFile: false, plugins: [react()],
    resolve: { alias: { '@': path.resolve('src') } },
    server: { middlewareMode: true, hmr: false }, appType: 'custom',
  })
  schedules = await server.ssrLoadModule('/src/features/scheduling/lib/bilateral-proposal.ts')
  Card = (await server.ssrLoadModule('/src/features/scheduling/components/schedule-proposals-card.tsx')).ScheduleProposalsCard
})
after(async () => { await server?.close() })

const venues = [{ id: 8, name: 'تالار اول' }]
const request = {
  requesting_unit_id: 1, preferred_date: '2099-02-12', preferred_start_time: '11:15:00',
  estimated_duration_minutes: 90, proposed_location: 'تالار اول',
}
const offer = {
  id: 5, status: 'PROPOSED', proposed_by_unit_id: 1, meeting_date: '2099-02-15',
  start_time: '13:00:00', end_time: '14:30:00', location: 'تالار دوم', comment: 'یادداشت ریاست اول',
}
const render = (unit, proposals = [], initial = request) => renderToStaticMarkup(React.createElement(Card, {
  proposals, bilateralRequest: initial, venues, units: [{ id: unit }], canPropose: true,
  canAccept: true, canAcceptFromUnit: id => id !== unit, busy: false,
}))

test('only the requester can send the initial proposal and the original internal venue is retained', () => {
  const draft = schedules.initialProposal(request, venues)
  assert.deepEqual(draft, {
    proposed_by_unit_id: 1, meeting_date: '2099-02-12', start_time: '11:15', end_time: '12:45',
    location: 'تالار اول', venue_type: 'INTERNAL_VENUE', venue_id: 8, comment: '', expected_proposal_id: null,
  })
  assert.match(render(1), /11:15.*12:45.*تالار اول.*ارسال همین پیشنهاد.*اصلاح پیشنهاد/s)
  assert.doesNotMatch(render(2), /ارسال همین پیشنهاد|اصلاح پیشنهاد|پذیرش زمان و محل|<form/)
})

test('incomplete, past and overnight proposals require editing without inventing missing preferences', () => {
  for (const changes of [
    { preferred_date: null }, { preferred_start_time: null }, { estimated_duration_minutes: null },
    { proposed_location: ' ' }, { preferred_date: '2020-02-12' }, { preferred_start_time: '23:30' },
  ]) {
    const html = render(1, [], { ...request, ...changes })
    assert.match(html, /<form/)
    assert.doesNotMatch(html, /ارسال همین پیشنهاد/)
  }
  assert.equal(schedules.proposalEndTime('23:30', 90), '')
  const online = schedules.initialProposal({ ...request, proposed_location: 'https://example.test/room' }, venues)
  assert.equal(online.venue_type, 'ONLINE')
  assert.equal(online.venue_id, null)
})

test('counter proposals start from the active offer and only the opposite unit can accept it', () => {
  const reply = schedules.replyProposal(offer, 2)
  assert.deepEqual(reply, {
    expected_proposal_id: 5, proposed_by_unit_id: 2, meeting_date: '2099-02-15', start_time: '13:00',
    end_time: '14:30', location: 'تالار دوم', venue_type: 'EXTERNAL_LOCATION', venue_id: null, comment: '',
  })
  assert.match(render(2, [offer]), /پذیرش زمان و محل.*پیشنهاد متقابل/s)
  assert.doesNotMatch(render(1, [offer]), /پذیرش زمان و محل/)
  const history = [{ ...offer, status: 'SUPERSEDED' }, { ...reply, id: 6, status: 'COUNTER_PROPOSED' }]
  assert.equal(render(1, history).match(/پذیرش زمان و محل/g)?.length, 1)
  assert.doesNotMatch(render(2, history), /پذیرش زمان و محل/)
  assert.doesNotMatch(render(1, [{ ...offer, status: 'ACCEPTED' }]), /<button/)
})
