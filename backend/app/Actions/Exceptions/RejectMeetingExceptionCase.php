<?php

declare(strict_types=1);

namespace App\Actions\Exceptions;

use App\Actions\Exceptions\Concerns\ExceptionWorkflowSupport;
use App\Models\MeetingExceptionCase;
use App\Models\MeetingExceptionReview;
use App\Models\User;
use App\Support\MeetingExceptionGovernanceResolver;
use Illuminate\Support\Facades\DB;

class RejectMeetingExceptionCase
{
    use ExceptionWorkflowSupport;

    public function __construct(private MeetingExceptionGovernanceResolver $governance) {}

    public function execute(MeetingExceptionCase $case, User $actor, string $reason): MeetingExceptionCase
    {
        $reason = trim($reason);
        abort_unless($reason !== '', 422, 'MEETING_EXCEPTION_REASON_REQUIRED');
        return DB::transaction(function () use ($case, $actor, $reason): MeetingExceptionCase {
            $locked = MeetingExceptionCase::query()->with(['meeting', 'currentVersion.reviews'])->lockForUpdate()->findOrFail($case->id);
            abort_unless($this->governance->mayReject($locked, $actor), 403, 'UNAUTHORIZED_MEETING_EXCEPTION');
            $review = null;
            if ($this->governance->isInternalDirectorate($locked->meeting)) {
                $unitId = (int) $locked->meeting->organizing_unit_id;
                $review = $locked->currentVersion?->reviews?->first(fn (MeetingExceptionReview $row): bool =>
                    $row->reviewer_type === MeetingExceptionReview::UNIT
                    && $row->review_requirement === MeetingExceptionReview::APPROVAL
                    && (int) $row->organizational_unit_id === $unitId
                );
            }

            return $this->rejectLockedCase($locked, $actor, $reason, $review instanceof MeetingExceptionReview ? $review : null);
        });
    }

    public function executeFromReview(MeetingExceptionReview $review, User $actor, string $reason): MeetingExceptionCase
    {
        $reason = trim($reason);
        abort_unless($reason !== '', 422, 'MEETING_EXCEPTION_REASON_REQUIRED');

        return DB::transaction(function () use ($review, $actor, $reason): MeetingExceptionCase {
            $lockedReview = MeetingExceptionReview::query()->lockForUpdate()->findOrFail($review->id);
            $version = $lockedReview->version()->firstOrFail();
            $case = MeetingExceptionCase::query()->with(['meeting', 'currentVersion.reviews'])->lockForUpdate()->findOrFail($version->exception_case_id);
            $version->setRelation('exceptionCase', $case);
            $lockedReview->setRelation('version', $version);

            abort_unless($this->governance->mayRejectReview($lockedReview, $actor), 403, 'UNAUTHORIZED_MEETING_EXCEPTION');

            return $this->rejectLockedCase($case, $actor, $reason, $lockedReview);
        });
    }

    private function rejectLockedCase(MeetingExceptionCase $case, User $actor, string $reason, ?MeetingExceptionReview $review = null): MeetingExceptionCase
    {
        abort_unless(in_array($case->status, [MeetingExceptionCase::UNDER_REVIEW, MeetingExceptionCase::READY_TO_APPLY], true), 409, 'MEETING_EXCEPTION_ALREADY_REJECTED');
        if ($review) {
            $review->forceFill([
                'status' => MeetingExceptionReview::REJECTED,
                'reviewed_by_user_id' => $actor->id,
                'reason' => $reason,
                'reviewed_at' => now(),
            ])->save();
        }
        $case->forceFill(['status' => MeetingExceptionCase::REJECTED, 'active_marker' => null, 'updated_at' => now()])->save();
        $metadata = $this->exceptionMetadata($case);
        if ($review) {
            $metadata = array_merge($metadata, [
                'review_id' => $review->id,
                'case_version_id' => $review->exception_case_version_id,
                'reviewer_type' => $review->reviewer_type,
                'organizational_unit_id' => $review->organizational_unit_id,
            ]);
        }
        $this->audit($case->meeting, $actor, 'MEETING_EXCEPTION_CASE_REJECTED', $reason, $metadata);

        return $case->fresh(['meeting', 'currentVersion']);
    }
}
