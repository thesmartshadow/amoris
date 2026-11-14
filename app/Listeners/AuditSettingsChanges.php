<?php

namespace App\Listeners;

use App\Models\SettingsAudit;
use BackedEnum;
use Illuminate\Support\Collection;
use Spatie\LaravelSettings\Events\SavingSettings;

/**
 * Writes one settings_audits row per changed key (who, when, old → new) whenever a settings
 * group is saved.
 */
class AuditSettingsChanges
{
    public function handle(SavingSettings $event): void
    {
        $group = $event->settings::group();
        $original = $event->originalValues
            ?? new Collection($event->settings->getRepository()->getPropertiesInGroup($group));
        $adminId = auth('admin')->id();

        foreach ($event->properties as $name => $value) {
            $old = $this->normalize($original->get($name));
            $new = $this->normalize($value);

            if ($old === $new) {
                continue;
            }

            SettingsAudit::query()->create([
                'group' => $group,
                'name' => (string) $name,
                'old_value' => $old,
                'new_value' => $new,
                'admin_id' => is_int($adminId) ? $adminId : null,
            ]);
        }
    }

    private function normalize(mixed $value): mixed
    {
        if ($value instanceof BackedEnum) {
            return $value->value;
        }

        if (is_array($value)) {
            return array_map(fn (mixed $item) => $this->normalize($item), $value);
        }

        return $value;
    }
}
