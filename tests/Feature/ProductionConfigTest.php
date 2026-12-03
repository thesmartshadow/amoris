<?php

use App\Http\Middleware\TrustProxies;
use App\Logging\RedactPersonalData;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Middleware\TrustHosts;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\Process\Process;

// P09: production defaults that do not depend on someone remembering an .env line.

/** Evaluates a config file the way a production process would (fresh PHP, given env). */
function productionConfig(string $file, string $key, array $env = []): mixed
{
    $process = new Process(
        ['php', '-r', "require 'vendor/autoload.php'; new Illuminate\\Foundation\\Application(getcwd()); echo json_encode((require 'config/{$file}.php')['{$key}']);"],
        base_path(),
        ['APP_ENV' => 'production', 'SESSION_SECURE_COOKIE' => false, 'APP_DEBUG' => false, ...$env],
    );
    $process->mustRun();

    return json_decode($process->getOutput(), true);
}

test('session cookies are Secure in production unless explicitly turned off, HttpOnly and SameSite=Lax', function () {
    expect(productionConfig('session', 'secure'))->toBeTrue()
        ->and(productionConfig('session', 'secure', ['APP_ENV' => 'local']))->toBeFalse()
        ->and(productionConfig('session', 'http_only'))->toBeTrue()
        ->and(productionConfig('session', 'same_site'))->toBe('lax')
        ->and(productionConfig('app', 'debug'))->toBeFalse();
});

test('the LAN-preview profile can never switch off history encryption in production (P10a-fixes)', function () {
    expect(productionConfig('amoris', 'security', ['AMORIS_LAN_PREVIEW' => 'true'])['lan_preview'])->toBeFalse()
        ->and(productionConfig('amoris', 'security', ['AMORIS_LAN_PREVIEW' => 'true', 'APP_ENV' => false])['lan_preview'])->toBeFalse()
        ->and(productionConfig('amoris', 'security')['lan_preview'])->toBeFalse()
        ->and(productionConfig('amoris', 'security', ['AMORIS_LAN_PREVIEW' => 'true', 'APP_ENV' => 'local'])['lan_preview'])->toBeTrue();
});

test('the client-preview flag is ignored in production: no reset, no banner, staging and Secure cookies as configured (Render preview)', function () {
    // APP_ENV=production with AMORIS_PREVIEW=true: the flag counts for nothing
    expect(productionConfig('amoris', 'preview', ['AMORIS_PREVIEW' => 'true'])['enabled'])->toBeFalse()
        ->and(productionConfig('amoris', 'preview', ['AMORIS_PREVIEW' => 'true', 'APP_ENV' => false])['enabled'])->toBeFalse()
        ->and(productionConfig('amoris', 'staging', ['AMORIS_PREVIEW' => 'true'])['enabled'])->toBeFalse()
        ->and(productionConfig('amoris', 'seo', ['AMORIS_PREVIEW' => 'true'])['indexable'])->toBeTrue()
        ->and(productionConfig('session', 'secure', ['AMORIS_PREVIEW' => 'true']))->toBeTrue();

    // the preview itself (APP_ENV=staging on Render): private, out of search engines, Secure cookies
    $preview = ['AMORIS_PREVIEW' => 'true', 'APP_ENV' => 'staging'];
    expect(productionConfig('amoris', 'preview', $preview)['enabled'])->toBeTrue()
        ->and(productionConfig('amoris', 'staging', $preview)['enabled'])->toBeTrue()
        ->and(productionConfig('amoris', 'seo', $preview)['indexable'])->toBeFalse()
        ->and(productionConfig('session', 'secure', $preview))->toBeTrue()
        ->and(productionConfig('amoris', 'preview', ['APP_ENV' => 'staging'])['enabled'])->toBeFalse();
});

test('forwarded headers count only from the configured proxies', function () {
    $request = Request::create('http://amoris.test/ar', server: ['REMOTE_ADDR' => '10.0.0.5', 'HTTP_X_FORWARDED_FOR' => '203.0.113.9']);

    config(['amoris.security.trusted_proxies' => '']);
    (new TrustProxies)->handle($request, fn () => response('ok'));
    expect($request->ip())->toBe('10.0.0.5');

    config(['amoris.security.trusted_proxies' => '10.0.0.0/8, 192.168.1.1']);
    $request = Request::create('http://amoris.test/ar', server: ['REMOTE_ADDR' => '10.0.0.5', 'HTTP_X_FORWARDED_FOR' => '203.0.113.9']);
    (new TrustProxies)->handle($request, fn () => response('ok'));
    expect($request->ip())->toBe('203.0.113.9');
});

test('the app answers only its own host in production (TrustHosts in the global stack)', function () {
    expect(app(Kernel::class)->hasMiddleware(TrustHosts::class))->toBeTrue()
        ->and(app(Kernel::class)->hasMiddleware(TrustProxies::class))->toBeTrue();
});

test('log files redact contact data and query bindings are masked (DOMAIN §6.10)', function () {
    expect(config('logging.channels.single.tap'))->toContain(RedactPersonalData::class)
        ->and(config('logging.channels.daily.tap'))->toContain(RedactPersonalData::class)
        ->and(config('database.connections.pgsql.mask_bindings_in_exception_messages'))->toBeTrue();

    $path = storage_path('logs/redaction-test.log');
    @unlink($path);
    config(['logging.channels.single.path' => $path]);
    Log::forgetChannel('single');
    Log::channel('single')->error('placing order for zahra@example.iq failed', ['phone' => '07701234567']);
    Log::forgetChannel('single');

    expect(file_get_contents($path))->toContain('[email]', '[phone]')->not->toContain('zahra@', '07701234567');
    @unlink($path);
});
