<?php

namespace App\Actions\MeetingRequests;

use App\Actions\MeetingRequests\Concerns\InterDirectorateWorkflowSupport;
use App\Models\Employee;
use App\Models\MeetingRequest;
use App\Models\MeetingRequestParticipantNomination;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class NominateMeetingParticipant
{
    use InterDirectorateWorkflowSupport;

    public function __invoke(User $actor, MeetingRequest $request, array $data): MeetingRequest
    {
        return DB::transaction(function () use ($actor, $request, $data): MeetingRequest {
            $this->assertActiveActor($actor);
            abort_unless($actor->can('meeting-participant.nominate'), 403, 'FORBIDDEN');
            $locked = $this->lockInterDirectorateRequest($request);
            abort_unless(in_array($locked->status, ['BILATERAL_APPROVED', 'SCHEDULING'], true), 422, 'BILATERAL_APPROVAL_REQUIRED');
            $requester = $this->unitFor($locked, 'REQUESTER');
            $target = $this->unitFor($locked, 'TARGET');
            $side = match ((int) $data['nominated_by_unit_id']) {
                $requester->id => $requester,
                $target->id => $target,
                default => abort(403, 'FORBIDDEN'),
            };
            abort_unless($this->canCoordinateUnit($actor, $side->id), 403, 'FORBIDDEN');

            if ($side->id === $requester->id) {
                abort_if($locked->requester_participants_confirmed_at, 422, 'PARTICIPANTS_ALREADY_CONFIRMED');
            } else {
                abort_if($locked->target_participants_confirmed_at, 422, 'PARTICIPANTS_ALREADY_CONFIRMED');
            }

            $replace = array_key_exists('employee_ids', $data);
            $current = $this->currentParticipantIds($locked, $side->id, $data['expected_employee_ids'] ?? null);
            $ids = $replace ? array_map('intval', $data['employee_ids']) : [(int) $data['employee_id']];
            $employees = Employee::whereKey($ids)->orderBy('id')->lockForUpdate()->get();
            abort_unless($employees->count() === count($ids), 422, 'INVALID_PARTICIPANT');
            $other = $locked->nominations->where('participant_stage', 'FINAL')
                ->where('nominated_by_unit_id', '!=', $side->id)->pluck('employee_id');
            foreach ($employees as $employee) {
                abort_unless($employee->status === 'ACTIVE', 422, 'INVALID_PARTICIPANT');
                abort_unless($side->isWithinScope($employee->organizational_unit_id), 422, 'PARTICIPANT_OUTSIDE_ALLOWED_UNITS');
                abort_if($other->contains($employee->id), 422, 'PARTICIPANT_ALREADY_NOMINATED');
            }

            if ($replace) {
                $removed = array_values(array_diff($current, $ids));
                $added = array_values(array_diff($ids, $current));
                $locked->nominations()->where('participant_stage', 'FINAL')->where('nominated_by_unit_id', $side->id)
                    ->whereIn('employee_id', $removed)->delete();
                $now = now();
                $rows = $employees->whereIn('id', $added)->map(fn (Employee $employee) => [
                    'meeting_request_id' => $locked->id, 'employee_id' => $employee->id,
                    'organizational_unit_id' => $employee->organizational_unit_id,
                    'nominated_by_unit_id' => $side->id, 'nominated_by_user_id' => $actor->id,
                    'participant_stage' => 'FINAL', 'nomination_status' => 'NOMINATED',
                    'created_at' => $now, 'updated_at' => $now,
                ]);
                foreach ($rows->chunk(100) as $chunk) {
                    MeetingRequestParticipantNomination::insert($chunk->values()->all());
                }
                $this->record($locked, $actor, 'PARTICIPANT_LIST_SAVED', $locked->status, $locked->status, null, [
                    'unit_id' => $side->id, 'added_employee_ids' => $added, 'removed_employee_ids' => $removed,
                ]);
            } else {
                // Preserve the single-employee POST contract and its audit entries.
                $employee = $employees->first();
                $nomination = MeetingRequestParticipantNomination::updateOrCreate(
                    ['meeting_request_id' => $locked->id, 'employee_id' => $employee->id, 'participant_stage' => 'FINAL'],
                    ['organizational_unit_id' => $employee->organizational_unit_id, 'nominated_by_unit_id' => $side->id, 'nominated_by_user_id' => $actor->id, 'nomination_status' => 'NOMINATED'],
                );
                $this->record($locked, $actor, $nomination->wasRecentlyCreated ? 'PARTICIPANT_NOMINATED' : 'PARTICIPANT_REPLACED', $locked->status, $locked->status, null, ['nomination_id' => $nomination->id, 'unit_id' => $side->id, 'employee_id' => $employee->id]);
            }

            return $this->responseRequest($locked);
        }, 3);
    }
}
