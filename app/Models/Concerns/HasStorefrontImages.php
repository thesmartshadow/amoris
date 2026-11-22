<?php

namespace App\Models\Concerns;

use Spatie\Image\Enums\Fit;
use Spatie\MediaLibrary\InteractsWithMedia;
use Spatie\MediaLibrary\MediaCollections\MediaCollection;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * Originals live on the private `media` disk; only AVIF/WebP conversions (with fixed responsive widths
 * 320/640/960/1440, see FixedWidthCalculator) are written to the public disk. The storefront never
 * serves an original upload.
 */
trait HasStorefrontImages
{
    use InteractsWithMedia;

    /** @var list<string> */
    public const array STOREFRONT_IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

    protected function addStorefrontImageCollection(string $name, bool $single = false): MediaCollection
    {
        $collection = $this->addMediaCollection($name)
            ->useDisk('media')
            ->storeConversionsOnDisk('public')
            ->acceptsMimeTypes(self::STOREFRONT_IMAGE_MIMES);

        return $single ? $collection->singleFile() : $collection;
    }

    public function registerMediaConversions(?Media $media = null): void
    {
        // Small preview for the admin panel (originals are private and never served). Not queued,
        // so the panel can show it right after upload.
        $this->addMediaConversion('thumb')
            ->nonQueued()
            ->format('webp')
            ->fit(Fit::Max, 480, 960);

        foreach (['avif', 'webp'] as $format) {
            $this->addMediaConversion($format)
                ->withResponsiveImages()
                ->format($format)
                ->fit(Fit::Max, 1440, 4320);
        }

        // P09 SEO: link previews (WhatsApp, Facebook, X) — a 1200×630 JPEG on the ivory paper
        // (crawlers handle AVIF/WebP poorly; a transparent bottle would turn black in JPEG).
        // Product photos only.
        $this->addMediaConversion('og')
            ->performOnCollections('gallery')
            ->format('jpg')
            ->quality(85)
            ->fit(Fit::Fill, 1200, 630, false, '#f4efe6');
    }
}
