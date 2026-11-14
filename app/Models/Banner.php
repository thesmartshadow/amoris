<?php

namespace App\Models;

use App\Models\Concerns\HasStorefrontImages;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Spatie\MediaLibrary\HasMedia;
use Spatie\Translatable\HasTranslations;

/**
 * @property int $id
 * @property array<string, string>|null $title
 * @property array<string, string>|null $subtitle
 * @property array<string, string>|null $cta_label
 * @property string|null $cta_url
 * @property bool $is_active
 * @property int $sort
 */
#[Fillable(['title', 'subtitle', 'cta_label', 'cta_url', 'is_active', 'sort'])]
class Banner extends Model implements HasMedia
{
    use HasStorefrontImages, HasTranslations;

    /** @var list<string> */
    public array $translatable = ['title', 'subtitle', 'cta_label'];

    public function registerMediaCollections(): void
    {
        $this->addStorefrontImageCollection('desktop', single: true);
        $this->addStorefrontImageCollection('mobile', single: true);
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return ['is_active' => 'boolean', 'sort' => 'integer'];
    }
}
