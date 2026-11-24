{{--
    P09 (a11y A7): the static error page, for what the brand error page (StoreErrorPages) does not
    answer — form posts, the admin, a database or Redis outage. No database, session or settings:
    the language comes from the URL (/en/… English, anything else Arabic), the copy from lang/*.json.
--}}
@php
    $locale = request()->segment(1) === 'en' ? 'en' : 'ar';
    $copy = $copy ?? $code;
@endphp
<!doctype html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>{{ __("store.error.{$copy}.title", [], $locale) }} · AMORIS</title>
    <style>
        html { background: #0f1a33; color: #f4efe6; }
        body { margin: 0; min-height: 100vh; display: grid; place-items: center; font-family: 'Readex Pro', 'Segoe UI', Tahoma, 'Noto Sans Arabic', sans-serif; }
        main { max-width: 34rem; padding: 4rem 1.5rem; display: grid; gap: 1.25rem; justify-items: start; }
        .code { color: #c8a588; font-size: .875rem; font-variant-numeric: tabular-nums; }
        h1 { margin: 0; font-size: clamp(1.75rem, 4vw, 2.5rem); line-height: 1.3; font-weight: 500; }
        p { margin: 0; line-height: 1.8; color: rgb(244 239 230 / .85); }
        a { color: #f4efe6; border: 1px solid #c8a588; padding: .75rem 1.25rem; text-decoration: none; min-height: 2.75rem; box-sizing: border-box; }
        a:focus-visible { outline: 1px solid #c8a588; outline-offset: 4px; }
    </style>
</head>
<body>
    <main>
        <p class="code">{{ __('store.error.code', ['code' => $code], $locale) }}</p>
        <h1>{{ __("store.error.{$copy}.title", [], $locale) }}</h1>
        <p>{{ __("store.error.{$copy}.body", [], $locale) }}</p>
        <a href="/{{ $locale }}">{{ __('store.error.home', [], $locale) }}</a>
    </main>
</body>
</html>
