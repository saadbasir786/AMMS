import { api, apiData } from '@/lib/api-client'

export type BilateralSide = 'REQUESTER' | 'TARGET'
export type BilateralSchedulingCapabilities = {
  finalize: boolean
  start: boolean
  sides: Partial<Record<BilateralSide, { nominate: boolean; confirm: boolean; propose: boolean; accept: boolean }>>
  confirm_schedule: boolean
}

export type ReviewCapabilities = {
  approve: boolean
  return_for_revision: boolean
  reject: boolean
}

export type MeetingRequestActionCapabilities = ReviewCapabilities & {
  directorate_reviews?: (ReviewCapabilities & { unit_id: number; start_review: boolean })[]
  bilateral_scheduling?: BilateralSchedulingCapabilities
  edit: boolean
  resubmit: boolean
  submit: boolean
  approve_with_delegation: boolean
  start_scheduling: boolean
  open_scheduling: boolean
  finalize: boolean
}

export async function fetchMeetingRequestActionCapabilities(
  requestId: string | number,
): Promise<MeetingRequestActionCapabilities> {
  const response = await api.get(`/meeting-requests/${requestId}/action-capabilities`)
  return apiData(response)
}
