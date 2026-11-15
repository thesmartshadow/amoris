<?php

namespace App\Domain\Media;

use Illuminate\Support\Collection;
use Spatie\Image\Image;
use Spatie\MediaLibrary\ResponsiveImages\WidthCalculator\WidthCalculator;

/**
 * Responsive widths are the design's breakpoints, never upscaled past the source.
 */
class FixedWidthCalculator implements WidthCalculator
{
    /** @var list<int> */
    public const array WIDTHS = [1440, 960, 640, 320];

    /**
     * @return Collection<int, int>
     */
    public function calculateWidthsFromFile(string $imagePath): Collection
    {
        $image = Image::load($imagePath);

        return $this->calculateWidths((int) filesize($imagePath), $image->getWidth(), $image->getHeight());
    }

    /**
     * @return Collection<int, int>
     */
    public function calculateWidths(int $fileSize, int $width, int $height): Collection
    {
        $widths = collect(self::WIDTHS)->filter(fn (int $candidate) => $candidate <= $width)->values();

        return $widths->isEmpty() ? collect([$width]) : $widths;
    }
}
