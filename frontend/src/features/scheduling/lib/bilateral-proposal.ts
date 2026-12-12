export type InitialSchedule = {
  requesting_unit_id: number
  preferred_date?: string | null
  preferred_start_time?: string | null
  estimated_duration_minutes?: number | null
  proposed_location?: string | null
}

export type ProposalDraft = {
  proposed_by_unit_id: number | string
  meeting_date: string
  start_time: string
  end_time: string
  location: string
  venue_type: string
  venue_id: number | null
  comment: string
  expected_proposal_id?: number | null
}

export type ScheduleProposal = {
  id: number
  proposed_by_unit_id?: number
  proposed_by_unit?: { id: number; name: string }
  meeting_date: string
  start_time: string
  end_time?: string
  location?: string
  venue_type?: string
  venue_id?: number | null
  comment?: string
  status: string
}

type Venue = { id: number; name: string }

export function proposalEndTime(start: string, duration?: number | null) {
  if (!start || !duration || duration <= 0) return ''
  const [hour, minute] = start.split(':').map(Number)
  const total = hour * 60 + minute + Number(duration)
  if (!Number.isInteger(total) || total >= 24 * 60) return ''
  return [Math.floor(total / 60), total % 60].map(part => String(part).padStart(2, '0')).join(':')
}

export function initialProposal(request: InitialSchedule, venues: Venue[]): ProposalDraft {
  const start = request.preferred_start_time?.slice(0, 5) ?? ''
  const location = request.proposed_location?.trim() ?? ''
  const venue = venues.find(item => item.name === location)
  return {
    proposed_by_unit_id: Number(request.requesting_unit_id),
    meeting_date: request.preferred_date?.slice(0, 10) ?? '',
    start_time: start,
    end_time: proposalEndTime(start, request.estimated_duration_minutes),
    location,
    venue_type: venue ? 'INTERNAL_VENUE' : /^https?:\/\//i.test(location) ? 'ONLINE' : 'EXTERNAL_LOCATION',
    venue_id: venue?.id ?? null,
    comment: '',
    expected_proposal_id: null,
  }
}

export function replyProposal(proposal: ScheduleProposal, unitId: number): ProposalDraft {
  return {
    proposed_by_unit_id: unitId,
    meeting_date: proposal.meeting_date.slice(0, 10),
    start_time: proposal.start_time.slice(0, 5),
    end_time: proposal.end_time?.slice(0, 5) ?? '',
    location: proposal.location ?? '',
    venue_type: proposal.venue_type ?? 'EXTERNAL_LOCATION',
    venue_id: proposal.venue_id ?? null,
    comment: '',
    expected_proposal_id: proposal.id,
  }
}

export function proposalProblem(draft: ProposalDraft, venues: Venue[], now = Date.now()) {
  if (!draft.meeting_date || !draft.start_time || !draft.end_time) return 'تاریخ و ساعت آغاز و پایان جلسه را تکمیل کنید.'
  if (draft.end_time <= draft.start_time) return 'ساعت پایان باید پس از ساعت آغاز و در همان روز باشد.'
  const start = Date.parse(`${draft.meeting_date}T${draft.start_time}:00+04:30`)
  if (!Number.isFinite(start) || start <= now) return 'زمان پیشنهادی گذشته است. تاریخ یا ساعت آینده را انتخاب کنید.'
  if (draft.venue_type === 'INTERNAL_VENUE') {
    if (!venues.some(venue => venue.id === draft.venue_id)) return 'یک محل داخلی فعال انتخاب کنید.'
  } else if (!draft.location.trim()) {
    return 'محل جلسه را تکمیل کنید.'
  }
  return ''
}
