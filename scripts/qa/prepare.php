<?php

use App\Domain\Catalog\StockLedger;
use App\Enums\ArabicDigits;
use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Models\Cart;
use App\Models\Governorate;
use App\Models\ProductVariant;
use App\Models\User;
use App\Settings\AccountSettings;
use App\Settings\CommerceSettings;
use App\Settings\DeliverySettings;
use App\Settings\DisplaySettings;
use App\Settings\OrderSettings;
use App\Settings\PolicySettings;
use Illuminate\Support\Facades\DB;

// P10a-QA, local only (run by scripts/qa/run.sh through `artisan tinker`): the QA customers (one
// per role × device × language, e-mail verified, known password) with empty carts, wishlists and
// address books; Baghdad's delivery fee set (the per-governorate case) and the store-wide
// settings the QA specs assume put at the store defaults. Everything here is demo data that
// `amoris:delete-demo-data` removes (customers *@example.test); the Baghdad fee is put back by
// scripts/qa/run.sh after the run.

if (! app()->environment('local')) {
    throw new RuntimeException('QA preparation is local only.');
}

$roles = ['shop', 'acct', 'cart', 'edge', 'kbd', 'hyd'];
$devices = ['android', 'iphone', 'chrome', 'safari', 'firefox'];

foreach ($roles as $role) {
    foreach ($devices as $device) {
        foreach (['ar', 'en'] as $locale) {
            $user = User::query()->firstOrNew(['email' => "qa-{$role}-{$device}-{$locale}@example.test"]);
            $user->fill(['name' => $locale === 'ar' ? 'زبون الفحص' : 'QA Shopper', 'password' => 'qa-run-password-1', 'locale' => $locale, 'phone' => null]);
            $user->forceFill(['email_verified_at' => now()])->save();
            $user->addresses()->delete();
            DB::table('wishlist_items')->where('user_id', $user->id)->delete();
            Cart::query()->where('user_id', $user->id)->delete();
        }
    }
}

// ED-01 needs exactly one unit of velvet-iris 50 ml (the demo's value)
$velvet = ProductVariant::query()->where('size_ml', 50)->whereHas('product', fn ($q) => $q->where('slug', 'velvet-iris'))->firstOrFail();
app(StockLedger::class)->setTo($velvet, 1, StockMovementReason::AdminAdjust, null, 'local QA reset (P10a-QA)');

// the sizes the QA shoppers order (10 device × language runs): enough units through the ledger
foreach ([['cardamom-coffee', 30], ['white-musk', 100], ['silk-neroli', 50], ['lune-blanche', 30], ['taif-rose', 50]] as [$slug, $ml]) {
    $variant = ProductVariant::query()->where('size_ml', $ml)->whereHas('product', fn ($q) => $q->where('slug', $slug))->firstOrFail();
    app(StockLedger::class)->setTo($variant, 500, StockMovementReason::AdminAdjust, null, 'local QA restock (P10a-QA)');
}

Governorate::query()->where('slug', 'baghdad')->update(['delivery_fee' => 5000]);

$delivery = app(DeliverySettings::class);
$delivery->fee_mode = DeliveryFeeMode::PerGovernorate;
$delivery->flat_fee = null;
$delivery->save();

$orders = app(OrderSettings::class);
$orders->customer_cancel_until = CancelPolicy::New;
$orders->send_customer_email = true;
$orders->save();

$accounts = app(AccountSettings::class);
$accounts->require_verified_email = false;
$accounts->save();

$commerce = app(CommerceSettings::class);
$commerce->stock_deduction = StockDeductionMode::OnPlace;
$commerce->save();

$display = app(DisplaySettings::class);
$display->arabic_digits = ArabicDigits::Latin;
$display->save();

// the purchase policies are the owner's words (empty in the demo data, so the footer hides them);
// sample text, as the owner would write it in /admin/settings/policies
$policies = app(PolicySettings::class);
foreach (['exchange' => ['سياسة الاستبدال', 'Exchange policy'], 'returns' => ['سياسة الإرجاع', 'Returns policy'], 'cancellation' => ['سياسة الإلغاء', 'Cancellation policy'], 'privacy' => ['سياسة الخصوصية', 'Privacy policy'], 'terms' => ['الشروط والأحكام', 'Terms and conditions']] as $key => [$ar, $en]) {
    if (blank($policies->{$key}['ar'] ?? '')) {
        $policies->{$key} = ['ar' => "{$ar}: نص تجريبي لفحص المتجر (P10a-QA).", 'en' => "{$en}: sample text for the store check (P10a-QA)."];
    }
}
$policies->save();

echo 'qa customers: '.User::query()->where('email', 'like', 'qa-%@example.test')->count().PHP_EOL;
