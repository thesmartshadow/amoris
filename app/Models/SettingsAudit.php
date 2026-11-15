<?php

namespace App\Models;

use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * One changed setting: who, when, old → new.
 *
 * @property int $id
 * @property string $group
 * @property string $name
 * @property mixed $old_value
 * @property mixed $new_value
 * @property int|null $admin_id
 * @property CarbonImmutable $created_at
 */
#[Fillable(['group', 'name', 'old_value', 'new_value', 'admin_id'])]
class SettingsAudit extends Model
{
    public const UPDATED_AT = null;

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function admin(): BelongsTo
    {
        return $this->belongsTo(Admin::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['old_value' => 'json', 'new_value' => 'json', 'created_at' => 'datetime'];
    }
}
