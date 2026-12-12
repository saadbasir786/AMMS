<?php

namespace Tests\Feature;

use App\Models\Employee;
use App\Models\Meeting;
use App\Models\MeetingRequest;
use App\Models\OrganizationalUnit;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class InterDirectorateMeetingRequestTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed();
    }

    public function test_requesting_executive_can_edit_bilateral_draft_before_submission(): void
    {
        $requester = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $target = User::where('email', 'finance.exec@example.test')->firstOrFail();
        $outsider = User::where('email', 'hr.exec@example.test')->firstOrFail();
        $requesterUnit = OrganizationalUnit::where('code', 'TECH')->firstOrFail();
        $targetUnit = OrganizationalUnit::where('code', 'FIN')->firstOrFail();
        $participant = Employee::where('employee_number', 'EMP-FIN-002')->firstOrFail();

        $this->getJson('/api/meeting-requests/1/action-capabilities')->assertUnauthorized();

        $created = $this->actingAs($requester, 'sanctum')
            ->postJson('/api/meeting-requests/inter-directorate', [
                'requesting_unit_id' => $requesterUnit->id,
                'target_unit_id' => $targetUnit->id,
                'subject' => 'درخواست اولیه بین دو ریاست',
                'purpose' => 'COORDINATION',
                'priority' => 'NORMAL',
            ])
            ->assertCreated();

        $requestId = $created->json('data.id');
        $uri = "/api/meeting-requests/{$requestId}";
        $changes = ['subject' => 'عنوان اصلاح‌شده', 'participant_ids' => [$participant->id]];

        $this->getJson("{$uri}/action-capabilities")->assertOk()
            ->assertJsonPath('data.edit', true)->assertJsonPath('data.submit', true);
        $this->actingAs($target, 'sanctum')->getJson("{$uri}/action-capabilities")
            ->assertOk()->assertJsonPath('data.edit', false)->assertJsonPath('data.submit', false);
        $this->putJson($uri, $changes)->assertForbidden();
        $this->actingAs($outsider, 'sanctum')->getJson("{$uri}/action-capabilities")->assertForbidden();
        $this->putJson($uri, $changes)->assertForbidden();

        $this->actingAs($requester, 'sanctum')->putJson($uri, $changes)
            ->assertOk()
            ->assertJsonPath('data.status', 'DRAFT')
            ->assertJsonPath('data.subject', $changes['subject'])
            ->assertJsonPath('data.participants.0.employee.id', $participant->id);
        $this->assertDatabaseHas('meeting_request_actions', [
            'meeting_request_id' => $requestId,
            'actor_id' => $requester->id,
            'action' => 'UPDATED',
            'from_status' => 'DRAFT',
            'to_status' => 'DRAFT',
        ]);

        $this->postJson("{$uri}/submit-inter-directorate")
            ->assertOk()->assertJsonPath('data.status', 'PENDING_REQUESTER_APPROVAL');
        $this->getJson("{$uri}/action-capabilities")->assertOk()
            ->assertJsonPath('data.edit', false)->assertJsonPath('data.submit', false);
        $this->putJson($uri, ['subject' => 'تغییر پس از ارسال'])->assertForbidden();
    }

    public function test_two_directorate_request_completes_bilateral_workflow(): void
    {
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $techDirector = User::where('email', 'tech.director@example.test')->firstOrFail();
        $financeExec = User::where('email', 'finance.exec@example.test')->firstOrFail();
        $financeDirector = User::where('email', 'finance.director@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();
        $finance = OrganizationalUnit::where('code', 'FIN')->firstOrFail();
        $techEmployee = \App\Models\Employee::where('employee_number', 'EMP-TECH-003')->firstOrFail();
        $financeEmployee = \App\Models\Employee::where('employee_number', 'EMP-FIN-002')->firstOrFail();

        $created = $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', [
            'requesting_unit_id' => $tech->id,
            'target_unit_id' => $finance->id,
            'subject' => 'جلسه هماهنگی بودجه سیستم‌های معلوماتی',
            'purpose' => 'COORDINATION',
            'description' => 'بررسی هماهنگی بودجه.',
            'priority' => 'NORMAL',
            'participant_ids' => [$techEmployee->id, $financeEmployee->id],
        ]);
        $created->assertCreated()->assertJsonPath('data.flow_type', 'INTER_DIRECTORATE')->assertJsonPath('data.status', 'DRAFT');
        $request = MeetingRequest::latest('id')->firstOrFail();

        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/submit-inter-directorate")->assertOk()->assertJsonPath('data.status', 'PENDING_REQUESTER_APPROVAL');
        $caps = "/api/meeting-requests/{$request->id}/action-capabilities";
        $this->actingAs($techDirector, 'sanctum')->getJson($caps)->assertOk()
            ->assertJsonPath('data.directorate_reviews.0.unit_id', $tech->id)
            ->assertJsonPath('data.directorate_reviews.0.approve', true)
            ->assertJsonPath('data.directorate_reviews.0.return_for_revision', true)
            ->assertJsonPath('data.directorate_reviews.0.reject', true);
        $this->actingAs($financeDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/requester-approve")->assertStatus(403);
        $this->actingAs($techDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/requester-approve")->assertOk()->assertJsonPath('data.status', 'SUBMITTED_TO_TARGET');

        $this->actingAs($financeExec, 'sanctum')->getJson('/api/incoming-meeting-requests')->assertOk()->assertJsonPath('data.0.id', $request->id);
        $this->getJson($caps)->assertOk()->assertJsonPath('data.directorate_reviews.0.start_review', true);
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-review")->assertOk()->assertJsonPath('data.status', 'UNDER_TARGET_REVIEW');
        $this->getJson($caps)->assertOk()->assertJsonPath('data.directorate_reviews', []);
        $this->actingAs($financeDirector, 'sanctum')->getJson($caps)->assertOk()
            ->assertJsonPath('data.directorate_reviews.0.unit_id', $finance->id)
            ->assertJsonPath('data.directorate_reviews.0.approve', true);
        $this->actingAs($techDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-approve")->assertStatus(403);
        $this->actingAs($financeDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-approve")->assertOk()->assertJsonPath('data.status', 'BILATERAL_APPROVED');
        $uri = "/api/meeting-requests/{$request->id}";
        $caps = "{$uri}/action-capabilities";
        $this->getJson($caps)->assertOk()->assertJsonPath('data.bilateral_scheduling.sides.TARGET.nominate', false);
        $this->actingAs($techExec, 'sanctum')->getJson($caps)->assertOk()
            ->assertJsonPath('data.bilateral_scheduling.sides.REQUESTER.nominate', true)
            ->assertJsonPath('data.bilateral_scheduling.sides.REQUESTER.confirm', false)
            ->assertJsonPath('data.bilateral_scheduling.sides.TARGET.nominate', false);
        $this->postJson("{$uri}/requester-participants/confirm")->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANTS_REQUIRED');

        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/start-inter-directorate-scheduling")->assertOk()->assertJsonPath('data.status', 'SCHEDULING');
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/schedule-proposals", [
            'proposed_by_unit_id' => $tech->id, 'meeting_date' => now()->addDays(3)->format('Y-m-d'), 'start_time' => '09:00', 'end_time' => '10:00', 'location' => 'اتاق جلسات تکنالوژی',
        ])->assertOk();
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/schedule-proposals", [
            'proposed_by_unit_id' => $finance->id, 'meeting_date' => now()->addDays(4)->format('Y-m-d'), 'start_time' => '10:00', 'end_time' => '11:00', 'location' => 'اتاق کنفرانس مرکزی',
        ])->assertOk();
        $this->assertDatabaseCount('meeting_schedule_proposals', 2);
        $counter = \App\Models\MeetingScheduleProposal::where('meeting_request_id', $request->id)->where('proposed_by_unit_id', $finance->id)->firstOrFail();
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/schedule-proposals/{$counter->id}/accept")->assertOk();

        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/participant-nominations", ['nominated_by_unit_id' => $tech->id, 'employee_id' => $techEmployee->id])->assertOk();
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/participant-nominations", ['nominated_by_unit_id' => $finance->id, 'employee_id' => $financeEmployee->id])->assertOk();
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/requester-participants/confirm")->assertOk();
        $this->getJson($caps)->assertOk()
            ->assertJsonPath('data.bilateral_scheduling.sides.REQUESTER.nominate', false)
            ->assertJsonPath('data.bilateral_scheduling.confirm_schedule', false);
        $this->postJson("{$uri}/confirm-inter-directorate-schedule")->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANTS_NOT_CONFIRMED');
        $this->postJson("{$uri}/target-participants/confirm")->assertForbidden();
        $this->postJson("{$uri}/participant-nominations", ['nominated_by_unit_id' => $tech->id, 'employee_id' => $techEmployee->id])
            ->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANTS_ALREADY_CONFIRMED');
        $this->actingAs($financeExec, 'sanctum')->getJson($caps)->assertOk()
            ->assertJsonPath('data.bilateral_scheduling.sides.TARGET.confirm', true)
            ->assertJsonPath('data.bilateral_scheduling.sides.REQUESTER.confirm', false);
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-participants/confirm")->assertOk();
        $this->getJson($caps)->assertOk()->assertJsonPath('data.bilateral_scheduling.confirm_schedule', false);
        $this->actingAs($techExec, 'sanctum')->getJson($caps)->assertOk()->assertJsonPath('data.bilateral_scheduling.confirm_schedule', true);
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/confirm-inter-directorate-schedule")->assertOk()->assertJsonPath('data.status', 'SCHEDULE_CONFIRMED');

        $final = $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/finalize-inter-directorate", [
            'chairperson_employee_id' => $techEmployee->id,
            'agenda' => 'بررسی بودجه و هماهنگی اجراآت.',
        ]);
        $final->assertOk()->assertJsonPath('data.status', 'SCHEDULED');
        $this->assertSame('CONVERTED_TO_MEETING', $request->fresh()->status);
        $this->assertSame(1, Meeting::where('meeting_request_id', $request->id)->count());
        $meeting = Meeting::where('meeting_request_id', $request->id)->firstOrFail();
        $this->assertDatabaseHas('meeting_units', ['meeting_id' => $meeting->id, 'organizational_unit_id' => $tech->id, 'role' => 'REQUESTING']);
        $this->assertDatabaseHas('meeting_units', ['meeting_id' => $meeting->id, 'organizational_unit_id' => $finance->id, 'role' => 'PARTICIPATING']);
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meetings/{$meeting->id}/reschedule-cases", [
            'reason' => 'نیاز به بررسی دوبارهٔ زمان جلسه.',
        ])->assertCreated();
        $this->assertDatabaseHas('meeting_request_actions', ['meeting_request_id' => $request->id, 'action' => 'REQUESTER_APPROVED']);
        $this->assertDatabaseHas('meeting_request_actions', ['meeting_request_id' => $request->id, 'action' => 'TARGET_APPROVED']);
        $this->assertDatabaseHas('meeting_request_actions', ['meeting_request_id' => $request->id, 'action' => 'BILATERAL_APPROVED']);
    }

    public function test_target_return_requires_resubmit_and_cannot_be_approved_before_resubmission(): void
    {
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $techDirector = User::where('email', 'tech.director@example.test')->firstOrFail();
        $financeExec = User::where('email', 'finance.exec@example.test')->firstOrFail();
        $financeDirector = User::where('email', 'finance.director@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();
        $finance = OrganizationalUnit::where('code', 'FIN')->firstOrFail();
        $employee = \App\Models\Employee::where('employee_number', 'EMP-TECH-003')->firstOrFail();
        $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', ['requesting_unit_id' => $tech->id, 'target_unit_id' => $finance->id, 'subject' => 'بازگشت مقصد', 'purpose' => 'COORDINATION', 'priority' => 'NORMAL', 'participant_ids' => [$employee->id]])->assertCreated();
        $request = MeetingRequest::latest('id')->firstOrFail();
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/submit-inter-directorate")->assertOk();
        $this->actingAs($techDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/requester-approve")->assertOk();
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-review")->assertOk();
        $this->actingAs($financeDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-return", ['reason' => 'لطفاً سند هزینه اضافه شود.'])->assertOk()->assertJsonPath('data.status', 'RETURNED_BY_TARGET');
        $this->actingAs($financeDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-approve")->assertStatus(422)->assertJsonPath('code', 'REQUEST_NOT_AVAILABLE_TO_TARGET');
        $uri = "/api/meeting-requests/{$request->id}";
        $this->actingAs($financeExec, 'sanctum')->getJson("{$uri}/action-capabilities")
            ->assertOk()->assertJsonPath('data.edit', false)->assertJsonPath('data.resubmit', false);
        $this->postJson("{$uri}/resubmit-to-target")->assertForbidden();
        $this->actingAs($techExec, 'sanctum')->getJson("{$uri}/action-capabilities")
            ->assertOk()->assertJsonPath('data.edit', true)->assertJsonPath('data.resubmit', true)
            ->assertJsonPath('data.submit', false);
        $this->putJson($uri, ['description' => 'شرح هزینه تکمیل شد.'])
            ->assertOk()->assertJsonPath('data.status', 'RETURNED_BY_TARGET');
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/resubmit-to-target")->assertOk()->assertJsonPath('data.status', 'UNDER_TARGET_REVIEW');
        $this->assertDatabaseHas('meeting_request_actions', ['meeting_request_id' => $request->id, 'action' => 'TARGET_RESUBMITTED']);
        $this->getJson("{$uri}/action-capabilities")->assertOk()->assertJsonPath('data.resubmit', false);
    }

    public function test_bilateral_rosters_can_be_revised_and_confirmed_independently(): void
    {
        $this->putJson('/api/meeting-requests/1/participant-nominations', [])->assertUnauthorized();
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $financeExec = User::where('email', 'finance.exec@example.test')->firstOrFail();
        $techDirector = User::where('email', 'tech.director@example.test')->firstOrFail();
        $financeDirector = User::where('email', 'finance.director@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();
        $finance = OrganizationalUnit::where('code', 'FIN')->firstOrFail();
        $employees = Employee::pluck('id', 'employee_number');
        $a = $employees['EMP-TECH-001'];
        $b = $employees['EMP-TECH-002'];
        $c = $employees['EMP-TECH-003'];
        $x = $employees['EMP-FIN-001'];
        $y = $employees['EMP-FIN-002'];
        $id = $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', [
            'requesting_unit_id' => $tech->id, 'target_unit_id' => $finance->id,
            'subject' => 'فهرست هر ریاست', 'purpose' => 'COORDINATION', 'priority' => 'NORMAL',
            'participant_ids' => [$a, $x],
        ])->assertCreated()->json('data.id');
        $uri = "/api/meeting-requests/{$id}";
        $save = fn ($actor, $unit, $ids, $expected = []) => $this->actingAs($actor, 'sanctum')
            ->putJson("{$uri}/participant-nominations", [
                'nominated_by_unit_id' => $unit->id, 'employee_ids' => $ids, 'expected_employee_ids' => $expected,
            ]);
        $roster = fn ($unit) => MeetingRequest::findOrFail($id)->nominations()
            ->where('participant_stage', 'FINAL')->where('nominated_by_unit_id', $unit->id)->pluck('employee_id')->all();
        $save($techExec, $tech, [$a])->assertUnprocessable()->assertJsonPath('code', 'BILATERAL_APPROVAL_REQUIRED');
        $this->postJson("{$uri}/submit-inter-directorate")->assertOk();
        $this->actingAs($techDirector, 'sanctum')->postJson("{$uri}/requester-approve")->assertOk();
        $this->actingAs($financeExec, 'sanctum')->postJson("{$uri}/target-review")->assertOk();
        $this->actingAs($financeDirector, 'sanctum')->postJson("{$uri}/target-approve")->assertOk();

        $save($financeDirector, $finance, [$x])->assertForbidden();
        $save($techExec, $finance, [$x])->assertForbidden();
        $save($techExec, $tech, [$a, $a])->assertUnprocessable();
        $save($techExec, $tech, [$a, $b])->assertOk()->assertJsonPath('data.status', 'BILATERAL_APPROVED');
        $save($financeExec, $finance, [$x, $y])->assertOk();
        $save($financeExec, $finance, [$y], [$x, $y])->assertOk();
        Employee::whereKey($c)->update(['status' => 'INACTIVE']);
        $save($techExec, $tech, [$b, $c], [$a, $b])->assertUnprocessable()->assertJsonPath('code', 'INVALID_PARTICIPANT');
        Employee::whereKey($c)->update(['status' => 'ACTIVE']);
        $save($techExec, $tech, [$c, $x], [$a, $b])->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANT_OUTSIDE_ALLOWED_UNITS');
        $save($techExec, $tech, [$c, 9999999], [$a, $b])->assertUnprocessable();
        $this->assertEqualsCanonicalizing([$a, $b], $roster($tech));
        $this->assertSame([$y], $roster($finance));

        $this->postJson("{$uri}/start-inter-directorate-scheduling")->assertOk();
        $save($techExec, $tech, [$b, $c], [$b, $a])->assertOk();
        $save($techExec, $tech, [$a], [$a, $b])->assertConflict()->assertJsonPath('code', 'PARTICIPANT_LIST_CHANGED');
        $this->postJson("{$uri}/requester-participants/confirm", ['expected_employee_ids' => [$a, $b]])->assertConflict();
        $this->postJson("{$uri}/requester-participants/confirm", ['expected_employee_ids' => [$b, $c]])->assertOk();
        $save($techExec, $tech, [], [$b, $c])->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANTS_ALREADY_CONFIRMED');
        $save($financeExec, $finance, [], [$y])->assertOk();
        $this->postJson("{$uri}/target-participants/confirm", ['expected_employee_ids' => []])->assertUnprocessable();
        $save($financeExec, $finance, [$x, $y])->assertOk();
        $this->postJson("{$uri}/target-participants/confirm", ['expected_employee_ids' => [$y]])->assertConflict();
        $this->postJson("{$uri}/target-participants/confirm", ['expected_employee_ids' => [$x, $y]])->assertOk();
        $save($financeExec, $finance, [$x], [$x, $y])->assertUnprocessable();
        $this->assertEqualsCanonicalizing([$b, $c], $roster($tech));
        $this->assertEqualsCanonicalizing([$x, $y], $roster($finance));
        $request = MeetingRequest::findOrFail($id);
        $this->assertSame(4, $request->nominations()->where('nomination_status', 'CONFIRMED')->count());
        $this->assertEqualsCanonicalizing([$a, $x], $request->nominations()->where('participant_stage', 'PROPOSED')->pluck('employee_id')->all());
        $this->assertSame(6, $request->actions()->where('action', 'PARTICIPANT_LIST_SAVED')->count());
    }

    public function test_opposite_side_cannot_nominate_requester_participant_and_third_directorate_is_rejected(): void
    {
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $financeExec = User::where('email', 'finance.exec@example.test')->firstOrFail();
        $techDirector = User::where('email', 'tech.director@example.test')->firstOrFail();
        $financeDirector = User::where('email', 'finance.director@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();
        $finance = OrganizationalUnit::where('code', 'FIN')->firstOrFail();
        $techEmployee = \App\Models\Employee::where('employee_number', 'EMP-TECH-003')->firstOrFail();
        $financeEmployee = \App\Models\Employee::where('employee_number', 'EMP-FIN-002')->firstOrFail();
        $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', ['requesting_unit_id' => $tech->id, 'target_unit_id' => $finance->id, 'subject' => 'مالکیت طرفین', 'purpose' => 'COORDINATION', 'priority' => 'NORMAL', 'participant_ids' => [$techEmployee->id, $financeEmployee->id]])->assertCreated();
        $request = MeetingRequest::latest('id')->firstOrFail();
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/submit-inter-directorate")->assertOk();
        $this->actingAs($techDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/requester-approve")->assertOk();
        $this->actingAs($financeExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-review")->assertOk();
        $this->actingAs($financeDirector, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/target-approve")->assertOk();
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/start-inter-directorate-scheduling")->assertOk();
        $this->actingAs($techExec, 'sanctum')->postJson("/api/meeting-requests/{$request->id}/participant-nominations", ['nominated_by_unit_id' => $finance->id, 'employee_id' => $financeEmployee->id])->assertStatus(403);

        $hr = \App\Models\OrganizationalUnit::create(['organization_id' => $tech->organization_id, 'parent_id' => null, 'name' => 'ریاست امور حقوقی و تقنین', 'code' => 'HR-NEG', 'unit_type' => 'DIRECTORATE', 'status' => 'ACTIVE']);
        $hrEmployee = \App\Models\Employee::create(['employee_number' => 'EMP-HR-NEG-001', 'first_name' => 'حسن', 'last_name' => 'احمدی', 'father_name' => 'کریم', 'organizational_unit_id' => $hr->id, 'status' => 'ACTIVE']);
        $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', ['requesting_unit_id' => $tech->id, 'target_unit_id' => $finance->id, 'subject' => 'ریاست سوم', 'purpose' => 'COORDINATION', 'priority' => 'NORMAL', 'participant_ids' => [$hrEmployee->id]])->assertStatus(422)->assertJsonPath('code', 'THIRD_DIRECTORATE_REQUIRES_MULTI_DIRECTORATE_REQUEST');

        // Even if the units later share a hierarchy, a confirmed nomination still belongs to its original side.
        $uri = "/api/meeting-requests/{$request->id}";
        $this->actingAs($financeExec, 'sanctum')->postJson("{$uri}/participant-nominations", [
            'nominated_by_unit_id' => $finance->id, 'employee_id' => $financeEmployee->id,
        ])->assertOk();
        $this->postJson("{$uri}/target-participants/confirm")->assertOk();
        $finance->update(['parent_id' => $tech->id]);
        $this->actingAs($techExec, 'sanctum')->postJson("{$uri}/participant-nominations", [
            'nominated_by_unit_id' => $tech->id, 'employee_id' => $financeEmployee->id,
        ])->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANT_ALREADY_NOMINATED');
        $this->putJson("{$uri}/participant-nominations", [
            'nominated_by_unit_id' => $tech->id, 'employee_ids' => [$techEmployee->id, $financeEmployee->id],
            'expected_employee_ids' => [],
        ])->assertUnprocessable()->assertJsonPath('code', 'PARTICIPANT_ALREADY_NOMINATED');
        $this->assertDatabaseMissing('meeting_request_participant_nominations', [
            'meeting_request_id' => $request->id, 'employee_id' => $techEmployee->id, 'participant_stage' => 'FINAL',
        ]);
        $this->assertDatabaseHas('meeting_request_participant_nominations', [
            'meeting_request_id' => $request->id, 'employee_id' => $financeEmployee->id,
            'nominated_by_unit_id' => $finance->id, 'nomination_status' => 'CONFIRMED',
        ]);
    }

    public function test_same_directorate_and_target_scope_are_rejected(): void
    {
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();
        $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', [
            'requesting_unit_id' => $tech->id, 'target_unit_id' => $tech->id, 'subject' => 'نامعتبر', 'purpose' => 'COORDINATION', 'priority' => 'NORMAL',
        ])->assertStatus(422)->assertJsonPath('code', 'SAME_REQUESTER_AND_TARGET');
    }

    public function test_inter_directorate_between_mixed_formal_governance_units(): void
    {
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $techDirector = User::where('email', 'tech.director@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();

        // Create a GENERAL_DIRECTORATE unit (mixed governance unit type)
        $generalDirectorate = OrganizationalUnit::create([
            'organization_id' => $tech->organization_id,
            'name' => 'ریاست عمومی پالیسی و استراتژی',
            'code' => 'GD-POLICY',
            'unit_type' => 'GENERAL_DIRECTORATE',
            'status' => 'ACTIVE',
        ]);

        $gdPosDirector = \App\Models\Position::create([
            'organizational_unit_id' => $generalDirectorate->id,
            'title' => 'رئیس عمومی پالیسی و استراتژی',
            'code' => 'POS-GD-POL-DIR',
            'position_type' => 'DIRECTOR',
            'status' => 'ACTIVE',
        ]);

        $gdPosExec = \App\Models\Position::create([
            'organizational_unit_id' => $generalDirectorate->id,
            'title' => 'مدیر اجرائیه ریاست عمومی پالیسی',
            'code' => 'POS-GD-POL-EXEC',
            'position_type' => 'EXECUTIVE_MANAGEMENT',
            'status' => 'ACTIVE',
        ]);

        $gdEmpDirector = \App\Models\Employee::create([
            'employee_number' => 'EMP-GD-POL-001',
            'first_name' => 'محمد',
            'last_name' => 'صادقی',
            'father_name' => 'نورالله',
            'organizational_unit_id' => $generalDirectorate->id,
            'position_id' => $gdPosDirector->id,
            'status' => 'ACTIVE',
        ]);

        $gdEmpExec = \App\Models\Employee::create([
            'employee_number' => 'EMP-GD-POL-002',
            'first_name' => 'عبدالله',
            'last_name' => 'رحمانی',
            'father_name' => 'سید احمد',
            'organizational_unit_id' => $generalDirectorate->id,
            'position_id' => $gdPosExec->id,
            'status' => 'ACTIVE',
        ]);

        $gdDirectorUser = User::factory()->create([
            'name' => 'رئیس عمومی پالیسی',
            'email' => 'gd.director@example.test',
            'status' => 'ACTIVE',
            'employee_id' => $gdEmpDirector->id,
        ]);
        $gdDirectorUser->assignRole('DIRECTOR');
        \App\Models\UserRole::create(['user_id' => $gdDirectorUser->id, 'role' => 'DIRECTOR', 'organizational_unit_id' => $generalDirectorate->id]);
        $roleDirector = \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'DIRECTOR', 'guard_name' => 'sanctum']);
        \App\Models\AmmsRoleScope::create(['user_id' => $gdDirectorUser->id, 'role_id' => $roleDirector->id, 'organizational_unit_id' => $generalDirectorate->id]);

        $gdExecUser = User::factory()->create([
            'name' => 'مدیر اجرائیه پالیسی',
            'email' => 'gd.exec@example.test',
            'status' => 'ACTIVE',
            'employee_id' => $gdEmpExec->id,
        ]);
        $gdExecUser->assignRole('EXECUTIVE_MANAGEMENT');
        \App\Models\UserRole::create(['user_id' => $gdExecUser->id, 'role' => 'EXECUTIVE_MANAGEMENT', 'organizational_unit_id' => $generalDirectorate->id]);
        $roleExec = \Spatie\Permission\Models\Role::firstOrCreate(['name' => 'EXECUTIVE_MANAGEMENT', 'guard_name' => 'sanctum']);
        \App\Models\AmmsRoleScope::create(['user_id' => $gdExecUser->id, 'role_id' => $roleExec->id, 'organizational_unit_id' => $generalDirectorate->id]);

        $techEmployee = \App\Models\Employee::where('employee_number', 'EMP-TECH-003')->firstOrFail();

        // 1. Create meeting request between DIRECTORATE (TECH) and GENERAL_DIRECTORATE (GD-POLICY)
        $created = $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', [
            'requesting_unit_id' => $tech->id,
            'target_unit_id' => $generalDirectorate->id,
            'subject' => 'جلسه هماهنگی بین ریاست تکنالوژی و ریاست عمومی پالیسی',
            'purpose' => 'COORDINATION',
            'description' => 'هماهنگی پالیسی سیستم‌ها با ریاست عمومی.',
            'priority' => 'HIGH',
            'participant_ids' => [$techEmployee->id, $gdEmpExec->id],
        ]);
        $created->assertCreated()
            ->assertJsonPath('data.flow_type', 'INTER_DIRECTORATE')
            ->assertJsonPath('data.status', 'DRAFT');

        $request = MeetingRequest::latest('id')->firstOrFail();

        // 2. Submit by techExec -> PENDING_REQUESTER_APPROVAL
        $this->actingAs($techExec, 'sanctum')
            ->postJson("/api/meeting-requests/{$request->id}/submit-inter-directorate")
            ->assertOk()
            ->assertJsonPath('data.status', 'PENDING_REQUESTER_APPROVAL');

        // 3. Approve by techDirector -> SUBMITTED_TO_TARGET
        $this->actingAs($techDirector, 'sanctum')
            ->postJson("/api/meeting-requests/{$request->id}/requester-approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'SUBMITTED_TO_TARGET');

        // 4. Target review by gdExecUser -> UNDER_TARGET_REVIEW
        $this->actingAs($gdExecUser, 'sanctum')
            ->postJson("/api/meeting-requests/{$request->id}/target-review")
            ->assertOk()
            ->assertJsonPath('data.status', 'UNDER_TARGET_REVIEW');

        // 5. Target approve by gdDirectorUser -> BILATERAL_APPROVED
        $this->actingAs($gdDirectorUser, 'sanctum')
            ->postJson("/api/meeting-requests/{$request->id}/target-approve")
            ->assertOk()
            ->assertJsonPath('data.status', 'BILATERAL_APPROVED');
    }

    public function test_sub_directorate_unit_cannot_be_used_for_inter_directorate_request(): void
    {
        $techExec = User::where('email', 'tech.exec@example.test')->firstOrFail();
        $tech = OrganizationalUnit::where('code', 'TECH')->firstOrFail();

        $subUnit = OrganizationalUnit::create([
            'organization_id' => $tech->organization_id,
            'parent_id' => $tech->id,
            'name' => 'مدیریت فرعی شبکه',
            'code' => 'SUB-MGT-NET',
            'unit_type' => 'MANAGEMENT',
            'status' => 'ACTIVE',
        ]);

        $this->actingAs($techExec, 'sanctum')->postJson('/api/meeting-requests/inter-directorate', [
            'requesting_unit_id' => $subUnit->id,
            'target_unit_id' => $tech->id,
            'subject' => 'درخواست غیرمجاز با واحد غیرحاکمیتی',
            'purpose' => 'COORDINATION',
            'priority' => 'NORMAL',
        ])->assertStatus(422)
          ->assertJsonPath('code', 'INVALID_TARGET_DIRECTORATE');
    }
}
