<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Store owner (seeded admin)
    |--------------------------------------------------------------------------
    |
    | Database\Seeders\OwnerSeeder creates the owner account from these
    | values. Nothing is seeded when the email or password is empty.
    |
    */

    /*
    | Business timezone: the database and the app stay in UTC; dates shown to people and the
    | order-number year use the store's local time.
    */

    'timezone' => env('STORE_TIMEZONE', 'Asia/Baghdad'),

    'owner' => [
        'name' => env('OWNER_NAME', 'Store Owner'),
        'email' => env('OWNER_EMAIL'),
        'password' => env('OWNER_PASSWORD'),
    ],

    /*
    | P09 security headers (App\Http\Middleware\SecurityHeaders). The CSP is nonce-based and on by
    | default (never while the Vite dev server runs: HMR needs eval + websockets). CSP_REPORT_ONLY
    | sends it as Content-Security-Policy-Report-Only for a rollout. HSTS: production + HTTPS only.
    */

    'security' => [
        'csp' => (bool) env('CSP_ENABLED', true),
        'csp_report_only' => (bool) env('CSP_REPORT_ONLY', false),
        'hsts_max_age' => (int) env('HSTS_MAX_AGE', 31536000),
        // P09 (audit S4): the reverse proxy / CDN in front of the app, comma-separated IPs or CIDRs
        // ('*' = any, only when nothing else can reach the app). Empty = trust no proxy.
        'trusted_proxies' => env('TRUSTED_PROXIES', ''),
    ],

    /*
    | P09 SEO: false on a copy that must stay out of search engines (staging): /robots.txt then
    | disallows everything.
    */

    'seo' => [
        'indexable' => (bool) env('SEO_INDEXABLE', true),
    ],

];
