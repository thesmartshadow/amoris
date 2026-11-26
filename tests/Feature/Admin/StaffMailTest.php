<?php

use App\Enums\AdminAuditAction;
use App\Models\Order;
use App\Notifications\AdminEnrolmentCodeNotice;
use App\Notifications\AdminSecurityNotice;
use App\Notifications\NewOrderEmail;
use App\Notifications\OpsAlert;

// P10a-QA D-6: the e-mails to the store's people used Laravel's default template — lang="ar" but
// no dir, so the Arabic read left to right in the mail client. They now use the AMORIS layout,
// like the customers' e-mails.
test('every e-mail to the store\'s people reads right to left in Arabic, with its content', function (string $kind) {
    app()->setLocale('ar');
    $order = Order::factory()->create();

    [$mail, $expected] = match ($kind) {
        'new order' => [(new NewOrderEmail($order))->toMail(owner()), [$order->number, '/admin/orders/'.$order->id]],
        'enrolment code' => [(new AdminEnrolmentCodeNotice('482913'))->toMail(owner()), ['482913', 'رمز تفعيل الدخول بخطوتين']],
        'security notice' => [(new AdminSecurityNotice(AdminAuditAction::Created, 'staff@example.com'))->toMail(owner()), ['staff@example.com', '/admin/admins/audit']],
        'server alert' => [(new OpsAlert('backlog', ['count' => 250]))->toMail(owner()), ['250', 'خادم أموريس']],
    };
    $html = (string) $mail->render();

    expect($html)->toContain('<html lang="ar" dir="rtl">');
    foreach ($expected as $text) {
        expect($html)->toContain($text);
    }
})->with(['new order', 'enrolment code', 'security notice', 'server alert']);
