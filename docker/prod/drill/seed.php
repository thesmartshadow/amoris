<?php

// P10a restore drill: realistic data in the SOURCE stack — the owner with an authenticator app
// (an encrypted column), the template's catalog with photos (imported by amoris:import-products
// before this runs), one customer with an address and a placed order.

use App\Actions\Cart\AddToCart;
use App\Actions\Orders\PlaceOrder;
use App\Domain\Checkout\CheckoutQuotes;
use App\Models\Admin;
use App\Models\Cart;
use App\Models\Governorate;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Contracts\Console\Kernel;
use Illuminate\Support\Str;

require '/var/www/html/vendor/autoload.php';
$app = require '/var/www/html/bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

set_exception_handler(function (Throwable $e): void {
    fwrite(STDERR, 'seed failed: '.$e->getMessage()."\n");
    exit(1);
});

$owner = Admin::query()->firstOrFail();
$owner->forceFill(['app_authentication_secret' => 'JBSWY3DPEHPK3PXP'])->save();

Governorate::query()->where('slug', 'baghdad')->update(['delivery_fee' => 5000, 'is_active' => true]);

$user = User::query()->firstOrCreate(['email' => 'drill-customer@amoris.test'], [
    'name' => 'زبون التجربة', 'phone' => '07701234567', 'password' => 'Drill-Customer-2026', 'locale' => 'ar',
]);
$user->forceFill(['email_verified_at' => now()])->save();

$cart = Cart::query()->where('user_id', $user->id)->first() ?? new Cart;
$cart->forceFill(['user_id' => $user->id])->save();
app(AddToCart::class)($cart, ProductVariant::query()->where('sku', 'AMR-NOIR-50')->value('id'), 2);

$baghdad = (int) Governorate::query()->where('slug', 'baghdad')->value('id');

$order = app(PlaceOrder::class)($user, [
    'idempotency_key' => (string) Str::uuid(),
    // the signed price + fee quote the checkout page shows (PlaceOrder charges only what was shown)
    'quote' => app(CheckoutQuotes::class)->for($user)[$baghdad],
    'recipient_name' => 'زبون التجربة',
    'phone' => '07701234567',
    'governorate_id' => $baghdad,
    'area' => 'الكرادة',
    'address_line' => 'شارع 62، دار 10',
    'save_address' => true,
]);

echo "order {$order->number} total {$order->total}\n";
