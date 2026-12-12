import type { EmployeeItem, OrganizationalUnit } from '../types'

export function participatingEmployees(
  employees: EmployeeItem[],
  units: OrganizationalUnit[],
  requesterId: number,
  targetIds: number[],
) {
  if (!requesterId) return []
  const participatingIds = new Set([requesterId, ...targetIds])
  const names = new Map(units.map(unit => [unit.id, unit.name]))
  return employees.flatMap(employee => {
    // Scope IDs run from the employee's direct unit to the root.
    const directorateId = employee.unit_scope_ids?.find(id => participatingIds.has(id))
    if (directorateId === undefined) return []
    return [{ ...employee, directorateName: names.get(directorateId) }]
  })
}
