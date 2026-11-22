<?php

use App\Actions\Settings\SaveSettings;
use App\Domain\Auth\AdminPermission;
use App\Domain\Orders\NewOrderRecipients;
use App\Domain\Orders\RulesSnapshot;
use App\Domain\Storefront\StoreShell;
use App\Enums\DeliveryFeeMode;
use App\Enums\StockDeductionMode;
use App\Filament\Pages\Settings\AccountSettingsPage;
use App\Filament\Pages\Settings\CatalogSettingsPage;
use App\Filament\Pages\Settings\CommerceSettingsPage;
use App\Filament\Pages\Settings\ContentSettingsPage;
use App\Filament\Pages\Settings\DeliverySettingsPage;
use App\Filament\Pages\Settings\DisplaySettingsPage;
use App\Filament\Pages\Settings\ExperienceSettingsPage;
use App\Filament\Pages\Settings\OrderSettingsPage;
use App\Filament\Pages\Settings\PolicySettingsPage;
use App\Filament\Pages\Settings\SeoSettingsPage;
use App\Filament\Pages\Settings\SettingsAuditLog;
use App\Filament\Pages\Settings\StoreInfoSettingsPage;
use App\Models\Admin;
use App\Models\SettingsAudit;
use App\Rules\SafeLink;
use App\Settings\CommerceSettings;
use App\Settings\ContentSettings;
use App\Settings\OrderSettings;
use App\Settings\SeoSettings;
use App\Settings\StoreSettings;
use Database\Seeders\PermissionSeeder;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Livewire\Livewire;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

dataset('settings pages', [
    'commerce' => CommerceSettingsPage::class,
    'delivery' => DeliverySettingsPage::class,
    'orders' => OrderSettingsPage::class,
    'accounts' => AccountSettingsPage::class,
    'catalog' => CatalogSettingsPage::class,
    'display' => DisplaySettingsPage::class,
    'experience' => ExperienceSettingsPage::class,
    'content' => ContentSettingsPage::class,
    'store' => StoreInfoSettingsPage::class,
    'policies' => PolicySettingsPage::class,
    'seo' => SeoSettingsPage::class,
    'audit log' => SettingsAuditLog::class,
]);

test('staff get 403 on every settings page unless granted settings.manage', function (string $page) {
    $this->actingAs(staffWith(), 'admin');
    $this->get($page::getUrl())->assertForbidden();

    $this->actingAs(staffWith(AdminPermission::SettingsManage), 'admin');
    $this->get($page::getUrl())->assertOk();
})->with('settings pages');

test('the owner opens every settings page in Arabic', function (string $page) {
    $this->actingAs(owner(), 'admin');

    $this->get($page::getUrl())->assertOk()->assertSee('dir="rtl"', false);
})->with('settings pages');

test('saving a setting writes an audit row with the admin and the store reads the new value', function () {
    $owner = owner();
    $this->actingAs($owner, 'admin');

    Livewire::test(CommerceSettingsPage::class)
        ->fillForm(['stock_deduction' => StockDeductionMode::OnConfirm->value, 'low_stock_threshold' => 5])
        ->call('save')
        ->assertHasNoFormErrors()
        ->assertNotified();

    $audit = SettingsAudit::query()->where('name', 'stock_deduction')->sole();
    expect($audit->group)->toBe('commerce')
        ->and($audit->admin_id)->toBe($owner->id)
        ->and($audit->old_value)->toBe('on_place')
        ->and($audit->new_value)->toBe('on_confirm');

    // A fresh container (next request / queue job) reads the new value through the settings cache.
    app()->forgetInstance(CommerceSettings::class);
    expect(app(CommerceSettings::class)->stock_deduction)->toBe(StockDeductionMode::OnConfirm)
        ->and(app(CommerceSettings::class)->low_stock_threshold)->toBe(5)
        ->and(RulesSnapshot::current()->stockDeduction)->toBe(StockDeductionMode::OnConfirm);

    $this->get(SettingsAuditLog::getUrl())->assertOk()->assertSee('on_confirm');
});

test('the audit names the actor passed to SaveSettings even without a signed-in admin', function () {
    $owner = owner();

    app(SaveSettings::class)($owner, CommerceSettings::class, ['max_qty_per_line' => 7]);

    expect(SettingsAudit::query()->where('name', 'max_qty_per_line')->sole()->admin_id)->toBe($owner->id);
    expect(fn () => app(SaveSettings::class)(staffWith(), CommerceSettings::class, ['max_qty_per_line' => 1]))->toThrow(AuthorizationException::class);
});

test('a flat delivery fee is required in flat mode', function () {
    $this->actingAs(owner(), 'admin');

    Livewire::test(DeliverySettingsPage::class)
        ->fillForm(['fee_mode' => DeliveryFeeMode::Flat->value, 'flat_fee' => null])
        ->call('save')
        ->assertHasFormErrors(['flat_fee' => 'required']);
});

test('order notification emails are validated, normalised, and fall back to active owners when empty', function () {
    $owner = owner();
    Admin::factory()->owner()->inactive()->create(['email' => 'gone@amoris.test']);
    $this->actingAs($owner, 'admin');

    Livewire::test(OrderSettingsPage::class)
        ->fillForm(['notification_emails' => ['not-an-email']])
        ->call('save')
        ->assertHasFormErrors(['notification_emails.0']);

    Livewire::test(OrderSettingsPage::class)
        ->fillForm(['notification_emails' => []])
        ->call('save')
        ->assertHasNoFormErrors();
    expect(app(OrderSettings::class)->notification_emails)->toBe([])
        ->and(NewOrderRecipients::emails())->toBe([$owner->email]);

    Livewire::test(OrderSettingsPage::class)
        ->fillForm(['notification_emails' => ['Orders@Amoris.test', 'orders@amoris.test']])
        ->call('save')
        ->assertHasNoFormErrors();
    expect(app(OrderSettings::class)->notification_emails)->toBe(['orders@amoris.test'])
        ->and(NewOrderRecipients::emails())->toBe(['orders@amoris.test']);
});

test('order number prefix mirrors its rule', function () {
    $this->actingAs(owner(), 'admin');

    Livewire::test(OrderSettingsPage::class)
        ->fillForm(['number_prefix' => 'am-1', 'padding' => 3])
        ->call('save')
        ->assertHasFormErrors(['number_prefix' => 'regex', 'padding']);
});

test('links in settings are relative paths or https only', function () {
    $this->actingAs(owner(), 'admin');

    foreach (['javascript:alert(1)', 'http://example.com', '//evil.example', 'data:text/html,x'] as $bad) {
        Livewire::test(ContentSettingsPage::class)
            ->fillForm(['announcement.link' => $bad])
            ->call('save')
            ->assertHasFormErrors(['announcement.link']);
    }

    Livewire::test(ContentSettingsPage::class)
        ->fillForm(['announcement.active' => true, 'announcement.text' => ['ar' => 'عرض', 'en' => 'Offer'], 'announcement.link' => '/ar/offers'])
        ->call('save')
        ->assertHasNoFormErrors();
    expect(app(ContentSettings::class)->announcement)->toMatchArray(['active' => true, 'link' => '/ar/offers', 'text' => ['ar' => 'عرض', 'en' => 'Offer']]);

    Livewire::test(StoreInfoSettingsPage::class)
        ->fillForm(['socials.instagram' => 'http://instagram.com/x', 'map_url' => '/relative'])
        ->call('save')
        ->assertHasFormErrors(['socials.instagram', 'map_url']);

    Livewire::test(StoreInfoSettingsPage::class)
        ->fillForm(['socials.instagram' => 'https://www.instagram.com/amoris.iraq', 'socials.tiktok' => '', 'phones' => ['07726230304']])
        ->call('save')
        ->assertHasNoFormErrors();
    expect(app(StoreSettings::class)->socials)->toBe(['instagram' => 'https://www.instagram.com/amoris.iraq']);
});

test('the safe link rule', function (mixed $value, bool $httpsOnly, bool $ok) {
    expect(SafeLink::passes($value, $httpsOnly))->toBe($ok);
})->with([
    ['/ar/offers', false, true],
    ['https://amoris.iq/x', false, true],
    ['/ar/offers', true, false],
    ['//evil.example', false, false],
    ['javascript:alert(1)', false, false],
    ['JaVaScRiPt:alert(1)', false, false],
    ['http://example.com', false, false],
    ['https://user:pass@example.com', false, false],
    ["/ar/\noffers", false, false],
    ['/\\evil.example', false, false],
    // P09: percent-encoded protocol-relative paths
    ['/%2F%2Fevil.example', false, false],
    ['/%2f%5Cevil.example', false, false],
    ['/ar/search?q=%2F', false, true],
    [null, false, false],
]);

test('the SEO share image keeps only files uploaded through the field', function () {
    Storage::fake('public');
    $this->actingAs(owner(), 'admin');

    Livewire::test(SeoSettingsPage::class)
        ->set('data.og_image_path', ['x' => 'media/some-private-uuid/original.jpg'])
        ->call('save');

    expect(app(SeoSettings::class)->og_image_path)->not->toBe('media/some-private-uuid/original.jpg');
});

test('P09: the SEO share image is stored re-encoded as a 1200×630 JPEG, never the uploaded original', function () {
    Storage::fake('public');
    $this->actingAs(owner(), 'admin');

    Livewire::test(SeoSettingsPage::class)
        ->set('data.og_image_path', UploadedFile::fake()->image('photo.png', 2400, 1800))
        ->call('save')
        ->assertHasNoErrors();

    $path = app(SeoSettings::class)->og_image_path;
    $stored = Storage::disk('public')->path((string) $path);

    expect($path)->toStartWith('seo/')->toEndWith('.jpg')
        ->and(getimagesize($stored))->toMatchArray([0 => 1200, 1 => 630, 'mime' => 'image/jpeg'])
        ->and(app(StoreShell::class)->shareImage())->toEndWith($path);
});
