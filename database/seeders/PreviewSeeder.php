<?php

namespace Database\Seeders;

use App\Actions\Orders\MarkOrderPaid;
use App\Actions\Orders\SetDeliveryFee;
use App\Actions\Orders\TransitionOrder;
use App\Domain\Catalog\StockLedger;
use App\Domain\Orders\OrderNumberGenerator;
use App\Domain\Orders\RulesSnapshot;
use App\Enums\AdminRole;
use App\Enums\AnnouncementColor;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockMovementReason;
use App\Models\Address;
use App\Models\Admin;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use App\Settings\AccountSettings;
use App\Settings\ContentSettings;
use App\Settings\DeliverySettings;
use App\Settings\PolicySettings;
use App\Support\Preview;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * The client preview's data (Render, amoris:preview-reset): reference data, the sample catalog
 * with the AMORIS house bottles featured and in stock, sample policies (marked as sample text),
 * per-governorate delivery fees, the announcement bar, demo orders in every status and the two
 * accounts the client signs in with. Their credentials come from the environment (PREVIEW_*),
 * never from this file and never printed; the owner's authenticator app is enrolled with
 * PREVIEW_OWNER_TOTP_SECRET so the client's app keeps working after every reset. Refuses to run
 * anywhere but the preview.
 */
class PreviewSeeder extends Seeder
{
    public function run(StockLedger $ledger, OrderNumberGenerator $numbers): void
    {
        if (! Preview::enabled()) {
            throw new RuntimeException('PreviewSeeder runs in the client preview only (AMORIS_PREVIEW=true, APP_ENV not production).');
        }

        $this->call([DatabaseSeeder::class, SampleCatalogSeeder::class]);

        $this->storeSettings();
        $owner = $this->owner();
        $customer = $this->customer();

        // the house bottles in stock (the sample catalog leaves AMORIS Homme sold out)
        foreach ([['amoris-homme', 40], ['amoris-femme', 40], ['saffron-leather', 12]] as [$slug, $units]) {
            $variant = $this->variant($slug, 50);
            if ($variant->stock < $units) {
                $ledger->setTo($variant, $units, StockMovementReason::AdminAdjust, null, 'إعادة تعبئة');
            }
        }
        StockMovement::query()->where('note', 'sample opening stock')->update(['note' => 'رصيد افتتاحي']);

        if ($owner !== null) {
            $this->orders($owner, $customer, $ledger, $numbers);
        }
    }

    private function storeSettings(): void
    {
        $content = app(ContentSettings::class);
        $content->announcement = [
            'active' => true,
            'text' => ['ar' => 'الدفع عند الاستلام · التوصيل إلى كل محافظات العراق', 'en' => 'Cash on delivery · Delivery to every governorate in Iraq'],
            'link' => null,
            'color' => AnnouncementColor::Navy->value,
        ];
        $content->save();

        $policies = app(PolicySettings::class);
        $texts = [
            'exchange' => ['سياسة الاستبدال', 'يمكن استبدال العطر المغلق بغلافه الأصلي خلال ثلاثة أيام من الاستلام.', 'Exchange policy', 'A sealed perfume in its original box can be exchanged within three days of delivery.'],
            'returns' => ['سياسة الإرجاع', 'يُقبل إرجاع العطر المغلق إذا وصل تالفاً أو مختلفاً عن الطلب.', 'Returns policy', 'A sealed perfume can be returned if it arrives damaged or differs from the order.'],
            'cancellation' => ['سياسة الإلغاء', 'يمكن إلغاء الطلب قبل تأكيده هاتفياً.', 'Cancellation policy', 'An order can be cancelled before it is confirmed by phone.'],
            'privacy' => ['سياسة الخصوصية', 'نستعمل الاسم والهاتف والعنوان لتوصيل الطلب فقط.', 'Privacy policy', 'We use your name, phone and address only to deliver your order.'],
            'terms' => ['الشروط والأحكام', 'الأسعار بالدينار العراقي والدفع نقداً عند الاستلام.', 'Terms and conditions', 'Prices are in Iraqi dinars; payment is cash on delivery.'],
        ];
        foreach ($texts as $key => [$arTitle, $ar, $enTitle, $en]) {
            $policies->{$key} = [
                'ar' => "{$arTitle} — نص تجريبي يستبدله صاحب المتجر.\n\n{$ar}",
                'en' => "{$enTitle} — sample text, to be replaced by the store owner.\n\n{$en}",
            ];
        }
        $policies->save();

        $delivery = app(DeliverySettings::class);
        $delivery->fee_mode = DeliveryFeeMode::PerGovernorate;
        $delivery->save();
        foreach (Governorate::query()->get() as $governorate) {
            $governorate->update(['delivery_fee' => match ($governorate->slug) {
                'babil' => 3000,
                'baghdad', 'karbala', 'najaf', 'qadisiyah', 'wasit' => 5000,
                default => 7000,
            }]);
        }

        // the preview sends no e-mail (MAIL_MAILER=log): a new account must not wait for a link
        $accounts = app(AccountSettings::class);
        $accounts->require_verified_email = false;
        $accounts->save();
    }

    /** The client's owner account, enrolled in an authenticator app with the configured secret. */
    private function owner(): ?Admin
    {
        $config = config('amoris.preview.owner');
        if (! filled($config['email'] ?? null) || ! filled($config['password'] ?? null) || ! filled($config['totp_secret'] ?? null)) {
            $this->command?->warn('PREVIEW_OWNER_EMAIL / PREVIEW_OWNER_PASSWORD / PREVIEW_OWNER_TOTP_SECRET not set: no owner account, no demo orders.');

            return null;
        }

        $owner = new Admin;
        $owner->forceFill([
            'name' => (string) $config['name'],
            'email' => mb_strtolower(trim((string) $config['email'])),
            'password' => (string) $config['password'],
            'role' => AdminRole::Owner,
            'is_active' => true,
            'app_authentication_secret' => (string) $config['totp_secret'],
        ])->save();

        return $owner;
    }

    /** The client's customer account (signed-in checkout, «My orders», addresses). */
    private function customer(): ?User
    {
        $config = config('amoris.preview.customer');
        if (! filled($config['email'] ?? null) || ! filled($config['password'] ?? null)) {
            $this->command?->warn('PREVIEW_CUSTOMER_EMAIL / PREVIEW_CUSTOMER_PASSWORD not set: no customer account.');

            return null;
        }

        $customer = new User;
        $customer->forceFill([
            'name' => (string) $config['name'],
            'email' => mb_strtolower(trim((string) $config['email'])),
            'password' => (string) $config['password'],
            'phone' => '07701234567',
            'locale' => 'ar',
            'email_verified_at' => now(),
        ])->save();

        $address = new Address([
            'label' => 'البيت',
            'recipient_name' => (string) $config['name'],
            'phone' => '07701234567',
            'governorate_id' => Governorate::query()->where('slug', 'baghdad')->value('id'),
            'area' => 'الكرادة',
            'address_line' => 'شارع 62، قرب ساحة كهرمانة',
            'is_default' => true,
        ]);
        $address->user_id = $customer->id;
        $address->save();

        return $customer;
    }

    /** Demo orders in every status, oldest first (numbers follow the time placed). */
    private function orders(Admin $owner, ?User $client, StockLedger $ledger, OrderNumberGenerator $numbers): void
    {
        $plans = [
            ['name' => 'نور الهدى كريم', 'gov' => 'najaf', 'area' => 'حي الأمير', 'line' => 'قرب جامعة الكوفة', 'lines' => [['taif-rose', 50, 1], ['white-musk', 100, 1]], 'to' => [OrderStatus::Confirmed, OrderStatus::Preparing, OrderStatus::Completed], 'paid' => true, 'hours' => 52],
            ['client' => true, 'gov' => 'baghdad', 'area' => 'الكرادة', 'line' => 'شارع 62، قرب ساحة كهرمانة', 'lines' => [['amoris-femme', 50, 1]], 'to' => [OrderStatus::Confirmed, OrderStatus::Preparing, OrderStatus::Completed], 'paid' => true, 'hours' => 48],
            ['name' => 'علي حسن', 'gov' => 'babil', 'area' => 'الحلة', 'line' => 'شارع 40، قرب مول BDC', 'lines' => [['royal-oud', 50, 1]], 'to' => [OrderStatus::Cancelled], 'hours' => 36],
            ['name' => 'فاطمة الموسوي', 'gov' => 'baghdad', 'area' => 'المنصور', 'line' => 'شارع 14 رمضان', 'lines' => [['amoris-femme', 50, 1]], 'to' => [OrderStatus::Confirmed, OrderStatus::Preparing], 'hours' => 30],
            ['name' => 'سجاد عبد الأمير', 'gov' => 'karbala', 'area' => 'حي الحسين', 'line' => 'شارع الإسكان', 'lines' => [['amoris-homme', 50, 2]], 'to' => [OrderStatus::Confirmed], 'hours' => 20],
            ['client' => true, 'gov' => 'baghdad', 'area' => 'الكرادة', 'line' => 'شارع 62، قرب ساحة كهرمانة', 'lines' => [['amoris-homme', 50, 1]], 'to' => [], 'hours' => 3],
            ['name' => 'أحمد الجبوري', 'gov' => 'basra', 'area' => 'العشار', 'line' => 'شارع الوطن، قرب الكورنيش', 'lines' => [['amoris-homme', 50, 1], ['saffron-leather', 50, 1]], 'to' => [], 'hours' => 0.5],
        ];

        foreach ($plans as $index => $plan) {
            $customer = ($plan['client'] ?? false) ? $client : null;
            if (($plan['client'] ?? false) && $customer === null) {
                continue;
            }

            DB::transaction(function () use ($plan, $index, $customer, $owner, $ledger, $numbers): void {
                $customer ??= User::query()->firstOrCreate(
                    ['email' => "customer{$index}@demo.amoris.test"],
                    ['name' => $plan['name'] ?? 'زبون', 'password' => Str::password(24)],
                );
                $name = $plan['name'] ?? $customer->name;
                $governorate = Governorate::query()->where('slug', $plan['gov'])->firstOrFail();
                $lines = array_map(fn (array $line): array => [$this->variant($line[0], $line[1]), $line[2]], $plan['lines']);
                $subtotal = array_sum(array_map(fn (array $line): int => $line[0]->price * $line[1], $lines));
                $placedAt = now()->subMinutes((int) ($plan['hours'] * 60));

                $order = new Order;
                $order->forceFill([
                    'number' => $numbers->next($placedAt),
                    'user_id' => $customer->id,
                    'customer_name' => $name,
                    'customer_email' => $customer->email,
                    'status' => OrderStatus::New,
                    'payment_status' => PaymentStatus::Unpaid,
                    'subtotal' => $subtotal,
                    'discount_total' => 0,
                    'delivery_fee' => $governorate->delivery_fee,
                    'total' => $subtotal + (int) $governorate->delivery_fee,
                    'idempotency_key' => (string) Str::uuid(),
                    'rules_snapshot' => RulesSnapshot::current(),
                    'shipping_recipient_name' => $name,
                    'shipping_phone' => '0770'.str_pad((string) (2345678 + $index * 1111), 7, '0', STR_PAD_LEFT),
                    'shipping_governorate_id' => $governorate->id,
                    'shipping_governorate_name' => $governorate->getTranslations('name'),
                    'shipping_area' => $plan['area'],
                    'shipping_address_line' => $plan['line'],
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

                if ($plan['to'] !== []) {
                    app(SetDeliveryFee::class)($owner, $order, (int) $governorate->delivery_fee);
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

    private function variant(string $slug, int $ml): ProductVariant
    {
        return ProductVariant::query()->with('product.brand')->where('size_ml', $ml)
            ->whereHas('product', fn ($query) => $query->where('slug', $slug))->firstOrFail();
    }
}
