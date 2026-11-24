<?php

namespace App\Actions\Settings;

use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Livewire\Features\SupportFileUploads\TemporaryUploadedFile;
use Spatie\Image\Enums\Fit;
use Spatie\Image\Image;

/**
 * P09 (DOMAIN §6.7, audit S11): the owner's link-preview image is never stored as uploaded. It is
 * decoded and written again as a 1200×630 JPEG (the Open Graph size, centre crop): EXIF/GPS and
 * any other metadata or payload in the original file are gone, and crawlers get a format they all
 * read. Stored on the public disk under seo/ with a random name.
 */
final class StoreShareImage
{
    public function __invoke(TemporaryUploadedFile $file): string
    {
        $path = 'seo/'.Str::uuid()->toString().'.jpg';
        $scratch = (string) tempnam(sys_get_temp_dir(), 'og');
        $target = $scratch.'.jpg';

        try {
            Image::load($file->getRealPath())
                ->fit(Fit::Crop, 1200, 630)
                ->quality(85)
                ->format('jpg')
                ->save($target);

            Storage::disk('public')->put($path, (string) file_get_contents($target), 'public');
        } finally {
            @unlink($target);
            @unlink($scratch);
        }

        return $path;
    }
}
