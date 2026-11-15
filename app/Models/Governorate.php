<?php

namespace App\Models;

use Database\Factories\GovernorateFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Spatie\Translatable\HasTranslations;

/**
 * Delivery area. A null `delivery_fee` means "fee confirmed by phone".
 *
 * @property int $id
 * @property string $slug
 * @property array<string, string> $name
 * @property int|null $delivery_fee
 * @property bool $is_active
 * @property int $sort
 */
#[Fillable(['slug', 'name', 'delivery_fee', 'is_active', 'sort'])]
class Governorate extends Model
{
    /** @use HasFactory<GovernorateFactory> */
    use HasFactory, HasTranslations;

    /** @var list<string> */
    public array $translatable = ['name'];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['delivery_fee' => 'integer', 'is_active' => 'boolean', 'sort' => 'integer'];
    }
}
