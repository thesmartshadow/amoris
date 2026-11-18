<?php

namespace App\Models;

use App\Models\Concerns\NormalizesIraqiPhone;
use Database\Factories\AddressFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * A customer's saved address. At most one default per user (partial unique index).
 *
 * @property int $id
 * @property int $user_id
 * @property string|null $label
 * @property string $recipient_name
 * @property string $phone
 * @property int $governorate_id
 * @property string $area
 * @property string $address_line
 * @property string|null $notes
 * @property bool $is_default
 * @property bool $needs_review saved while the account's email was never proven (P08 step 0)
 * @property-read Governorate $governorate
 */
#[Fillable(['label', 'recipient_name', 'phone', 'governorate_id', 'area', 'address_line', 'notes', 'is_default'])]
class Address extends Model
{
    /** @use HasFactory<AddressFactory> */
    use HasFactory, NormalizesIraqiPhone;

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return BelongsTo<Governorate, $this>
     */
    public function governorate(): BelongsTo
    {
        return $this->belongsTo(Governorate::class);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_default' => 'boolean', 'needs_review' => 'boolean'];
    }
}
