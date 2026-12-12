<?php

namespace App\Http\Requests\MeetingRequests;

use Illuminate\Foundation\Http\FormRequest;

class ConfirmInterDirectorateParticipantsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()?->isActive() === true && $this->user()->can('meeting-participant.confirm');
    }

    public function rules(): array
    {
        // Older clients confirm without sending a roster.
        return [
            'expected_employee_ids' => ['sometimes', 'array', 'list'],
            'expected_employee_ids.*' => ['required', 'integer', 'min:1', 'distinct'],
        ];
    }
}
