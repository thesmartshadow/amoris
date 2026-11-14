<?php

use App\Models\Product;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Spatie\MediaLibrary\MediaCollections\Exceptions\FileUnacceptableForCollection;

beforeEach(function () {
    Storage::fake('media');
    Storage::fake('public');
});

it('keeps the original private and publishes AVIF and WebP at the design widths', function () {
    $product = Product::factory()->create();

    $media = $product->addMedia(UploadedFile::fake()->image('bottle.png', 1600, 2000))->toMediaCollection('gallery');

    expect($media->disk)->toBe('media')
        ->and($media->conversions_disk)->toBe('public')
        ->and(Storage::disk('media')->exists($media->getPathRelativeToRoot()))->toBeTrue()
        ->and(Storage::disk('public')->exists($media->getPathRelativeToRoot()))->toBeFalse();

    foreach (['avif', 'webp'] as $conversion) {
        $widths = collect($media->refresh()->responsiveImages($conversion)->files)
            ->map->width()->sort()->values()->all();

        expect($media->hasGeneratedConversion($conversion))->toBeTrue()
            ->and($widths)->toBe([320, 640, 960, 1440]);
    }
});

it('never upscales a small image past its own width', function () {
    $product = Product::factory()->create();

    $media = $product->addMedia(UploadedFile::fake()->image('small.png', 700, 700))->toMediaCollection('gallery');

    $widths = collect($media->refresh()->responsiveImages('webp')->files)->map->width()->sort()->values()->all();

    expect($widths)->toBe([320, 640]);
});

it('keeps a single render image per product', function () {
    $product = Product::factory()->create();

    $product->addMedia(UploadedFile::fake()->image('first.png', 400, 800))->toMediaCollection('render');
    $product->addMedia(UploadedFile::fake()->image('second.png', 400, 800))->toMediaCollection('render');

    expect($product->refresh()->getMedia('render'))->toHaveCount(1)
        ->and($product->getFirstMedia('render')?->file_name)->toBe('second.png');
});

it('rejects files that are not raster images', function () {
    $product = Product::factory()->create();

    expect(fn () => $product->addMedia(UploadedFile::fake()->createWithContent('logo.svg', '<svg xmlns="http://www.w3.org/2000/svg"/>'))->toMediaCollection('gallery'))
        ->toThrow(FileUnacceptableForCollection::class);
});
