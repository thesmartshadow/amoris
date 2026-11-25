<?php

namespace App\Domain\Catalog\Import;

use App\Actions\Catalog\AdjustStock;
use App\Domain\Search\ArabicNormalizer;
use App\Enums\Concentration;
use App\Enums\Gender;
use App\Models\Brand;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductVariant;
use Illuminate\Support\Str;

/**
 * P10a: checks every row of the client's sheet against the template's rules and against the store,
 * and works out what an import would change — without writing anything (the dry run prints this
 * plan; CatalogImporter applies it only when it has no error). Messages are in the current locale
 * (Arabic for the owner), one per row and problem.
 *
 * Identity: a perfume is its "Perfume ID" (products.slug, created or updated); a size is its SKU
 * (product_variants.sku). Re-importing the same file changes nothing. New sizes get the sheet's
 * quantity as opening stock (stock ledger, reason "import"); the stock of an existing size changes
 * only with --update-stock. Images are added to a perfume that has none (or with --replace-images).
 *
 * @phpstan-type Message array{row: int, level: 'error'|'warning'|'ok', text: string}
 * @phpstan-type SizePlan array{row: int, sku: string, size_ml: int, price: int, compare_at_price: int|null, stock: int, variant: ProductVariant|null}
 * @phpstan-type ProductPlan array{slug: string, first_row: int, product: Product|null, brand: Brand|null, brand_names: array{ar: string, en: string}, attributes: array<string, mixed>, categories: list<int>|null, images: list<string>, sizes: list<SizePlan>}
 */
final class CatalogImportPlanner
{
    public const int MAX_PRICE = 1_000_000_000;

    public const int MAX_SIZE_ML = 10_000;

    public const int MIN_IMAGE_SIDE = 800;

    public const int GOOD_IMAGE_SIDE = 1600;

    public const int MAX_IMAGE_BYTES = 10 * 1024 * 1024;

    /** Product-level columns: the first non-empty value wins; another value on a later row is an error. */
    private const array PRODUCT_COLUMNS = [
        'brand_ar', 'brand_en', 'name_ar', 'name_en', 'gender', 'concentration', 'description_ar', 'description_en',
        'family_ar', 'family_en', 'top_ar', 'top_en', 'heart_ar', 'heart_en', 'base_ar', 'base_en', 'images',
        'categories', 'active', 'exclusive', 'is_new', 'bestseller',
    ];

    /** @var list<Message> */
    private array $messages = [];

    /**
     * @param  list<array{row: int, values: array<string, string>}>  $rows
     * @return array{products: list<ProductPlan>, messages: list<Message>, new_brands: list<string>}
     */
    public function plan(array $rows, ?string $imagesDir, bool $updateStock = false, bool $replaceImages = false): array
    {
        $this->messages = [];
        $groups = [];
        $skuRows = [];

        foreach ($rows as $row) {
            $values = $row['values'];
            $slug = mb_strtolower(trim($values['slug'] ?? ''));
            $values['slug'] = $slug;

            $this->requireColumns($row['row'], $values);

            if ($slug !== '' && ! preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/', $slug)) {
                $this->error($row['row'], 'import.slug', ['value' => $slug]);
            } elseif (mb_strlen($slug) > 160) {
                $this->error($row['row'], 'import.too_long', ['column' => $this->title('slug'), 'max' => 160]);
            }

            $sku = trim($values['sku'] ?? '');

            if ($sku !== '') {
                if (! preg_match('/^[A-Za-z0-9][A-Za-z0-9._-]*$/', $sku) || strlen($sku) > 64) {
                    $this->error($row['row'], 'import.sku', ['value' => $sku]);
                } elseif (isset($skuRows[mb_strtolower($sku)])) {
                    $this->error($row['row'], 'import.duplicate_sku', ['sku' => $sku, 'first' => $skuRows[mb_strtolower($sku)]]);
                } else {
                    $skuRows[mb_strtolower($sku)] = $row['row'];
                }
            }

            if ($slug !== '') {
                $groups[$slug][] = ['row' => $row['row'], 'values' => $values];
            }
        }

        $plans = [];
        $newBrands = [];

        foreach ($groups as $slug => $groupRows) {
            $plan = $this->planProduct((string) $slug, $groupRows, $imagesDir, $updateStock, $replaceImages);

            if ($plan['brand'] === null && $plan['brand_names']['en'] !== '' && ! in_array($plan['brand_names']['en'], $newBrands, true)) {
                $newBrands[] = $plan['brand_names']['en'];
                $this->ok($plan['first_row'], 'import.ok.new_brand', ['brand' => $plan['brand_names']['en']]);
            }

            $plans[] = $plan;
        }

        usort($this->messages, fn (array $a, array $b): int => $a['row'] <=> $b['row']);

        return ['products' => $plans, 'messages' => $this->messages, 'new_brands' => $newBrands];
    }

    /**
     * @param  list<array{row: int, values: array<string, string>}>  $rows
     * @return ProductPlan
     */
    private function planProduct(string $slug, array $rows, ?string $imagesDir, bool $updateStock, bool $replaceImages): array
    {
        $firstRow = $rows[0]['row'];
        $product = Product::query()->with(['variants', 'media'])->where('slug', $slug)->first();

        // product-level values: the first non-empty one, the same on every other row
        $values = [];
        $seenAt = [];

        foreach ($rows as $row) {
            foreach (self::PRODUCT_COLUMNS as $column) {
                $value = trim($row['values'][$column] ?? '');

                if ($value === '') {
                    continue;
                }

                if (! array_key_exists($column, $values)) {
                    $values[$column] = $value;
                    $seenAt[$column] = $row['row']; // first row with a value
                } elseif ($values[$column] !== $value) {
                    $this->error($row['row'], 'import.conflict', [
                        'column' => $this->title($column), 'first' => $seenAt[$column] ?? $firstRow, 'first_value' => $values[$column], 'value' => $value,
                    ]);
                }
            }
        }

        // required once per perfume (any of its rows may carry them)
        foreach (['name_ar', 'name_en', 'gender', 'concentration'] as $column) {
            if (! isset($values[$column])) {
                $this->error($firstRow, 'import.required', ['column' => $this->title($column)]);
            }
        }

        $attributes = [
            'name' => ['ar' => $values['name_ar'] ?? '', 'en' => $values['name_en'] ?? ''],
        ];

        foreach (['name_ar', 'name_en', 'brand_ar', 'brand_en'] as $column) {
            if (mb_strlen($values[$column] ?? '') > 160) {
                $this->error($seenAt[$column] ?? $firstRow, 'import.too_long', ['column' => $this->title($column), 'max' => 160]);
            }
        }

        if (isset($values['gender'])) {
            $gender = $this->gender($values['gender']);
            $gender === null
                ? $this->error(($seenAt['gender'] ?? $firstRow), 'import.gender', ['value' => $values['gender']])
                : $attributes['gender'] = $gender;
        }

        if (isset($values['concentration'])) {
            $concentration = $this->concentration($values['concentration']);
            $concentration === null
                ? $this->error(($seenAt['concentration'] ?? $firstRow), 'import.concentration', ['value' => $values['concentration']])
                : $attributes['concentration'] = $concentration;
        }

        foreach (['description' => 'description', 'family' => 'fragrance_family'] as $prefix => $attribute) {
            $translations = array_filter(['ar' => $values["{$prefix}_ar"] ?? '', 'en' => $values["{$prefix}_en"] ?? ''], fn (string $text): bool => $text !== '');

            if ($translations !== []) {
                $attributes[$attribute] = $translations;
            }
        }

        foreach (Product::NOTE_TIERS as $tier) {
            $notes = array_filter([
                'ar' => $this->list($values["{$tier}_ar"] ?? ''),
                'en' => $this->list($values["{$tier}_en"] ?? ''),
            ], fn (array $list): bool => $list !== []);

            if ($notes !== []) {
                $attributes["notes_{$tier}"] = $notes;
            }
        }

        foreach (['active' => 'is_active', 'exclusive' => 'is_exclusive', 'is_new' => 'is_new', 'bestseller' => 'is_bestseller'] as $column => $attribute) {
            if (isset($values[$column])) {
                $flag = $this->yesNo($values[$column]);
                $flag === null
                    ? $this->error($seenAt[$column] ?? $firstRow, 'import.yes_no', ['column' => $this->title($column), 'value' => $values[$column]])
                    : $attributes[$attribute] = $flag;
            } elseif ($product === null) {
                // a new perfume is visible unless the sheet says «لا»
                $attributes[$attribute] = $column === 'active';
            }
        }

        $brandNames = ['ar' => $values['brand_ar'] ?? '', 'en' => $values['brand_en'] ?? ''];
        $brand = $this->brand($brandNames, ($seenAt['brand_en'] ?? $firstRow));
        $categories = isset($values['categories']) ? $this->categories($values['categories'], ($seenAt['categories'] ?? $firstRow)) : null;
        $images = $this->images($values['images'] ?? '', ($seenAt['images'] ?? $firstRow), $imagesDir, $product, $replaceImages);

        $this->ok($firstRow, $product === null ? 'import.ok.create_product' : 'import.ok.update_product', ['name' => $attributes['name']['ar'] ?: $slug]);

        if ($images !== []) {
            $this->ok(($seenAt['images'] ?? $firstRow), 'import.ok.images', ['count' => count($images)]);
        }

        return [
            'slug' => $slug,
            'first_row' => $firstRow,
            'product' => $product,
            'brand' => $brand,
            'brand_names' => $brandNames,
            'attributes' => $attributes,
            'categories' => $categories,
            'images' => $images,
            'sizes' => $this->sizes($rows, $product, $updateStock),
        ];
    }

    /**
     * @param  list<array{row: int, values: array<string, string>}>  $rows
     * @return list<SizePlan>
     */
    private function sizes(array $rows, ?Product $product, bool $updateStock): array
    {
        $sizes = [];
        $sizeRows = [];

        foreach ($rows as $row) {
            $line = $row['row'];
            $values = $row['values'];
            $size = $this->integer($line, 'size_ml', $values['size_ml'] ?? '', 1, self::MAX_SIZE_ML);
            $price = $this->integer($line, 'price', $values['price'] ?? '', 0, self::MAX_PRICE);
            $compare = ($values['compare_at_price'] ?? '') === '' ? null : $this->integer($line, 'compare_at_price', $values['compare_at_price'], 0, self::MAX_PRICE);
            $stock = $this->integer($line, 'stock', $values['stock'] ?? '', 0, AdjustStock::MAX_DELTA);
            $sku = trim($values['sku'] ?? '');

            if ($compare !== null && $price !== null && $compare <= $price) {
                $this->error($line, 'import.compare_at');
            }

            if ($size !== null) {
                if (isset($sizeRows[$size])) {
                    $this->error($line, 'import.duplicate_size', ['size' => $size, 'first' => $sizeRows[$size]]);
                }

                $sizeRows[$size] ??= $line;
            }

            $variant = $sku === '' ? null : ProductVariant::query()->with('product:id,slug')->whereRaw('lower(sku) = ?', [mb_strtolower($sku)])->first();

            if ($variant !== null && $variant->product->slug !== ($values['slug'] ?? '')) {
                $this->error($line, 'import.sku_elsewhere', ['sku' => $sku, 'slug' => $variant->product->slug]);
                $variant = null;
            }

            if ($variant === null && $product !== null && $size !== null) {
                $sameSize = $product->variants->firstWhere('size_ml', $size);

                if ($sameSize !== null) {
                    $this->error($line, 'import.size_other_sku', ['size' => $size, 'sku' => $sameSize->sku]);
                }
            }

            if ($size === null || $price === null || $stock === null || $sku === '') {
                continue;
            }

            if ($variant === null) {
                $this->ok($line, 'import.ok.create_size', ['size' => $size, 'price' => number_format($price), 'stock' => $stock]);
            } else {
                $changed = $variant->price !== $price || $variant->compare_at_price !== $compare;
                $this->ok($line, $changed ? 'import.ok.update_size' : 'import.ok.same_size', ['size' => $size, 'old' => number_format($variant->price), 'price' => number_format($price)]);

                if ($variant->stock !== $stock) {
                    $updateStock
                        ? $this->ok($line, 'import.ok.stock_set', ['current' => $variant->stock, 'stock' => $stock])
                        : $this->warning($line, 'import.ok.stock_kept', ['current' => $variant->stock, 'stock' => $stock]);
                }
            }

            $sizes[] = ['row' => $line, 'sku' => $sku, 'size_ml' => $size, 'price' => $price, 'compare_at_price' => $compare, 'stock' => $stock, 'variant' => $variant];
        }

        return $sizes;
    }

    /**
     * @param  array<string, string>  $values
     */
    private function requireColumns(int $row, array $values): void
    {
        foreach (CatalogSheet::COLUMNS as $key => [, , $required]) {
            if ($required && trim($values[$key] ?? '') === '' && ! in_array($key, self::PRODUCT_COLUMNS, true)) {
                $this->error($row, 'import.required', ['column' => $this->title($key)]);
            }
        }
    }

    /**
     * @param  array{ar: string, en: string}  $names
     */
    private function brand(array $names, int $row): ?Brand
    {
        if ($names['ar'] === '' || $names['en'] === '') {
            $this->error($row, 'import.required', ['column' => $this->title($names['ar'] === '' ? 'brand_ar' : 'brand_en')]);

            return null;
        }

        $slug = Str::slug($names['en']);
        $brand = Brand::query()->where('slug', $slug)->first()
            ?? Brand::query()->whereRaw("lower(name->>'en') = ?", [mb_strtolower($names['en'])])->first();

        if ($brand !== null && mb_strtolower((string) $brand->getTranslation('name', 'en')) !== mb_strtolower($names['en'])) {
            $this->error($row, 'import.brand_conflict', ['brand' => $names['en'], 'existing' => $brand->getTranslation('name', 'en')]);
        }

        return $brand;
    }

    /**
     * @return list<int>
     */
    private function categories(string $value, int $row): array
    {
        $ids = [];

        foreach ($this->list($value) as $name) {
            $wanted = ArabicNormalizer::normalize(mb_strtolower($name));
            $category = Category::query()->get()->first(fn (Category $category): bool => in_array($wanted, [
                ArabicNormalizer::normalize(mb_strtolower((string) $category->getTranslation('name', 'ar', false))),
                ArabicNormalizer::normalize(mb_strtolower((string) $category->getTranslation('name', 'en', false))),
                $category->slug,
            ], true));

            $category === null
                ? $this->error($row, 'import.category', ['value' => $name])
                : $ids[] = $category->id;
        }

        return array_values(array_unique($ids));
    }

    /**
     * @return list<string> absolute paths, in the sheet's order (the first is the main photo)
     */
    private function images(string $value, int $row, ?string $dir, ?Product $product, bool $replace): array
    {
        $names = $this->list($value);

        if ($names === []) {
            return [];
        }

        if ($dir === null) {
            $this->warning($row, 'import.images_skipped');

            return [];
        }

        if ($product !== null && ! $replace && $product->getMedia('gallery')->isNotEmpty()) {
            $this->warning($row, 'import.ok.images_kept');

            return [];
        }

        $paths = [];

        foreach ($names as $name) {
            $path = rtrim($dir, '/').'/'.basename($name);

            if (! is_file($path)) {
                $this->error($row, 'import.image_missing', ['file' => $name]);

                continue;
            }

            if (! in_array(strtolower(pathinfo($path, PATHINFO_EXTENSION)), ['jpg', 'jpeg', 'png', 'webp', 'avif'], true)) {
                $this->error($row, 'import.image_type', ['file' => $name]);

                continue;
            }

            if (filesize($path) > self::MAX_IMAGE_BYTES) {
                $this->error($row, 'import.image_size', ['file' => $name]);

                continue;
            }

            $dimensions = @getimagesize($path);

            if ($dimensions === false) {
                $this->error($row, 'import.image_unreadable', ['file' => $name]);

                continue;
            }

            [$width, $height] = $dimensions;

            if (max($width, $height) < self::MIN_IMAGE_SIDE) {
                $this->error($row, 'import.image_tiny', ['file' => $name, 'width' => $width, 'height' => $height]);

                continue;
            }

            if (max($width, $height) < self::GOOD_IMAGE_SIDE) {
                $this->warning($row, 'import.image_small', ['file' => $name, 'width' => $width, 'height' => $height]);
            }

            $paths[] = $path;
        }

        return $paths;
    }

    /** Whole IQD amounts and counts: Arabic-Indic digits, thousands separators and «دينار» are fine. */
    private function integer(int $row, string $column, string $value, int $min, int $max): ?int
    {
        if (trim($value) === '') {
            $this->error($row, 'import.required', ['column' => $this->title($column)]);

            return null;
        }

        $number = self::normaliseNumber($value);

        if ($number === null) {
            $this->error($row, 'import.integer', ['column' => $this->title($column), 'value' => $value]);

            return null;
        }

        if ($number < $min || $number > $max) {
            $this->error($row, 'import.range', ['column' => $this->title($column), 'min' => $min, 'max' => number_format($max)]);

            return null;
        }

        return $number;
    }

    public static function normaliseNumber(string $value): ?int
    {
        $value = strtr(trim($value), [
            '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
            '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
            '٫' => '.', '٬' => ',',
        ]);
        $value = (string) preg_replace('/(دينار|د\.ع|ع\.د|IQD|ml|مل)/iu', '', $value);
        $value = (string) preg_replace('/[\s,\'’]/u', '', $value);

        // 25.000 written with dots as thousands separators
        if (preg_match('/^\d{1,3}(\.\d{3})+$/', $value)) {
            $value = str_replace('.', '', $value);
        }

        return preg_match('/^\d{1,13}$/', $value) ? (int) $value : null;
    }

    private function yesNo(string $value): ?bool
    {
        $value = ArabicNormalizer::normalize(mb_strtolower(trim($value)));

        return match (true) {
            in_array($value, ['نعم', 'ايوه', 'yes', 'y', '1', 'true', '✓', 'صح'], true) => true,
            in_array($value, ['لا', 'no', 'n', '0', 'false', '✗', 'خطا'], true) => false,
            default => null,
        };
    }

    private function gender(string $value): ?Gender
    {
        return $this->enumFrom(Gender::cases(), 'Gender', $value, [
            'رجال' => Gender::Men, 'رجالي' => Gender::Men, 'male' => Gender::Men, 'man' => Gender::Men,
            'نسائي' => Gender::Women, 'نساء' => Gender::Women, 'female' => Gender::Women, 'woman' => Gender::Women,
            'للجنسين' => Gender::Unisex, 'جنسين' => Gender::Unisex, 'يونيسكس' => Gender::Unisex,
        ]);
    }

    private function concentration(string $value): ?Concentration
    {
        return $this->enumFrom(Concentration::cases(), 'Concentration', $value, [
            'eau de parfum' => Concentration::Edp, 'او دي بارفان' => Concentration::Edp, 'او دو برفان' => Concentration::Edp,
            'eau de toilette' => Concentration::Edt, 'او دي تواليت' => Concentration::Edt,
            'eau de cologne' => Concentration::Edc, 'كولونيا' => Concentration::Edc,
            'extrait de parfum' => Concentration::Extrait, 'اكستريت' => Concentration::Extrait,
            'perfume oil' => Concentration::Oil, 'زيت' => Concentration::Oil, 'دهن' => Concentration::Oil, 'دهن عود' => Concentration::Oil,
            'برفان' => Concentration::Parfum, 'perfume' => Concentration::Parfum,
        ]);
    }

    /**
     * Accepts the case value (edp), the panel's Arabic or English label, or a known alias.
     *
     * @template T of \BackedEnum
     *
     * @param  list<T>  $cases
     * @param  array<string, T>  $aliases
     * @return T|null
     */
    private function enumFrom(array $cases, string $labels, string $value, array $aliases): ?\BackedEnum
    {
        $wanted = ArabicNormalizer::normalize(mb_strtolower(trim($value)));
        $known = [];

        foreach ($cases as $case) {
            $known[(string) $case->value] = $case;

            foreach (['ar', 'en'] as $locale) {
                $label = trans("admin.enums.{$labels}.{$case->value}", [], $locale);
                $known[ArabicNormalizer::normalize(mb_strtolower(is_string($label) ? $label : ''))] = $case;
            }
        }

        foreach ($aliases as $alias => $case) {
            $known[ArabicNormalizer::normalize(mb_strtolower($alias))] = $case;
        }

        return $known[$wanted] ?? null;
    }

    /**
     * @return list<string>
     */
    private function list(string $value): array
    {
        return array_values(array_filter(array_map('trim', preg_split('/[،,؛;\n]+/u', $value) ?: []), fn (string $item): bool => $item !== ''));
    }

    private function title(string $column): string
    {
        return CatalogSheet::COLUMNS[$column][app()->getLocale() === 'ar' ? 0 : 1] ?? $column;
    }

    /**
     * @param  array<string, string|int>  $replace
     */
    private function error(int $row, string $key, array $replace = []): void
    {
        $this->messages[] = ['row' => $row, 'level' => 'error', 'text' => (string) __($key, $replace)];
    }

    /**
     * @param  array<string, string|int>  $replace
     */
    private function warning(int $row, string $key, array $replace = []): void
    {
        $this->messages[] = ['row' => $row, 'level' => 'warning', 'text' => (string) __($key, $replace)];
    }

    /**
     * @param  array<string, string|int>  $replace
     */
    private function ok(int $row, string $key, array $replace = []): void
    {
        $this->messages[] = ['row' => $row, 'level' => 'ok', 'text' => (string) __($key, $replace)];
    }
}
