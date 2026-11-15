<?php

namespace App\Filament\Support;

use App\Models\Product;
use Filament\Forms\Components\SpatieMediaLibraryFileUpload;

/**
 * Every panel image field: storefront MIME types only, 10 MB, at most 6000×6000 px, previewed through
 * the small `thumb` conversion (originals sit on the private media disk and are never served).
 */
final class ImageUpload
{
    public static function make(string $name, string $collection): SpatieMediaLibraryFileUpload
    {
        return SpatieMediaLibraryFileUpload::make($name)
            ->collection($collection)
            ->conversion('thumb')
            ->image()
            ->acceptedFileTypes(Product::STOREFRONT_IMAGE_MIMES)
            ->maxSize(10 * 1024)
            ->rule('dimensions:max_width=6000,max_height=6000')
            ->helperText(__('admin.catalog.image_help'));
    }
}
