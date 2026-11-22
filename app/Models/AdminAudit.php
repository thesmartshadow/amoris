<?php

namespace App\Models;

use App\Enums\AdminAuditAction;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One change to an admin account (P09, P03 audit I1). Written only by App\Domain\Auth\AdminAuditLog;
 * never holds passwords, MFA secrets or recovery codes.
 *
 * @property int $id
 * @property int|null $actor_id
 * @property int|null $admin_id
 * @property string|null $admin_email
 * @property AdminAuditAction $action
 * @property array<string, mixed>|null $details
 * @property Carbon $created_at
 */
class AdminAudit extends Model
{
    public const UPDATED_AT = null;

    /**
     * @return BelongsTo<Admin, $this>
     */
    public function actor(): BelongsTo
    {
        return $this->belongsTo(Admin::class, 'actor_id');
    }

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
        return ['action' => AdminAuditAction::class, 'details' => 'json', 'created_at' => 'datetime'];
    }
}
