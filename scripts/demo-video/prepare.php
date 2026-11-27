<?php

use App\Actions\Admins\CreateAdmin;
use App\Actions\Orders\MarkOrderPaid;
use App\Actions\Orders\SetDeliveryFee;
use App\Actions\Orders\TransitionOrder;
use App\Domain\Auth\AdminPermission;
use App\Domain\Catalog\StockLedger;
use App\Domain\Orders\OrderNumberGenerator;
use App\Domain\Orders\RulesSnapshot;
use App\Enums\AnnouncementColor;
use App\Enums\ArabicDigits;
use App\Enums\DeliveryFeeMode;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Enums\StockDeductionMode;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\Governorate;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use App\Models\User;
use App\Settings\AccountSettings;
use App\Settings\CommerceSettings;
use App\Settings\ContentSettings;
use App\Settings\DeliverySettings;
use App\Settings\DisplaySettings;
use App\Settings\ExperienceSettings;
use App\Settings\PolicySettings;
use Database\Seeders\AdminDemoSeeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

// Client demo videos (2026-11-27), local only, run after `migrate:fresh --seed` + AdminDemoSeeder:
//   docker compose exec -T app php artisan tinker --execute "require base_path('scripts/demo-video/prepare.php');"
// Store-wide settings at the store defaults, the announcement bar on, sample policies (marked as
// sample text), per-governorate fees, a demo staff account and more demo orders so every status
// shows. Everything here is demo data (`amoris:delete-demo-data` removes customers/orders/demo admins).

if (! app()->environment('local')) {
    throw new RuntimeException('Demo preparation is local only.');
}

User::query()->where('email', 'test@example.com')->delete();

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

$accounts = app(AccountSettings::class);
$accounts->require_verified_email = false;
$accounts->save();

$commerce = app(CommerceSettings::class);
$commerce->stock_deduction = StockDeductionMode::OnPlace;
$commerce->save();

$display = app(DisplaySettings::class);
$display->arabic_digits = ArabicDigits::Latin;
$display->save();

$experience = app(ExperienceSettings::class);
$experience->enable_3d_hero = true;
$experience->enable_intro_animation = true;
$experience->save();

$owner = Admin::query()->where('email', AdminDemoSeeder::EMAIL)->firstOrFail();
$owner->update(['name' => 'مالك المتجر']);
StockMovement::query()->where('note', 'sample opening stock')->update(['note' => 'رصيد افتتاحي']);

if (! Admin::query()->where('email', 'staff@demo.amoris.test')->exists()) {
    app(CreateAdmin::class)($owner, [
        'name' => 'سارة — موظفة المبيعات',
        'email' => 'staff@demo.amoris.test',
        'password' => Str::password(24),
    ], [AdminPermission::CustomersView], mfaRequired: false);
}

$ledger = app(StockLedger::class);
$numbers = app(OrderNumberGenerator::class);
$bySlug = fn (string $slug, int $ml): ProductVariant => ProductVariant::query()->with('product.brand')->where('size_ml', $ml)->whereHas('product', fn ($q) => $q->where('slug', $slug))->firstOrFail();

// the house bottles in stock (the sample data leaves AMORIS Homme sold out), through the ledger
foreach ([['amoris-homme', 50, 40], ['amoris-femme', 50, 40], ['saffron-leather', 50, 12]] as [$slug, $ml, $units]) {
    $variant = $bySlug($slug, $ml);
    if ($variant->stock < $units) {
        $ledger->setTo($variant, $units, StockMovementReason::AdminAdjust, null, 'إعادة تعبئة');
    }
}

// the store video's product page (found by an Arabic spelling variant in search) shows notes
Product::query()->where('slug', 'lavender-field')->firstOrFail()->update([
    'fragrance_family' => ['ar' => 'عطرية خشبية', 'en' => 'Aromatic woody'],
    'notes_top' => ['ar' => ['برغموت', 'فلفل وردي'], 'en' => ['Bergamot', 'Pink pepper']],
    'notes_heart' => ['ar' => ['خزامى', 'جلد'], 'en' => ['Lavender', 'Leather']],
    'notes_base' => ['ar' => ['أرز', 'عنبر'], 'en' => ['Cedar', 'Amber']],
]);

// more demo orders (AdminDemoSeeder made: new, confirmed, completed + paid, cancelled)
$governorate = fn (string $slug): Governorate => Governorate::query()->where('slug', $slug)->firstOrFail();

$plans = [
    ['name' => 'فاطمة الموسوي', 'gov' => 'baghdad', 'area' => 'الكرادة', 'line' => 'شارع 62، قرب ساحة كهرمانة', 'lines' => [['amoris-femme', 50, 1]], 'to' => [OrderStatus::Confirmed, OrderStatus::Preparing], 'hours' => 30],
    ['name' => 'نور الهدى كريم', 'gov' => 'najaf', 'area' => 'حي الأمير', 'line' => 'قرب جامعة الكوفة', 'lines' => [['taif-rose', 50, 1], ['white-musk', 100, 1]], 'to' => [OrderStatus::Confirmed, OrderStatus::Preparing, OrderStatus::Completed], 'paid' => true, 'hours' => 52],
    ['name' => 'سجاد عبد الأمير', 'gov' => 'karbala', 'area' => 'حي الحسين', 'line' => 'شارع الإسكان', 'lines' => [['amoris-homme', 50, 2]], 'to' => [OrderStatus::Confirmed], 'hours' => 20],
    ['name' => 'أحمد الجبوري', 'gov' => 'basra', 'area' => 'العشار', 'line' => 'شارع الوطن، قرب الكورنيش', 'lines' => [['amoris-homme', 50, 1], ['saffron-leather', 50, 1]], 'to' => [], 'hours' => 0.5],
];

foreach ($plans as $index => $plan) {
    $email = 'customer'.($index + 10).'@demo.amoris.test';
    if (Order::query()->where('customer_email', $email)->exists()) {
        continue;
    }

    DB::transaction(function () use ($plan, $email, $index, $bySlug, $governorate, $ledger, $numbers, $owner): void {
        $customer = User::query()->firstOrCreate(['email' => $email], ['name' => $plan['name'], 'password' => Str::password(24)]);
        $gov = $governorate($plan['gov']);
        $lines = array_map(fn (array $line): array => [$bySlug($line[0], $line[1]), $line[2]], $plan['lines']);
        $subtotal = array_sum(array_map(fn (array $line): int => $line[0]->price * $line[1], $lines));
        $placedAt = now()->subMinutes((int) ($plan['hours'] * 60));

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
            'delivery_fee' => $gov->delivery_fee,
            'total' => $subtotal + (int) $gov->delivery_fee,
            'idempotency_key' => (string) Str::uuid(),
            'rules_snapshot' => RulesSnapshot::current(),
            'shipping_recipient_name' => $plan['name'],
            'shipping_phone' => '0770'.str_pad((string) (2345678 + $index * 1111), 7, '0', STR_PAD_LEFT),
            'shipping_governorate_id' => $gov->id,
            'shipping_governorate_name' => $gov->getTranslations('name'),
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
            app(SetDeliveryFee::class)($owner, $order, (int) $gov->delivery_fee);
        }
        foreach ($plan['to'] as $status) {
            app(TransitionOrder::class)($owner, $order, $status, null);
        }
        if ($plan['paid'] ?? false) {
            app(MarkOrderPaid::class)($owner, $order);
        }
    });
}

echo json_encode([
    'orders' => Order::query()->orderBy('placed_at')->get(['number', 'status', 'payment_status'])->map(fn (Order $o) => "{$o->number} {$o->status->value} {$o->payment_status->value}"),
    'admins' => Admin::query()->count(),
    'customers' => User::query()->count(),
], JSON_UNESCAPED_UNICODE).PHP_EOL;

// numbers follow the time each demo order was placed (they were created out of order above)
DB::transaction(function () use ($numbers): void {
    $orders = Order::query()->orderBy('placed_at')->get();
    foreach ($orders as $order) {
        $order->forceFill(['number' => 'TMP-'.$order->id])->save();
    }
    foreach ($orders->values() as $i => $order) {
        $order->forceFill(['number' => $numbers->format($i + 1, $order->placed_at)])->save();
    }
});
echo Order::query()->orderBy('placed_at')->get()->map(fn (Order $o) => "{$o->number} {$o->status->value}")->implode(', ').PHP_EOL;
