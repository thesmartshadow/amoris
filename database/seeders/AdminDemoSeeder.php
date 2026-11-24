<?php

namespace Database\Seeders;

use App\Actions\Orders\MarkOrderPaid;
use App\Actions\Orders\SetDeliveryFee;
use App\Actions\Orders\TransitionOrder;
use App\Domain\Catalog\StockLedger;
use App\Domain\Orders\OrderNumberGenerator;
use App\Domain\Orders\RulesSnapshot;
use App\Enums\AdminRole;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use PragmaRX\Google2FA\Google2FA;
use RuntimeException;

/**
 * Local only: a demo owner account and a few orders in different states, for the P03 panel
 * screenshots (tests/visual/p03-admin.spec.ts). The demo password is random and written to
 * storage/playwright/admin-demo.json (gitignored). Run:
 *   docker compose exec -T app php artisan db:seed --class=AdminDemoSeeder
 */
class AdminDemoSeeder extends Seeder
{
    public const string EMAIL = 'demo-owner@amoris.test';

    public function run(StockLedger $ledger, OrderNumberGenerator $numbers): void
    {
        if (! app()->environment('local')) {
            throw new RuntimeException('AdminDemoSeeder runs in the local environment only.');
        }

        $password = Str::password(24, symbols: false);
        $owner = Admin::query()->firstOrNew(['email' => self::EMAIL]);
        $owner->fill(['name' => 'Demo Owner', 'password' => $password, 'is_active' => true]);
        // P09: owners must use an authenticator app; the demo owner's random TOTP secret sits next
        // to the password so the e2e specs can compute the sign-in code (tests/e2e/support/admin.ts)
        $secret = app(Google2FA::class)->generateSecretKey(32);
        $owner->forceFill(['role' => AdminRole::Owner, 'app_authentication_secret' => $secret])->save();

        @mkdir(storage_path('playwright'), 0775, true);
        file_put_contents(storage_path('playwright/admin-demo.json'), json_encode(['email' => self::EMAIL, 'password' => $password, 'totp' => $secret]));

        if (Order::query()->where('customer_email', 'like', '%@demo.amoris.test')->exists()) {
            return;
        }

        $variants = ProductVariant::query()->with('product.brand')->where('is_active', true)->where('stock', '>=', 3)->orderBy('id')->limit(6)->get();
        $governorates = Governorate::query()->orderBy('sort')->get();

        $plans = [
            ['name' => 'زينب علي', 'lines' => [[0, 1], [1, 1]], 'to' => [], 'fee' => null],
            ['name' => 'حسين كاظم', 'lines' => [[2, 2]], 'to' => [OrderStatus::Confirmed], 'fee' => 5000],
            ['name' => 'مريم جاسم', 'lines' => [[3, 1]], 'to' => [OrderStatus::Confirmed, OrderStatus::Preparing, OrderStatus::Completed], 'fee' => 5000, 'paid' => true],
            ['name' => 'علي حسن', 'lines' => [[4, 1]], 'to' => [OrderStatus::Cancelled], 'fee' => null],
        ];

        foreach ($plans as $index => $plan) {
            DB::transaction(function () use ($plan, $index, $variants, $governorates, $ledger, $numbers, $owner): void {
                $customer = User::query()->firstOrCreate(
                    ['email' => "customer{$index}@demo.amoris.test"],
                    ['name' => $plan['name'], 'password' => Str::password(24)],
                );
                $governorate = $governorates[$index % max(1, $governorates->count())] ?? null;
                $subtotal = 0;
                $lines = [];

                foreach ($plan['lines'] as [$variantIndex, $qty]) {
                    $variant = $variants[$variantIndex];
                    $subtotal += $variant->price * $qty;
                    $lines[] = [$variant, $qty];
                }

                $placedAt = now()->subHours(4 - $index);
                $order = new Order;
                $order->forceFill([
                    'number' => $numbers->next($placedAt),
                    'user_id' => $customer->id,
                    'customer_name' => $plan['name'],
                    'customer_email' => $customer->email,
                    'status' => OrderStatus::New,
                    'payment_status' => PaymentStatus::Unpaid,
                    'subtotal' => $subtotal,
                    'discount_total' => 0,
                    'delivery_fee' => null,
                    'total' => $subtotal,
                    'idempotency_key' => (string) Str::uuid(),
                    'rules_snapshot' => RulesSnapshot::current(),
                    'shipping_recipient_name' => $plan['name'],
                    'shipping_phone' => '0782'.str_pad((string) (1234567 + $index), 7, '0', STR_PAD_LEFT),
                    'shipping_governorate_id' => $governorate?->id,
                    'shipping_governorate_name' => $governorate?->getTranslations('name') ?? ['ar' => 'بابل', 'en' => 'Babil'],
                    'shipping_area' => 'الحلة',
                    'shipping_address_line' => 'شارع 40، قرب مول BDC',
                    'locale' => 'ar',
                    'placed_at' => $placedAt,
                ])->save();

                $deltas = [];
                foreach ($lines as [$variant, $qty]) {
                    $item = new OrderItem;
                    $item->forceFill([
                        'order_id' => $order->id,
                        'variant_id' => $variant->id,
                        'product_id' => $variant->product_id,
                        'product_name_snapshot' => $variant->product->getTranslations('name'),
                        'brand_name_snapshot' => $variant->product->brand->getTranslations('name'),
                        'gender_snapshot' => $variant->product->gender,
                        'size_ml' => $variant->size_ml,
                        'sku' => $variant->sku,
                        'unit_price' => $variant->price,
                        'compare_at_price' => $variant->compare_at_price,
                        'qty' => $qty,
                        'line_total' => $variant->price * $qty,
                    ])->save();
                    $deltas[$variant->id] = -$qty;
                }

                $ledger->apply($deltas, StockMovementReason::OrderPlaced, $order);
                $order->forceFill(['stock_deducted_at' => now()])->save();

                if ($plan['fee'] !== null) {
                    app(SetDeliveryFee::class)($owner, $order, $plan['fee']);
                }

                foreach ($plan['to'] as $status) {
                    app(TransitionOrder::class)($owner, $order, $status, $status === OrderStatus::Cancelled ? 'الزبون طلب الإلغاء بالهاتف' : null);
                }

                if ($plan['paid'] ?? false) {
                    app(MarkOrderPaid::class)($owner, $order);
                }
            });
        }
    }
}
