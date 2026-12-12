import { api, apiData } from '@/lib/api-client'

export type BilateralSide = 'REQUESTER' | 'TARGET'
export type BilateralSchedulingCapabilities = {
  finalize: boolean
  start: boolean
  sides: Partial<Record<BilateralSide, { nominate: boolean; confirm: boolean; propose: boolean; accept: boolean }>>
  confirm_schedule: boolean
}

export type MeetingRequestActionCapabilities = {
  bilateral_scheduling?: BilateralSchedulingCapabilities
  edit: boolean
  resubmit: boolean
  submit: boolean
  approve: boolean
  approve_with_delegation: boolean
  return_for_revision: boolean
  reject: boolean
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
