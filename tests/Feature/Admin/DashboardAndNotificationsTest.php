<?php

use App\Domain\Auth\AdminPermission;
use App\Enums\OrderStatus;
use App\Enums\PaymentStatus;
use App\Events\OrderPlaced;
use App\Filament\Resources\Products\Pages\CreateProduct;
use App\Filament\Widgets\FinanceOverview;
use App\Filament\Widgets\LatestOrders;
use App\Filament\Widgets\LowStockVariants;
use App\Filament\Widgets\OrdersOverview;
use App\Livewire\AdminDatabaseNotifications;
use App\Models\Admin;
use App\Models\Order;
use App\Models\ProductVariant;
use App\Notifications\NewOrderEmail;
use App\Notifications\NewOrderForAdmin;
use App\Settings\OrderSettings;
use Database\Seeders\PermissionSeeder;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\AnonymousNotifiable;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Number;
use Livewire\Livewire;

beforeEach(function () {
    $this->seed(PermissionSeeder::class);
});

test('staff see order widgets but no money unless granted dashboard.finance', function () {
    $this->actingAs(staffWith(), 'admin');
    expect(OrdersOverview::canView())->toBeTrue()
        ->and(LatestOrders::canView())->toBeTrue()
        ->and(LowStockVariants::canView())->toBeTrue()
        ->and(FinanceOverview::canView())->toBeFalse();
    $this->get('/admin')->assertOk()->assertSeeLivewire(OrdersOverview::class)->assertDontSeeLivewire(FinanceOverview::class);

    $order = Order::factory()->create(['subtotal' => 123456, 'total' => 123456]);
    Livewire::test(LatestOrders::class)->assertCanSeeTableRecords([$order])->assertTableColumnHidden('total');

    $this->actingAs(staffWith(AdminPermission::DashboardFinance), 'admin');
    expect(FinanceOverview::canView())->toBeTrue();
    $this->get('/admin')->assertOk()->assertSeeLivewire(FinanceOverview::class);
    Livewire::test(LatestOrders::class)->assertTableColumnVisible('total');

    $this->actingAs(owner(), 'admin');
    $this->get('/admin')->assertOk()->assertSeeLivewire(FinanceOverview::class);
});

test('an admin without orders.view sees no order widgets', function () {
    $this->actingAs(Admin::factory()->create(), 'admin');

    expect(OrdersOverview::canView())->toBeFalse()->and(LatestOrders::canView())->toBeFalse();
});

test('finance totals exclude cancelled orders and count collected cash by payment date', function () {
    $this->actingAs(owner(), 'admin');
    Order::factory()->create(['subtotal' => 100000, 'total' => 100000, 'placed_at' => now()]);
    Order::factory()->status(OrderStatus::Cancelled)->create(['subtotal' => 900000, 'total' => 900000, 'placed_at' => now()]);
    Order::factory()->create([
        'subtotal' => 50000, 'total' => 50000, 'placed_at' => now(), 'status' => OrderStatus::Completed,
        'payment_status' => PaymentStatus::Paid, 'paid_at' => now(),
    ]);
    Order::factory()->create(['subtotal' => 70000, 'total' => 70000, 'placed_at' => now()->subYear()]);

    Livewire::test(FinanceOverview::class)
        ->assertSee(Number::format(150000))
        ->assertDontSee(Number::format(1050000))
        ->assertSee(Number::format(50000));
});

test('the low-stock widget lists active sizes at or below the threshold', function () {
    $this->actingAs(owner(), 'admin');
    $low = ProductVariant::factory()->withStock(2)->create();
    $empty = ProductVariant::factory()->withStock(0)->create();
    $fine = ProductVariant::factory()->withStock(20)->create();
    $inactive = ProductVariant::factory()->inactive()->withStock(1)->create();

    Livewire::test(LowStockVariants::class)
        ->assertCanSeeTableRecords([$empty, $low], inOrder: true)
        ->assertCanNotSeeTableRecords([$fine, $inactive]);
});

test('a new order notifies every active admin who sees orders and emails the configured recipients', function () {
    Notification::fake();
    $owner = owner();
    $staff = staffWith();
    $inactive = Admin::factory()->inactive()->create();
    $noOrders = Admin::factory()->create();
    app(OrderSettings::class)->fill(['notification_emails' => ['orders@amoris.test']])->save();
    $order = Order::factory()->create();

    OrderPlaced::dispatch($order);

    Notification::assertSentTo([$owner, $staff], NewOrderForAdmin::class);
    Notification::assertNotSentTo([$inactive, $noOrders], NewOrderForAdmin::class);
    Notification::assertSentOnDemand(NewOrderEmail::class, fn (NewOrderEmail $notification, array $channels, AnonymousNotifiable $notifiable): bool => $notifiable->routes['mail'] === ['orders@amoris.test']
        && $notification->order->is($order));
    expect(new NewOrderEmail($order))->toBeInstanceOf(ShouldQueue::class);
});

test('with no notification emails configured the new-order email goes to the active owners', function () {
    Notification::fake();
    $owner = owner();
    Admin::factory()->owner()->inactive()->create();
    app(OrderSettings::class)->fill(['notification_emails' => []])->save();

    OrderPlaced::dispatch(Order::factory()->create());

    Notification::assertSentOnDemand(NewOrderEmail::class, fn ($notification, $channels, AnonymousNotifiable $notifiable): bool => $notifiable->routes['mail'] === [$owner->email]);
});

test('the bell notification is stored for the panel and links to the order', function () {
    $owner = owner();
    $order = Order::factory()->create();

    OrderPlaced::dispatch($order);

    $stored = $owner->notifications()->sole();
    expect($stored->data['format'] ?? null)->toBe('filament')
        ->and($stored->data['title'])->toContain($order->number)
        ->and(json_encode($stored->data, JSON_UNESCAPED_SLASHES))->toContain('/admin/orders/'.$order->id)
        ->and(json_encode($stored->data, JSON_UNESCAPED_UNICODE))->not->toContain($order->shipping_phone);

    $mail = (new NewOrderEmail($order))->toMail($owner);
    expect($mail->subject)->toContain($order->number)->and($mail->actionUrl)->toContain('/admin/orders/'.$order->id);
});

test('P09: the bell shows a new-order notice in the viewer\'s panel language', function () {
    $owner = owner();
    $order = Order::factory()->create();
    $owner->notify(new NewOrderForAdmin($order));
    $row = $owner->notifications()->firstOrFail();
    $bell = new AdminDatabaseNotifications;

    app()->setLocale('en');
    expect($bell->getNotification($row)->getTitle())->toBe(__('admin.notifications.new_order_title', ['number' => $order->number], 'en'));

    app()->setLocale('ar');
    expect($bell->getNotification($row)->getTitle())->toBe(__('admin.notifications.new_order_title', ['number' => $order->number], 'ar'))
        ->and($bell->getNotification($row)->getId())->toBe($row->getKey());
});

test('P09: Arabic fields write right-to-left even in the English panel', function () {
    $this->actingAs(owner(), 'admin');
    app()->setLocale('en');

    Livewire::test(CreateProduct::class)
        ->assertSeeHtml('dir="rtl"')
        ->assertSeeHtml('dir="ltr"');
});
