<?php

namespace App\Domain\Catalog\Import;

use DateTimeInterface;
use OpenSpout\Reader\CSV\Reader as CsvReader;
use OpenSpout\Reader\XLSX\Reader as XlsxReader;
use RuntimeException;

/**
 * P10a: the client's product sheet (docs/client/amoris-catalog-template.xlsx, or a CSV with the
 * same first row). One row = one size of a perfume; the sizes of one perfume share its
 * "Perfume ID" (slug). The template's column titles are Arabic; the English titles are accepted
 * too (a CSV export from another tool). Reads the sheet named «المنتجات» (else the first one).
 */
final class CatalogSheet
{
    public const string SHEET = 'المنتجات';

    /**
     * key => [Arabic title, English title, required]
     *
     * @var array<string, array{0: string, 1: string, 2: bool}>
     */
    public const array COLUMNS = [
        'slug' => ['معرّف العطر (لاتيني)', 'Perfume ID', true],
        'brand_ar' => ['الماركة بالعربية', 'Brand (Arabic)', true],
        'brand_en' => ['الماركة بالإنجليزية', 'Brand (English)', true],
        'name_ar' => ['اسم العطر بالعربية', 'Name (Arabic)', true],
        'name_en' => ['اسم العطر بالإنجليزية', 'Name (English)', true],
        'gender' => ['لمن', 'For', true],
        'concentration' => ['التركيز', 'Concentration', true],
        'size_ml' => ['الحجم (مل)', 'Size (ml)', true],
        'sku' => ['رمز الحجم SKU', 'Size SKU', true],
        'price' => ['السعر (دينار)', 'Price (IQD)', true],
        'compare_at_price' => ['السعر قبل الخصم (دينار)', 'Price before discount (IQD)', false],
        'stock' => ['الكمية', 'Stock', true],
        'description_ar' => ['الوصف بالعربية', 'Description (Arabic)', false],
        'description_en' => ['الوصف بالإنجليزية', 'Description (English)', false],
        'family_ar' => ['العائلة العطرية بالعربية', 'Fragrance family (Arabic)', false],
        'family_en' => ['العائلة العطرية بالإنجليزية', 'Fragrance family (English)', false],
        'top_ar' => ['النفحات العليا بالعربية', 'Top notes (Arabic)', false],
        'top_en' => ['النفحات العليا بالإنجليزية', 'Top notes (English)', false],
        'heart_ar' => ['نفحات القلب بالعربية', 'Heart notes (Arabic)', false],
        'heart_en' => ['نفحات القلب بالإنجليزية', 'Heart notes (English)', false],
        'base_ar' => ['نفحات القاعدة بالعربية', 'Base notes (Arabic)', false],
        'base_en' => ['نفحات القاعدة بالإنجليزية', 'Base notes (English)', false],
        'images' => ['الصور (أسماء الملفات)', 'Images (file names)', false],
        'categories' => ['الأقسام', 'Categories', false],
        'active' => ['ظاهر في المتجر', 'Visible in the store', false],
        'exclusive' => ['حصري', 'Exclusive', false],
        'is_new' => ['وصل حديثاً', 'New arrival', false],
        'bestseller' => ['الأكثر مبيعاً', 'Bestseller', false],
    ];

    /**
     * @return array{rows: list<array{row: int, values: array<string, string>}>, missing: list<string>}
     */
    public function read(string $path, string $sheetName = self::SHEET): array
    {
        $extension = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        $reader = match ($extension) {
            'xlsx' => new XlsxReader,
            'csv' => new CsvReader,
            default => throw new RuntimeException(__('import.file.type')),
        };

        $reader->open($path);

        try {
            $sheet = null;

            foreach ($reader->getSheetIterator() as $candidate) {
                $sheet ??= $candidate;

                if ($candidate->getName() === $sheetName) {
                    $sheet = $candidate;

                    break;
                }
            }

            $rows = [];
            $map = null;
            $missing = [];
            $number = 0;

            if ($sheet !== null) {
                foreach ($sheet->getRowIterator() as $row) {
                    $number++;
                    $cells = array_map(fn ($cell): string => $this->text($cell->getValue()), $row->getCells());

                    if ($map === null) {
                        [$map, $missing] = $this->mapHeaders($cells);

                        continue;
                    }

                    $values = [];

                    foreach ($map as $index => $key) {
                        $values[$key] = $cells[$index] ?? '';
                    }

                    if (implode('', $values) === '') {
                        continue;
                    }

                    $rows[] = ['row' => $number, 'values' => $values];
                }
            }

            return ['rows' => $rows, 'missing' => $missing];
        } finally {
            $reader->close();
        }
    }

    /**
     * @param  array<int, string>  $cells
     * @return array{0: array<int, string>, 1: list<string>}
     */
    private function mapHeaders(array $cells): array
    {
        $lookup = [];

        foreach (self::COLUMNS as $key => [$arabic, $english]) {
            $lookup[self::normaliseTitle($arabic)] = $key;
            $lookup[self::normaliseTitle($english)] = $key;
        }

        $map = [];

        foreach ($cells as $index => $title) {
            $key = $lookup[self::normaliseTitle($title)] ?? null;

            if ($key !== null && ! in_array($key, $map, true)) {
                $map[$index] = $key;
            }
        }

        $missing = [];

        foreach (self::COLUMNS as $key => [$arabic, , $required]) {
            if ($required && ! in_array($key, $map, true)) {
                $missing[] = $arabic;
            }
        }

        return [$map, $missing];
    }

    /** Titles match without the template's " *", extra spaces, tatweel or case. */
    public static function normaliseTitle(string $title): string
    {
        $title = str_replace(['*', 'ـ', "\u{200F}", "\u{200E}"], '', $title);

        return mb_strtolower((string) preg_replace('/\s+/u', ' ', trim($title)));
    }

    private function text(mixed $value): string
    {
        return match (true) {
            $value === null => '',
            is_bool($value) => $value ? '1' : '0',
            is_int($value) => (string) $value,
            // Excel stores 25000 as 25000.0; a real fraction stays visible (and is refused later)
            is_float($value) => floor($value) === $value && abs($value) < 1e15 ? (string) (int) $value : (string) $value,
            $value instanceof DateTimeInterface => $value->format('Y-m-d'),
            default => trim((string) $value),
        };
    }
}
