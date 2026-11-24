<?php

use App\Http\Vite\AfterPaintScripts;

$tags = '<link rel="preload" as="style" href="/build/assets/app.css" /><link rel="modulepreload" as="script" href="/build/assets/app.js" /><link rel="modulepreload" as="script" href="/build/assets/utils.js" /><link rel="stylesheet" href="/build/assets/app.css" data-navigate-track="reload" /><script type="module" src="/build/assets/app.js" data-navigate-track="reload"></script><script type="module" src="/build/assets/home.js" data-navigate-track="reload"></script>';

it('keeps the stylesheets in the head and moves every script and module preload to the loader', function () use ($tags) {
    $parts = AfterPaintScripts::split($tags);

    expect($parts['head'])->toContain('rel="stylesheet"')
        ->not->toContain('modulepreload')
        ->not->toContain('<script')
        ->and($parts['preloads'])->toBe(['/build/assets/app.js', '/build/assets/utils.js'])
        ->and($parts['scripts'])->toBe(['/build/assets/app.js', '/build/assets/home.js']);
});

it('starts the scripts from the first contentful paint, never from markup the parser fetches early', function () use ($tags) {
    $html = (string) AfterPaintScripts::render($tags);

    expect($html)->toContain('first-contentful-paint')
        ->and(substr_count($html, '<script'))->toBe(1)
        ->and($html)->not->toContain('<link rel="modulepreload"')
        ->and($html)->toContain('"/build/assets/home.js"');
});

it('hex-escapes markup in URLs so nothing can close the inline script early', function () {
    $html = (string) AfterPaintScripts::render('<link rel="modulepreload" href="/x</script>.js" />');

    expect(substr_count($html, '</script>'))->toBe(1)->and($html)->toContain('\u003C');
});

it('starts at once when the page has no server-rendered markup (SSR down)', function () use ($tags) {
    $html = (string) AfterPaintScripts::render($tags);

    expect($html)->toContain("getElementById('app')")
        ->and($html)->toContain('firstElementChild')
        ->and($html)->toContain('DOMContentLoaded');
});

it('carries the CSP nonce on the loader and hands it to every element it adds (P09)', function () use ($tags) {
    $html = (string) AfterPaintScripts::render(str_replace('<script ', '<script nonce="n0nce-test" ', $tags), 'n0nce-test');

    expect($html)->toContain('<script nonce="n0nce-test">')
        ->and($html)->toContain('d.currentScript && d.currentScript.nonce')
        ->and($html)->toContain('e.nonce = nonce')
        ->and(AfterPaintScripts::split(str_replace('<script ', '<script nonce="x" ', $tags))['scripts'])->toBe(['/build/assets/app.js', '/build/assets/home.js']);
});
