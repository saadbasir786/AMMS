<?php

namespace App\Http\Requests\MeetingRequests;

use Illuminate\Foundation\Http\FormRequest;

class FinalizeInterDirectorateMeetingRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActive() === true && $this->user()->can('meeting.create');
    }

    public function rules(): array
    {
        return [
            'chairperson_employee_id' => ['required', 'integer', 'exists:employees,id'],
            'agenda' => ['nullable', 'string'],
            'agenda_items' => ['nullable', 'array', 'list', 'max:100'],
            'agenda_items.*' => ['array:title,description'],
            'agenda_items.*.title' => ['required', 'string', 'max:500'],
            'agenda_items.*.description' => ['nullable', 'string', 'max:10000'],
            'target_coordinator_user_id' => ['nullable', 'integer', 'exists:users,id'],
            'meeting_date' => ['prohibited'],
            'start_time' => ['prohibited'],
            'duration_minutes' => ['prohibited'],
            'end_time' => ['prohibited'],
            'location' => ['prohibited'],
        ];
    }
}
