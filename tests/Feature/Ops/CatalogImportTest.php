<?php

use App\Domain\Catalog\Import\CatalogImportPlanner;
use App\Domain\Catalog\Import\CatalogSheet;
use App\Enums\Concentration;
use App\Enums\Gender;
use App\Enums\StockMovementReason;
use App\Models\Brand;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Illuminate\Support\Facades\Storage;
use OpenSpout\Reader\XLSX\Reader;

// P10a: amoris:import-products — the client's sheet (docs/client/amoris-catalog-template.xlsx),
// row = size, perfume = "Perfume ID" (slug), size = SKU; dry run first with a row-by-row Arabic
// report; nothing is written while any row has an error; re-importing changes nothing.

const TEMPLATE = 'docs/client/amoris-catalog-template.xlsx';

/**
 * A CSV with the template's Arabic titles and the given rows (keys = CatalogSheet column keys).
 *
 * @param  list<array<string, string|int>>  $rows
 */
function catalogCsv(array $rows): string
{
    $path = tempnam(sys_get_temp_dir(), 'catalog').'.csv';
    $out = fopen($path, 'wb');
    fputcsv($out, array_map(fn (array $c): string => $c[0], CatalogSheet::COLUMNS), escape: '');

    foreach ($rows as $row) {
        fputcsv($out, array_map(fn (string $key): string => (string) ($row[$key] ?? ''), array_keys(CatalogSheet::COLUMNS)), escape: '');
    }

    fclose($out);

    return $path;
}

/** @return array<string, string|int> */
function catalogRow(array $overrides = []): array
{
    return [
        'slug' => 'oud-royal-edp', 'brand_ar' => 'أموريس', 'brand_en' => 'AMORIS', 'name_ar' => 'عود ملكي', 'name_en' => 'Royal Oud',
        'gender' => 'رجالي', 'concentration' => 'أو دو بارفان', 'size_ml' => 50, 'sku' => 'AMR-OUD-50', 'price' => '45,000', 'stock' => 10,
        'top_ar' => 'زعفران، ورد', 'top_en' => 'Saffron, Rose',
        ...$overrides,
    ];
}

/** @return list<array{row: int, level: string, text: string}> */
function planFor(string $file, ?string $images = null, bool $updateStock = false): array
{
    app()->setLocale('ar');
    $read = app(CatalogSheet::class)->read($file);

    return app(CatalogImportPlanner::class)->plan($read['rows'], $images, $updateStock)['messages'];
}

function errorsOf(array $messages): array
{
    return array_values(array_map(fn (array $m): string => $m['row'].': '.$m['text'], array_filter($messages, fn (array $m): bool => $m['level'] === 'error')));
}

beforeEach(function () {
    Storage::fake('media');
    Storage::fake('public');
});

test('the client template matches the importer: titles, drop-down lists, number rules, clean examples', function () {
    $path = base_path(TEMPLATE);
    expect(is_file($path))->toBeTrue();

    $sheet = app(CatalogSheet::class);
    expect($sheet->read($path)['missing'])->toBe([])
        ->and($sheet->read($path)['rows'])->toBe([]); // the data sheet ships empty

    // titles: every column, in order, required ones starred
    $zip = new ZipArchive;
    $zip->open($path);
    $workbook = $zip->getFromName('xl/workbook.xml');
    expect($workbook)->toContain('name="المنتجات"')->toContain('name="أمثلة"')->toContain('name="القوائم"');
    $data = html_entity_decode((string) $zip->getFromName('xl/worksheets/sheet2.xml'), ENT_XML1);
    $zip->close();

    $reader = new Reader;
    $reader->open($path);
    $titles = [];
    foreach ($reader->getSheetIterator() as $candidate) {
        if ($candidate->getName() === CatalogSheet::SHEET) {
            foreach ($candidate->getRowIterator() as $row) {
                $titles = array_map(fn ($cell): string => (string) $cell->getValue(), $row->getCells());

                break;
            }
        }
    }
    $reader->close();

    expect($titles)->toBe(array_values(array_map(fn (array $c): string => $c[2] ? "{$c[0]} *" : $c[0], CatalogSheet::COLUMNS)));

    // drop-downs and whole-number rules on the data sheet
    expect($data)->toContain('<dataValidation')
        ->toContain("<formula1>'القوائم'!\$A\$2:\$A\$4</formula1>")
        ->toContain('type="whole"')
        ->toContain('type="textLength"');

    // every drop-down value is accepted by the importer
    $read = $sheet->read($path, 'أمثلة');
    expect($read['rows'])->toHaveCount(3);
    $template = app(CatalogImportPlanner::class)->plan($read['rows'], null);
    expect(errorsOf($template['messages']))->toBe([]);

    foreach (['رجالي' => Gender::Men, 'نسائي' => Gender::Women, 'للجنسين' => Gender::Unisex] as $label => $gender) {
        $plan = app(CatalogImportPlanner::class)->plan([['row' => 2, 'values' => [...catalogRow(), 'gender' => $label, 'price' => '45000', 'size_ml' => '50', 'stock' => '1']]], null);
        expect($plan['products'][0]['attributes']['gender'])->toBe($gender);
    }

    foreach (['أو دو بارفان' => Concentration::Edp, 'بارفان' => Concentration::Parfum, 'إكستريه' => Concentration::Extrait, 'أو دو تواليت' => Concentration::Edt, 'أو دو كولونيا' => Concentration::Edc, 'زيت عطري' => Concentration::Oil, 'أخرى' => Concentration::Other] as $label => $concentration) {
        $plan = app(CatalogImportPlanner::class)->plan([['row' => 2, 'values' => [...catalogRow(), 'concentration' => $label, 'price' => '45000', 'size_ml' => '50', 'stock' => '1']]], null);
        expect($plan['products'][0]['attributes']['concentration'])->toBe($concentration);
    }
});

test('a dry run reports every problem row by row, in Arabic, and writes nothing', function () {
    $file = catalogCsv([
        catalogRow(),
        catalogRow(['sku' => 'AMR-OUD-50', 'size_ml' => 100]),                       // 3: duplicate SKU
        catalogRow(['sku' => 'AMR OUD 75', 'size_ml' => 75]),                         // 4: SKU with spaces
        catalogRow(['sku' => 'AMR-OUD-30', 'size_ml' => 30, 'price' => '25000.5']),  // 5: fraction
        catalogRow(['slug' => 'rose', 'sku' => 'R-1', 'gender' => 'أطفال', 'name_en' => '']), // 6: gender, name
        catalogRow(['slug' => 'oud-royal-edp', 'sku' => 'AMR-OUD-200', 'size_ml' => 200, 'name_ar' => 'اسم آخر']), // 7: conflict
        catalogRow(['slug' => 'Bad Slug', 'sku' => 'B-1']),                           // 8: slug
        catalogRow(['slug' => 'musk', 'sku' => 'M-1', 'price' => '10000', 'compare_at_price' => '9000']), // 9: compare
    ]);

    $this->artisan('amoris:import-products', ['file' => $file, '--dry-run' => true])->assertFailed();
    expect(Product::query()->count())->toBe(0)->and(ProductVariant::query()->count())->toBe(0);

    $errors = errorsOf(planFor($file));
    expect(implode("\n", $errors))
        ->toContain('3: رمز الحجم «AMR-OUD-50» مكرر في الملف (السطر 2)')
        ->toContain('4: «رمز الحجم SKU» بأحرف إنجليزية')
        ->toContain('5: «السعر (دينار)» يجب أن يكون رقماً صحيحاً')
        ->toContain('6: «لمن» يُكتب: رجالي أو نسائي أو للجنسين')
        ->toContain('6: العمود «اسم العطر بالإنجليزية» مطلوب')
        ->toContain('7: «اسم العطر بالعربية» مختلف عن السطر 2')
        ->toContain('8: «معرّف العطر» بأحرف إنجليزية صغيرة')
        ->toContain('9: «السعر قبل الخصم» يجب أن يكون أكبر من السعر');
});

test('Arabic-Indic digits, thousands separators and «دينار» are read as whole IQD', function (string $written, ?int $read) {
    expect(CatalogImportPlanner::normaliseNumber($written))->toBe($read);
})->with([
    ['٤٥٠٠٠', 45000], ['45,000', 45000], ['٤٥٬٠٠٠', 45000], ['45.000', 45000], ['45000 دينار', 45000],
    ['45 000', 45000], ['25000.5', null], ['٢٥٫٥', null], ['abc', null], ['-5', null],
]);

test('import: perfumes, sizes, brands and opening stock through the ledger; re-importing changes nothing', function () {
    $file = catalogCsv([
        catalogRow(),
        catalogRow(['sku' => 'AMR-OUD-100', 'size_ml' => 100, 'price' => '٧٥٠٠٠', 'compare_at_price' => '85000', 'stock' => 4]),
        catalogRow(['slug' => 'velvet-rose', 'brand_ar' => 'دار الورد', 'brand_en' => 'Maison Rose', 'name_ar' => 'الوردة', 'name_en' => 'Rose', 'gender' => 'نسائي', 'concentration' => 'EDT', 'sku' => 'MR-ROSE-30', 'size_ml' => 30, 'price' => 28000, 'stock' => 0]),
    ]);

    $this->artisan('amoris:import-products', ['file' => $file])->assertSuccessful();

    $oud = Product::query()->where('slug', 'oud-royal-edp')->firstOrFail();
    expect(Product::query()->count())->toBe(2)
        ->and(Brand::query()->pluck('slug')->sort()->values()->all())->toBe(['amoris', 'maison-rose'])
        ->and($oud->getTranslation('name', 'ar'))->toBe('عود ملكي')
        ->and($oud->gender)->toBe(Gender::Men)
        ->and($oud->is_active)->toBeTrue()
        ->and($oud->notes('top', 'en'))->toBe(['Saffron', 'Rose'])
        ->and($oud->refresh()->price_from)->toBe(45000)
        ->and(ProductVariant::query()->where('sku', 'AMR-OUD-100')->first()->only(['price', 'compare_at_price', 'stock']))->toBe(['price' => 75000, 'compare_at_price' => 85000, 'stock' => 4])
        ->and(StockMovement::query()->where('reason', StockMovementReason::Import)->count())->toBe(2); // the 0-stock size books nothing

    $snapshot = fn (): array => [Product::query()->count(), ProductVariant::query()->orderBy('id')->get(['sku', 'price', 'stock'])->toArray(), StockMovement::query()->count(), Brand::query()->count()];
    $before = $snapshot();
    $this->artisan('amoris:import-products', ['file' => $file])->assertSuccessful();
    expect($snapshot())->toBe($before);

    // the search finds an imported perfume by its Arabic name
    expect(Product::query()->where('search_text', 'like', '%عود%')->exists())->toBeTrue();
});

test('prices update on re-import; stock changes only with --update-stock, through the ledger', function () {
    $this->artisan('amoris:import-products', ['file' => catalogCsv([catalogRow()])])->assertSuccessful();
    $variant = ProductVariant::query()->where('sku', 'AMR-OUD-50')->firstOrFail();

    $changed = catalogCsv([catalogRow(['price' => 47000, 'stock' => 3])]);
    $this->artisan('amoris:import-products', ['file' => $changed])->assertSuccessful();
    expect($variant->refresh()->only(['price', 'stock']))->toBe(['price' => 47000, 'stock' => 10]);

    $this->artisan('amoris:import-products', ['file' => $changed, '--update-stock' => true])->assertSuccessful();
    expect($variant->refresh()->stock)->toBe(3)
        ->and(StockMovement::query()->where('variant_id', $variant->id)->orderByDesc('id')->value('delta'))->toBe(-7);
});

test('nothing is written while any row has an error, and an SKU of another perfume is refused', function () {
    $this->artisan('amoris:import-products', ['file' => catalogCsv([catalogRow()])])->assertSuccessful();

    $file = catalogCsv([
        catalogRow(['slug' => 'new-one', 'sku' => 'NEW-1', 'name_ar' => 'جديد', 'name_en' => 'New']),
        catalogRow(['slug' => 'other', 'sku' => 'AMR-OUD-50', 'name_ar' => 'آخر', 'name_en' => 'Other']),
    ]);

    $this->artisan('amoris:import-products', ['file' => $file])->assertFailed();
    expect(Product::query()->where('slug', 'new-one')->exists())->toBeFalse()
        ->and(implode("\n", errorsOf(planFor($file))))->toContain('3: رمز الحجم «AMR-OUD-50» مستعمل في المتجر لعطر آخر («oud-royal-edp»)');
});

test('photos come from the images folder: checked, added once, small ones flagged', function () {
    $dir = sys_get_temp_dir().'/amoris-import-'.uniqid();
    mkdir($dir);
    foreach (['big.jpg' => 1700, 'second.jpg' => 1700, 'small.jpg' => 1000, 'tiny.jpg' => 500] as $name => $side) {
        $image = imagecreatetruecolor($side, $side);
        imagejpeg($image, "{$dir}/{$name}");
    }

    $missing = catalogCsv([catalogRow(['images' => 'big.jpg، nope.jpg، tiny.jpg'])]);
    expect(implode("\n", errorsOf(planFor($missing, $dir))))
        ->toContain('الصورة «nope.jpg» غير موجودة')
        ->toContain('الصورة «tiny.jpg» صغيرة جداً');

    $file = catalogCsv([catalogRow(['images' => 'big.jpg، second.jpg، small.jpg'])]);
    $messages = planFor($file, $dir);
    expect(errorsOf($messages))->toBe([])
        ->and(collect($messages)->where('level', 'warning')->pluck('text')->implode("\n"))->toContain('الصورة «small.jpg» صغيرة');

    $this->artisan('amoris:import-products', ['file' => $file, '--images' => $dir])->assertSuccessful();
    $product = Product::query()->where('slug', 'oud-royal-edp')->firstOrFail();
    expect($product->getMedia('gallery'))->toHaveCount(3)
        ->and($product->getMedia('gallery')->first()->file_name)->toBe('big.jpg');

    // again: the perfume has photos, nothing is added twice
    $this->artisan('amoris:import-products', ['file' => $file, '--images' => $dir])->assertSuccessful();
    expect($product->refresh()->getMedia('gallery'))->toHaveCount(3);
});

test('the report can be written to a CSV for the client (UTF-8 with BOM)', function () {
    $report = tempnam(sys_get_temp_dir(), 'report').'.csv';

    $this->artisan('amoris:import-products', ['file' => catalogCsv([catalogRow(['price' => 'غال'])]), '--dry-run' => true, '--report' => $report])->assertFailed();

    expect(file_get_contents($report))->toStartWith("\u{FEFF}")->toContain('«السعر (دينار)» يجب أن يكون رقماً صحيحاً');
});
