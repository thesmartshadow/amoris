<?php

use Inertia\Testing\AssertableInertia as Assert;

beforeEach(function () {
    $this->withoutVite();
});

test('arabic home is rendered right-to-left', function () {
    $this->get('/ar')
        ->assertOk()
        ->assertSee('<html lang="ar" dir="rtl"', escape: false)
        ->assertInertia(fn (Assert $page) => $page
            ->component('store/home')
            ->where('locale', 'ar')
            ->where('dir', 'rtl'));
});

test('english home is rendered left-to-right', function () {
    $this->get('/en')
        ->assertOk()
        ->assertSee('<html lang="en" dir="ltr"', escape: false)
        ->assertInertia(fn (Assert $page) => $page
            ->component('store/home')
            ->where('locale', 'en')
            ->where('dir', 'ltr'));
});

test('unsupported locales are not routed', function () {
    $this->get('/fr')->assertNotFound();
});

test('generated store urls keep the current locale', function () {
    $this->get('/en')->assertOk();

    expect(route('store.home'))->toEndWith('/en');
});
