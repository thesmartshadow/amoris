<?php

/*
| Client preview on Render (phase/preview-render, docs/PREVIEW-RENDER.md). AMORIS_PREVIEW=true is
| ignored when APP_ENV=production, whatever else the environment says (ProductionConfigTest), and
| the container refuses to start with both (docker/preview/entrypoint.sh).
*/
$preview = (bool) env('AMORIS_PREVIEW', false) && env('APP_ENV', 'production') !== 'production';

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
        // P10a-fixes: the LAN phone preview (compose.lan.yaml, scripts/design/lan-serve.sh) is plain
        // http on a LAN address, which browsers do not treat as a secure context: no crypto.subtle,
        // so Inertia cannot encrypt history and every signed-in page hangs. The preview turns that
        // encryption off (App\Http\Middleware\EncryptSignedInHistory). Never in production: the
        // flag is ignored there, whatever the environment says (ProductionConfigTest).
        'lan_preview' => (bool) env('AMORIS_LAN_PREVIEW', false) && env('APP_ENV', 'production') !== 'production',
    ],

    /*
    | P10a STAGING: one switch for a copy that must stay private and out of search engines — HTTP
    | basic auth on every request except /up (App\Http\Middleware\StagingGate, and nginx for static
    | files), `X-Robots-Tag: noindex, nofollow` on every response and /robots.txt "Disallow: /".
    */

    'staging' => [
        // the client preview is always private
        'enabled' => (bool) env('APP_STAGING', false) || $preview,
        'user' => env('STAGING_USER'),
        'password' => env('STAGING_PASSWORD'),
    ],

    /*
    | P09 SEO: false on a copy that must stay out of search engines: /robots.txt then disallows
    | everything. Always false while STAGING is on.
    */

    'seo' => [
        'indexable' => (bool) env('SEO_INDEXABLE', true) && ! (bool) env('APP_STAGING', false) && ! $preview,
    ],

    /*
    | Client preview (Render): demo data reset on every start and daily at 04:00 Baghdad time
    | (amoris:preview-reset), a «preview» banner on the store and the admin, production-like
    | security (HTTPS-only headers, Secure cookies, production password rules). The two demo
    | accounts come from the environment (Render env vars, never committed) so they survive the
    | daily reset; the owner's authenticator is enrolled with PREVIEW_OWNER_TOTP_SECRET.
    */

    'preview' => [
        'enabled' => $preview,
        'owner' => [
            'name' => env('PREVIEW_OWNER_NAME', 'مالك المتجر'),
            'email' => env('PREVIEW_OWNER_EMAIL'),
            'password' => env('PREVIEW_OWNER_PASSWORD'),
            'totp_secret' => env('PREVIEW_OWNER_TOTP_SECRET'),
        ],
        'customer' => [
            'name' => env('PREVIEW_CUSTOMER_NAME', 'زبون تجريبي'),
            'email' => env('PREVIEW_CUSTOMER_EMAIL'),
            'password' => env('PREVIEW_CUSTOMER_PASSWORD'),
        ],
    ],

    /*
    | P10a monitoring. /up checks the database and Redis; with `require_workers` (production) also
    | that the scheduler (≤ 3 min) and the queue worker (≤ 15 min) left a heartbeat, so an uptime
    | monitor on /up notices a stopped worker too. amoris:monitor (every 5 minutes) e-mails
    | `alert_emails` about new failed jobs, low disk space and a stuck queue.
    */

    'monitoring' => [
        'require_workers' => (bool) env('HEALTH_REQUIRE_WORKERS', false),
        'alert_emails' => array_values(array_filter(array_map('trim', explode(',', (string) env('OPS_ALERT_EMAILS', ''))))),
        'disk_min_free_percent' => (int) env('DISK_ALERT_PERCENT', 15),
        'disk_min_free_gb' => (int) env('DISK_ALERT_GB', 3),
        'queue_max_backlog' => (int) env('QUEUE_ALERT_BACKLOG', 200),
    ],

];
