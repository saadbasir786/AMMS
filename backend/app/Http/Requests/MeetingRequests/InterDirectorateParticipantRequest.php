<?php

namespace App\Http\Requests\MeetingRequests;

use Illuminate\Foundation\Http\FormRequest;

class InterDirectorateParticipantRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActive() === true && $this->user()->can('meeting-participant.nominate');
    }

    public function rules(): array
    {
        $unit = ['nominated_by_unit_id' => ['required', 'integer', 'exists:organizational_units,id']];
        if ($this->isMethod('PUT')) {
            return $unit + [
                'employee_id' => ['missing'],
                'employee_ids' => ['present', 'array', 'list'],
                'employee_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
                'expected_employee_ids' => ['present', 'array', 'list'],
                'expected_employee_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
            ];
        }

        return $unit + ['employee_id' => ['required', 'integer', 'exists:employees,id']];
    }
}
