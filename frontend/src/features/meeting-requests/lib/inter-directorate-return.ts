const returnPaths = {
  RETURNED_TO_REQUESTER: {
    source: 'رئیس ریاست درخواست‌کننده',
    destination: 'رئیس ریاست درخواست‌کننده',
    action: 'REQUESTER_RETURNED',
    endpoint: 'resubmit-requester',
  },
  RETURNED_BY_TARGET: {
    source: 'ریاست مقصد',
    destination: 'ریاست مقصد',
    action: 'TARGET_RETURNED',
    endpoint: 'resubmit-to-target',
  },
} as const

type ReturnAction = { id: number; action: string; comment?: string | null }

export function interDirectorateReturn(request?: {
  flow_type: string
  status: string
  actions?: ReturnAction[]
} | null) {
  if (request?.flow_type !== 'INTER_DIRECTORATE') return null
  const status = request.status
  if (status !== 'RETURNED_TO_REQUESTER' && status !== 'RETURNED_BY_TARGET') return null
  const path = returnPaths[status]
  const latest = request.actions?.reduce<ReturnAction | undefined>((last, action) =>
    action.action === path.action && (!last || action.id > last.id) ? action : last, undefined)
  return { ...path, reason: latest?.comment }
}
