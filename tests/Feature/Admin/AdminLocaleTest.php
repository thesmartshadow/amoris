<?php

// Filament renders <html> attributes on separate lines, hence the regex.
test('the admin panel is arabic and rtl even when the app default is english', function () {
    config(['app.locale' => 'en']);

    $response = $this->get('/admin/login')->assertOk();

    expect($response->getContent())->toMatch('/<html\s[^>]*lang="ar"\s+dir="rtl"/');
    $response->assertSee('الدخول إلى حسابك');
});

test('the admin panel locale is configurable', function () {
    config(['app.admin_locale' => 'en']);

    $response = $this->get('/admin/login')->assertOk();

    expect($response->getContent())->toMatch('/<html\s[^>]*lang="en"\s+dir="ltr"/');
});
