<?php

use App\Enums\ArabicDigits;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\Locale;
use App\Enums\MotionLevel;
use App\Enums\StockDeductionMode;
use App\Listeners\AuditSettingsChanges;
use App\Models\Admin;
use App\Models\SettingsAudit;
use App\Settings\AccountSettings;
use App\Settings\CatalogSettings;
use App\Settings\CommerceSettings;
use App\Settings\ContentSettings;
use App\Settings\DeliverySettings;
use App\Settings\DisplaySettings;
use App\Settings\ExperienceSettings;
use App\Settings\OrderSettings;
use App\Settings\PolicySettings;
use App\Settings\SeoSettings;
use App\Settings\StoreSettings;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Spatie\LaravelSettings\Events\SavingSettings;
use Spatie\LaravelSettings\Events\SettingsSaved;
use Spatie\LaravelSettings\Settings;

/**
 * @template T of Settings
 *
 * @param  class-string<T>  $class
 * @return T
 */
function freshSettings(string $class): Settings
{
    app()->forgetInstance($class);
    app()->forgetScopedInstances();

    return app($class);
}

test('every behaviour setting starts at its DOMAIN.md §8–§9 default', function (string $class, array $expected) {
    $settings = freshSettings($class)->toArray();

    expect(array_intersect_key($settings, $expected))->toEqual($expected);
})->with([
    'commerce' => [CommerceSettings::class, ['stock_deduction' => StockDeductionMode::OnPlace, 'max_qty_per_line' => 10, 'low_stock_threshold' => 3]],
    'delivery' => [DeliverySettings::class, ['fee_mode' => DeliveryFeeMode::PerGovernorate, 'flat_fee' => null]],
    'orders' => [OrderSettings::class, ['number_prefix' => 'AM', 'include_year' => true, 'padding' => 6, 'customer_cancel_until' => CancelPolicy::New, 'send_customer_email' => true]],
    'accounts' => [AccountSettings::class, ['require_verified_email' => false]],
    'catalog' => [CatalogSettings::class, ['show_out_of_stock' => true, 'out_of_stock_last' => true, 'similar_products_count' => 8]],
    'display' => [DisplaySettings::class, ['default_locale' => Locale::Ar, 'arabic_digits' => ArabicDigits::Latin, 'currency_label' => ['ar' => 'د.ع', 'en' => 'IQD']]],
    'experience' => [ExperienceSettings::class, ['enable_3d_hero' => true, 'enable_intro_animation' => true, 'motion_level' => MotionLevel::Full]],
    'content' => [ContentSettings::class, ['announcement' => ['active' => false, 'text' => ['ar' => '', 'en' => ''], 'link' => null, 'color' => 'navy']]],
    'store' => [StoreSettings::class, ['phones' => ['07726230304', '07823111800'], 'map_url' => null]],
    'policies' => [PolicySettings::class, ['exchange' => ['ar' => '', 'en' => ''], 'privacy' => ['ar' => '', 'en' => '']]],
    'seo' => [SeoSettings::class, ['og_image_path' => null]],
]);

test('every group has its texts in both languages', function (string $class, string $key) {
    $value = freshSettings($class)->toArray()[$key];

    expect($value)->toHaveKeys(['ar', 'en']);
})->with([
    [DeliverySettings::class, 'checkout_note'],
    [StoreSettings::class, 'name'],
    [StoreSettings::class, 'address'],
    [SeoSettings::class, 'default_title'],
    [SeoSettings::class, 'default_description'],
]);

it('serves reads from the cache until the group is saved', function () {
    expect(freshSettings(CommerceSettings::class)->max_qty_per_line)->toBe(10);

    DB::table('settings')->where(['group' => 'commerce', 'name' => 'max_qty_per_line'])->update(['payload' => json_encode(25)]);
    expect(freshSettings(CommerceSettings::class)->max_qty_per_line)->toBe(10);

    $settings = freshSettings(CommerceSettings::class);
    $settings->max_qty_per_line = 12;
    $settings->save();

    expect(freshSettings(CommerceSettings::class)->max_qty_per_line)->toBe(12);
});

it('audits each changed key with the admin, old and new value', function () {
    $admin = Admin::factory()->create();
    $this->actingAs($admin, 'admin');

    $settings = app(CommerceSettings::class);
    $settings->stock_deduction = StockDeductionMode::OnConfirm;
    $settings->max_qty_per_line = 5;
    $settings->save();

    $audits = SettingsAudit::query()->orderBy('name')->get();

    expect($audits)->toHaveCount(2)
        ->and($audits->map->only(['group', 'name', 'old_value', 'new_value', 'admin_id'])->all())->toBe([
            ['group' => 'commerce', 'name' => 'max_qty_per_line', 'old_value' => 10, 'new_value' => 5, 'admin_id' => $admin->id],
            ['group' => 'commerce', 'name' => 'stock_deduction', 'old_value' => 'on_place', 'new_value' => 'on_confirm', 'admin_id' => $admin->id],
        ]);
});

it('writes no audit row when nothing changed', function () {
    app(DeliverySettings::class)->save();

    expect(SettingsAudit::query()->count())->toBe(0);
});

it('audits nested values such as the announcement object', function () {
    $content = app(ContentSettings::class);
    $content->announcement = [...$content->announcement, 'active' => true, 'text' => ['ar' => 'توصيل مجاني', 'en' => 'Free delivery']];
    $content->save();

    expect(SettingsAudit::query()->sole())
        ->name->toBe('announcement')
        ->new_value->toMatchArray(['active' => true, 'text' => ['ar' => 'توصيل مجاني', 'en' => 'Free delivery']])
        ->admin_id->toBeNull();
});

it('compares against the stored values when the saving event carries no originals', function () {
    $settings = app(OrderSettings::class);

    $listener = new AuditSettingsChanges;
    $listener->handleSaving(new SavingSettings(new Collection(['number_prefix' => 'AMR', 'padding' => 6]), null, $settings));
    $listener->handleSaved(new SettingsSaved($settings));

    expect(SettingsAudit::query()->sole())
        ->only(['name', 'old_value', 'new_value'])->toBe(['name' => 'number_prefix', 'old_value' => 'AM', 'new_value' => 'AMR']);
});

it('writes no audit row when the save never completes', function () {
    $settings = app(OrderSettings::class);

    app(AuditSettingsChanges::class)->handleSaving(new SavingSettings(new Collection(['number_prefix' => 'AMR']), null, $settings));

    expect(SettingsAudit::query()->count())->toBe(0);
});
