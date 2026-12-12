<?php

namespace App\Support;

use App\Models\Meeting;

final class MeetingAgenda
{
    public static function summary(array $items): ?string
    {
        $lines = [];
        foreach (array_values($items) as $index => $item) {
            $lines[] = ($index + 1).'. '.$item['title'];
        }
        // The ordered items retain their full text even if the legacy TEXT summary fills up.
        return $lines ? mb_strcut(implode("\n", $lines), 0, 65535, 'UTF-8') : null;
    }

    public static function storeItems(Meeting $meeting, array $items): void
    {
        foreach (array_values($items) as $index => $item) {
            $meeting->agendaItems()->create([
                'sequence_number' => $index + 1,
                'title' => $item['title'],
                'description' => $item['description'] ?? null,
            ]);
        }
    }
}
