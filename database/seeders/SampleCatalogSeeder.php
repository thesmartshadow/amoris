<?php

namespace Database\Seeders;

use App\Domain\Catalog\StockLedger;
use App\Enums\Concentration;
use App\Enums\Gender;
use App\Enums\HomeSectionType;
use App\Enums\StockMovementReason;
use App\Models\Brand;
use App\Models\Category;
use App\Models\HomeSection;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Support\Preview;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Development sample catalog (local and the client preview only: refuses anything else): the AMORIS house line plus five fictional
 * houses, 30 products over men / women / unisex with 1–3 sizes, some discounted, some sold out,
 * notes on some. AMORIS notes are lab placeholders until the client's data sheet arrives.
 * Opening stock is booked through the StockLedger so Σ movements = stock.
 */
class SampleCatalogSeeder extends Seeder
{
    /** @var array<string, array{ar: string, en: string, house: bool, base_price: int}> */
    private const array BRANDS = [
        'amoris' => ['ar' => 'أموريس', 'en' => 'AMORIS', 'house' => true, 'base_price' => 45_000],
        'dar-al-oud' => ['ar' => 'دار العود', 'en' => 'Dar Al Oud', 'house' => false, 'base_price' => 40_000],
        'maison-lune' => ['ar' => 'ميزون لون', 'en' => 'Maison Lune', 'house' => false, 'base_price' => 55_000],
        'saffron-and-co' => ['ar' => 'زعفران وشركاه', 'en' => 'Saffron & Co', 'house' => false, 'base_price' => 35_000],
        'noor-parfums' => ['ar' => 'نور للعطور', 'en' => 'Noor Parfums', 'house' => false, 'base_price' => 25_000],
        'atelier-cedre' => ['ar' => 'أتيليه سيدر', 'en' => 'Atelier Cedre', 'house' => false, 'base_price' => 65_000],
    ];

    /** @var list<array{0: string, 1: string, 2: string, 3: Gender}> brand, English, Arabic, gender */
    private const array PRODUCTS = [
        ['amoris', 'AMORIS Homme', 'أموريس للرجال', Gender::Men],
        ['amoris', 'AMORIS Femme', 'أموريس للنساء', Gender::Women],
        ['dar-al-oud', 'Royal Oud', 'عود ملكي', Gender::Unisex],
        ['dar-al-oud', 'Amber Nights', 'ليالي العنبر', Gender::Men],
        ['dar-al-oud', 'Taif Rose', 'ورد الطائف', Gender::Women],
        ['dar-al-oud', 'White Musk', 'مسك أبيض', Gender::Unisex],
        ['dar-al-oud', 'Desert Dusk', 'غسق الصحراء', Gender::Men],
        ['dar-al-oud', 'Oud and Rose', 'عود وورد', Gender::Women],
        ['maison-lune', 'Lune Blanche', 'القمر الأبيض', Gender::Women],
        ['maison-lune', 'Velvet Iris', 'سوسن مخملي', Gender::Women],
        ['maison-lune', 'Midnight Vetiver', 'نجيل منتصف الليل', Gender::Men],
        ['maison-lune', 'Silk Neroli', 'نيرولي حريري', Gender::Unisex],
        ['maison-lune', 'Pearl Blossom', 'زهرة اللؤلؤ', Gender::Women],
        ['saffron-and-co', 'Saffron Leather', 'جلد وزعفران', Gender::Men],
        ['saffron-and-co', 'Saffron Rose', 'زعفران وورد', Gender::Women],
        ['saffron-and-co', 'Golden Saffron', 'الزعفران الذهبي', Gender::Unisex],
        ['saffron-and-co', 'Spiced Tobacco', 'تبغ متبّل', Gender::Men],
        ['saffron-and-co', 'Cardamom Coffee', 'قهوة بالهيل', Gender::Unisex],
        ['noor-parfums', 'Morning Light', 'نور الصباح', Gender::Women],
        ['noor-parfums', 'Blue Horizon', 'الأفق الأزرق', Gender::Men],
        ['noor-parfums', 'Citrus Breeze', 'نسيم الحمضيات', Gender::Unisex],
        ['noor-parfums', 'Jasmine Veil', 'وشاح الياسمين', Gender::Women],
        ['noor-parfums', 'Cedar Mist', 'ضباب الأرز', Gender::Men],
        ['noor-parfums', 'Amber Glow', 'وهج العنبر', Gender::Women],
        ['atelier-cedre', 'Cedre Noir', 'الأرز الأسود', Gender::Men],
        ['atelier-cedre', 'Fig Garden', 'حديقة التين', Gender::Unisex],
        ['atelier-cedre', 'Tuberose Satin', 'مسك الروم الساتان', Gender::Women],
        ['atelier-cedre', 'Bergamot Club', 'نادي البرغموت', Gender::Men],
        ['atelier-cedre', 'Vanilla Smoke', 'دخان الفانيليا', Gender::Unisex],
        ['atelier-cedre', 'Lavender Field', 'حقل الخزامى', Gender::Men],
    ];

    /** @var array<string, array{top: array{ar: list<string>, en: list<string>}, heart: array{ar: list<string>, en: list<string>}, base: array{ar: list<string>, en: list<string>}, family: array{ar: string, en: string}}> */
    private const array NOTES = [
        'men' => [
            'top' => ['ar' => ['برغموت', 'فلفل وردي'], 'en' => ['Bergamot', 'Pink pepper']],
            'heart' => ['ar' => ['خزامى', 'جلد'], 'en' => ['Lavender', 'Leather']],
            'base' => ['ar' => ['عود', 'عنبر'], 'en' => ['Oud', 'Amber']],
            'family' => ['ar' => 'خشبية', 'en' => 'Woody'],
        ],
        'women' => [
            'top' => ['ar' => ['كمثرى', 'ليتشي'], 'en' => ['Pear', 'Lychee']],
            'heart' => ['ar' => ['ورد', 'ياسمين'], 'en' => ['Rose', 'Jasmine']],
            'base' => ['ar' => ['مسك', 'فانيليا'], 'en' => ['Musk', 'Vanilla']],
            'family' => ['ar' => 'زهرية', 'en' => 'Floral'],
        ],
        'unisex' => [
            'top' => ['ar' => ['زعفران', 'هيل'], 'en' => ['Saffron', 'Cardamom']],
            'heart' => ['ar' => ['بخور', 'ورد'], 'en' => ['Incense', 'Rose']],
            'base' => ['ar' => ['عود', 'صندل'], 'en' => ['Oud', 'Sandalwood']],
            'family' => ['ar' => 'شرقية', 'en' => 'Oriental'],
        ],
    ];

    /** @var list<list<int>> sizes per product, cycled */
    private const array SIZE_SETS = [[50], [50, 100], [30, 50, 100]];

    public function run(StockLedger $ledger): void
    {
        // Demo data never reaches a real database (P04 owner decision): local only, and the client
        // preview (demo data by definition, reset daily; never in production).
        if (! Preview::allowsDemoData()) {
            throw new RuntimeException('SampleCatalogSeeder runs in the local environment only (or the client preview).');
        }

        DB::transaction(function () use ($ledger): void {
            $brands = $this->seedBrands();
            $oud = Category::query()->firstOrCreate(['slug' => 'oud'], ['name' => ['ar' => 'عود', 'en' => 'Oud'], 'is_active' => true, 'sort' => 0]);

            foreach (self::PRODUCTS as $index => [$brandSlug, $english, $arabic, $gender]) {
                $product = $this->seedProduct($index, $brands[$brandSlug], $english, $arabic, $gender);

                if (str_contains(Str::lower($english), 'oud')) {
                    $product->categories()->syncWithoutDetaching([$oud->id]);
                }

                $this->seedVariants($ledger, $index, $product, $brands[$brandSlug], $brandSlug);
            }

            $this->wireNightScenes();
        });
    }

    /**
     * @return array<string, Brand>
     */
    private function seedBrands(): array
    {
        $brands = [];
        $sort = 0;

        foreach (self::BRANDS as $slug => $brand) {
            $brands[$slug] = Brand::query()->firstOrCreate(['slug' => $slug], [
                'name' => ['ar' => $brand['ar'], 'en' => $brand['en']],
                'is_house' => $brand['house'],
                'is_active' => true,
                'sort' => $sort++,
            ]);
        }

        return $brands;
    }

    private function seedProduct(int $index, Brand $brand, string $english, string $arabic, Gender $gender): Product
    {
        $notes = $brand->is_house || $index % 3 === 0 ? self::NOTES[$gender->value] : null;

        return Product::query()->firstOrCreate(['slug' => Str::slug($english)], [
            'brand_id' => $brand->id,
            'name' => ['ar' => $arabic, 'en' => $english],
            'description' => [
                'ar' => "{$arabic} من {$brand->getTranslation('name', 'ar')}: نص تجريبي يُستبدل ببيانات العميل.",
                'en' => "{$english} by {$brand->getTranslation('name', 'en')}: sample text, replaced by the client's data.",
            ],
            'gender' => $gender,
            'concentration' => $brand->is_house ? Concentration::Edp : [Concentration::Edp, Concentration::Parfum, Concentration::Edt][$index % 3],
            'fragrance_family' => $notes['family'] ?? null,
            'notes_top' => $notes['top'] ?? null,
            'notes_heart' => $notes['heart'] ?? null,
            'notes_base' => $notes['base'] ?? null,
            'is_active' => true,
            'is_bestseller' => $index % 4 === 1,
            'is_exclusive' => $brand->is_house || $index % 6 === 2,
            'is_new' => $index % 5 === 3,
            'is_featured' => $brand->is_house,
        ]);
    }

    /**
     * Every 4th product is discounted, every 7th sold out.
     */
    private function seedVariants(StockLedger $ledger, int $index, Product $product, Brand $brand, string $brandSlug): void
    {
        if ($product->variants()->exists()) {
            return;
        }

        $sizes = $brand->is_house ? [50] : self::SIZE_SETS[$index % 3];
        $soldOut = $index % 7 === 6;

        foreach ($sizes as $sort => $size) {
            $price = (int) (round(self::BRANDS[$brandSlug]['base_price'] * ($size / 50) ** 0.8 / 1000) * 1000);

            $variant = ProductVariant::query()->create([
                'product_id' => $product->id,
                'size_ml' => $size,
                'sku' => Str::upper(Str::limit(Str::slug($product->slug, ''), 12, '')).'-'.$size,
                'price' => $price,
                'compare_at_price' => $index % 4 === 0 && $sort === 0 ? $price + (int) (round($price * 0.25 / 1000) * 1000) : null,
                'is_active' => true,
                'sort' => $sort,
            ]);

            $stock = $soldOut ? 0 : ($index * 3 + $sort * 5) % 13;

            if ($stock > 0) {
                $ledger->adjust($variant, $stock, StockMovementReason::Import, note: 'sample opening stock');
            }
        }
    }

    /**
     * The AMORIS Collection (S4) shows the house men + women bottles; the notes story (S3) reads
     * their notes.
     */
    private function wireNightScenes(): void
    {
        $house = Product::query()->whereHas('brand', fn ($query) => $query->where('is_house', true))->get()->keyBy(fn (Product $product) => $product->gender->value);

        $collection = HomeSection::query()->where('type', HomeSectionType::NightCollection)->first();
        $collection?->products()->sync(collect(['men', 'women'])
            ->filter(fn (string $gender) => $house->has($gender))
            ->mapWithKeys(fn (string $gender, int $sort) => [$house[$gender]->id => ['sort' => $sort]])
            ->all());

        $story = HomeSection::query()->where('type', HomeSectionType::NightStory)->first();
        $story?->update(['settings' => [
            ...$story->settings,
            'story_products' => ['men' => $house->get('men')?->id, 'women' => $house->get('women')?->id],
        ]]);
    }
}
