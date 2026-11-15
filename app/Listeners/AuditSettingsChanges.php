<?php

namespace App\Listeners;

use App\Domain\Settings\SettingsActor;
use App\Models\SettingsAudit;
use BackedEnum;
use Illuminate\Support\Collection;
use Spatie\LaravelSettings\Events\SavingSettings;
use Spatie\LaravelSettings\Events\SettingsSaved;
use Spatie\LaravelSettings\Settings;

/**
 * One settings_audits row per changed key (who, when, old → new). The diff is taken while saving
 * (when the original values are still known) and written only once the save has succeeded, so a
 * failed save never leaves an audit of a change that did not happen.
 */
class AuditSettingsChanges
{
    /** @var array<int, list<array{group: string, name: string, old_value: mixed, new_value: mixed, admin_id: int|null}>> */
    private array $pending = [];

    public function handleSaving(SavingSettings $event): void
    {
        $group = $event->settings::group();
        $original = $event->originalValues
            ?? new Collection($event->settings->getRepository()->getPropertiesInGroup($group));
        $adminId = app(SettingsActor::class)->adminId() ?? auth('admin')->id();
        $changes = [];

        foreach ($event->properties as $name => $value) {
            $old = $this->normalize($original->get($name));
            $new = $this->normalize($value);

            if ($old !== $new) {
                $changes[] = [
                    'group' => $group,
                    'name' => (string) $name,
                    'old_value' => $old,
                    'new_value' => $new,
                    'admin_id' => is_int($adminId) ? $adminId : null,
                ];
            }
        }

        $this->pending[spl_object_id($event->settings)] = $changes;
    }

    public function handleSaved(SettingsSaved $event): void
    {
        foreach ($this->pull($event->settings) as $change) {
            SettingsAudit::query()->create($change);
        }
    }

    /**
     * @return list<array{group: string, name: string, old_value: mixed, new_value: mixed, admin_id: int|null}>
     */
    private function pull(Settings $settings): array
    {
        $changes = $this->pending[spl_object_id($settings)] ?? [];
        unset($this->pending[spl_object_id($settings)]);

        return $changes;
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
