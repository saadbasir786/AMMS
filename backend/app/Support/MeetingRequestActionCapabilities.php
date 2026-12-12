<?php

declare(strict_types=1);

namespace App\Support;

use App\Models\MeetingRequest;
use App\Models\User;
use Illuminate\Support\Facades\Gate;
use Throwable;

/**
 * Frontend-safe projection of request workflow actions.
 * It delegates each decision to the existing policies and permissions.
 */
class MeetingRequestActionCapabilities
{
    /** @return array<string, mixed> */
    public function resolve(MeetingRequest $request, User $actor): array
    {
        $gate = Gate::forUser($actor);
        $isInternal = $request->flow_type === 'INTERNAL_DIRECTORATE';

        $canEdit = match ($request->flow_type) {
            'INTERNAL_DIRECTORATE' => $this->allows(fn (): bool => $gate->allows('update', $request)),
            'INTER_DIRECTORATE' => $this->allows(fn (): bool => $gate->allows('interDirectorateRequesterEdit', $request)),
            'MULTI_DIRECTORATE' => $request->status === 'DRAFT'
                && $this->allows(fn (): bool => $gate->allows('multiDirectorateRequesterEdit', $request)),
            default => false,
        };

        $actions = [
            'edit' => $canEdit,
            'resubmit' => $canEdit && $request->flow_type === 'INTER_DIRECTORATE'
                && in_array($request->status, ['RETURNED_TO_REQUESTER', 'RETURNED_BY_TARGET'], true)
                && $actor->can('meeting-request.resubmit'),
            'submit' => match ($request->flow_type) {
                'INTERNAL_DIRECTORATE' => $this->allows(fn (): bool => $gate->allows('submit', $request)),
                'INTER_DIRECTORATE' => $canEdit && $request->status === 'DRAFT'
                    && $actor->hasScopedRole('EXECUTIVE_MANAGEMENT', (int) $request->requesting_unit_id)
                    && ($actor->can('meeting-request.submit') || $actor->can('meeting-request.resubmit')),
                'MULTI_DIRECTORATE' => $canEdit && $actor->can('meeting-request.submit'),
                default => false,
            },
            'approve' => $isInternal && $this->allows(fn (): bool => $gate->allows('approveInternal', $request)),
            'approve_with_delegation' => $isInternal
                && app(InternalMeetingApprovalDelegation::class)->scopeFor($actor, $request) !== null,
            'return_for_revision' => $isInternal && $this->mayReview($request, $actor, 'meeting-request.return'),
            'reject' => $isInternal && $this->mayReview($request, $actor, 'meeting-request.reject'),
            'start_scheduling' => $isInternal
                && $request->status === 'APPROVED'
                && $this->allows(fn (): bool => $gate->allows('schedule', $request)),
            'open_scheduling' => $isInternal && (
                ($request->status === 'SCHEDULING' && $this->allows(fn (): bool => $gate->allows('schedule', $request)))
                || ($request->status === 'SCHEDULE_CONFIRMED' && $this->allows(fn (): bool => $gate->allows('finalize', $request)))
            ),
            'finalize' => $isInternal && $this->allows(fn (): bool => $gate->allows('finalize', $request)),
        ];
        if ($request->flow_type === 'INTER_DIRECTORATE') {
            $actions['bilateral_scheduling'] = $this->bilateralScheduling($request, $actor);
        }
        return $actions;
    }

    private function bilateralScheduling(MeetingRequest $request, User $actor): array
    {
        $gate = Gate::forUser($actor);
        $coordinate = $gate->allows('interDirectorateCoordinate', $request);
        $scheduling = $request->status === 'SCHEDULING';
        $sides = [];
        foreach ($request->units as $unit) {
            if (!in_array($unit->role, ['REQUESTER', 'TARGET'], true)) continue;
            $owned = $coordinate && $actor->hasScopedRole('EXECUTIVE_MANAGEMENT', (int) $unit->organizational_unit_id);
            $confirmed = $unit->role === 'REQUESTER' ? $request->requester_participants_confirmed_at : $request->target_participants_confirmed_at;
            $editable = $owned && !$confirmed && ($scheduling || $request->status === 'BILATERAL_APPROVED');
            $sides[$unit->role] = [
                'nominate' => $editable && $actor->can('meeting-participant.nominate'),
                'confirm' => $editable && $actor->can('meeting-participant.confirm')
                    && $request->nominations()->where('participant_stage', 'FINAL')->where('nominated_by_unit_id', $unit->organizational_unit_id)->exists(),
                'propose' => $owned && $scheduling,
                'accept' => $owned && $scheduling && $actor->can('meeting-schedule.accept'),
            ];
        }
        return [
            'sides' => $sides,
            'finalize' => $request->status === 'SCHEDULE_CONFIRMED'
                && $request->requester_approved_by && $request->target_approved_by
                && $request->lead_coordinator_unit_id && $request->lead_coordinator_user_id
                && $request->requester_participants_confirmed_at && $request->target_participants_confirmed_at
                && $actor->can('meeting.create') && $gate->allows('interDirectorateLeadCoordinate', $request),
            'start' => $request->status === 'BILATERAL_APPROVED' && $actor->can('meeting-schedule.propose')
                && $gate->allows('interDirectorateLeadCoordinate', $request),
            'confirm_schedule' => $scheduling && $request->requester_participants_confirmed_at && $request->target_participants_confirmed_at
                && $actor->can('meeting-schedule.accept') && $gate->allows('interDirectorateLeadCoordinate', $request)
                && $request->scheduleProposals()->where('status', 'ACCEPTED')->exists(),
        ];
    }

    private function mayReview(MeetingRequest $request, User $actor, string $permission): bool
    {
        return $actor->can($permission)
            && $this->allows(fn (): bool => Gate::forUser($actor)->allows('review', $request));
    }

    /** Fail closed when a malformed legacy request cannot be evaluated. */
    private function allows(callable $callback): bool
    {
        try {
            return (bool) $callback();
        } catch (Throwable) {
            return false;
        }
    }
}
