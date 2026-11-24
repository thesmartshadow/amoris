<?php

use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Route;

// P09 (a11y A7): the static error pages (no database) speak the URL's language with lang/dir;
// an expired storefront form returns to its page with a message instead of "Page Expired".

test('a static error page follows the URL language and leaks nothing', function (string $path, string $lang, string $dir, string $text) {
    Route::post($path, fn () => abort(500, 'secret detail SQLSTATE'));

    $response = $this->post($path, ['x' => 1])->assertStatus(500);
    $html = (string) $response->getContent();

    expect($html)->toContain("lang=\"{$lang}\"", "dir=\"{$dir}\"", $text, 'noindex')
        ->not->toContain('secret detail', 'SQLSTATE', 'vendor/', 'Laravel');
})->with([
    'arabic' => ['/ar/__p09-boom', 'ar', 'rtl', 'حدث خطأ في المتجر'],
    'english' => ['/en/__p09-boom', 'en', 'ltr', 'Something went wrong'],
]);

test('an expired storefront form goes back with the message on its first field', function () {
    Route::post('/ar/__p09-expired', fn () => throw new TokenMismatchException)->middleware('web');

    $this->from('/ar/login')
        ->post('/ar/__p09-expired', ['email' => 'a@b.iq', 'password' => 'x'], ['X-Inertia' => 'true'])
        ->assertRedirect('/ar/login')
        ->assertSessionHasErrors('email');
    expect(session('errors')->first('email'))->toBe(__('store.error.419.body', [], 'ar'));
});
