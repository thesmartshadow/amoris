<?php

use App\Actions\Dev\RecordPhonePerf;
use Illuminate\Support\Facades\Route;

/**
 * @return array<string, mixed>
 */
function phonePerfSample(array $overrides = []): array
{
    $stats = ['frames' => 120, 'fps' => 58.2, 'p50' => 16.6, 'p95' => 21.0, 'max' => 34.0, 'js_p50' => 3.1, 'js_p95' => 6.0, 'long_tasks' => 0, 'long_max' => 0];

    return array_replace([
        'v' => 1,
        'session' => 'abc123def4',
        'kind' => 'summary',
        'page' => '/ar/design-lab/night',
        'tier' => 'mid',
        'perf' => 'all',
        'dpr' => 1.5,
        'device_dpr' => 2.625,
        'viewport' => ['w' => 412, 'h' => 915],
        'gpu' => 'Mali-G68',
        'ua' => 'Mozilla/5.0 (Linux; Android 14)',
        't' => 5000,
        'ready_ms' => 2100,
        'startup_long_max' => 180,
        'hidden' => false,
        'window' => [...$stats, 'ticks' => 300, 'heap_mb' => 41.2],
        'loaf' => [['dur' => 120.0, 'blocking' => 70.0, 'script' => '/build/assets/night-scene.js', 'invoker' => 'FrameRequestCallback']],
    ], $overrides);
}

function postPhonePerf(mixed $test, array|string $body): mixed
{
    return $test->call('POST', '/__dev/phone-perf', [], [], [], ['CONTENT_TYPE' => 'text/plain'], is_string($body) ? $body : json_encode($body));
}

// The telemetry route is dev tooling: it must not exist in any other environment.
test('the phone telemetry route does not exist outside the local environment', function () {
    expect(app()->isLocal())->toBeFalse();

    postPhonePerf($this, phonePerfSample())->assertNotFound();
    expect(Route::has('dev.phone-perf'))->toBeFalse();
});

describe('in the local environment', function () {
    beforeEach(function () {
        $this->app->detectEnvironment(fn () => 'local');
        Route::middleware('web')->group(base_path('routes/dev.php'));
        $this->log = tempnam(sys_get_temp_dir(), 'phone-perf');
        $this->app->instance(RecordPhonePerf::class, new RecordPhonePerf($this->log));
    });

    afterEach(fn () => @unlink($this->log));

    test('a valid sample is appended as one JSON line', function () {
        postPhonePerf($this, phonePerfSample())->assertNoContent();
        postPhonePerf($this, phonePerfSample(['kind' => 'final']))->assertNoContent();

        $lines = file($this->log, FILE_IGNORE_NEW_LINES);
        expect($lines)->toHaveCount(2);
        expect(json_decode($lines[0], true))->toMatchArray(['kind' => 'summary', 'tier' => 'mid', 'gpu' => 'Mali-G68']);
    });

    test('unknown keys are rejected at the top level and nested', function (array $sample) {
        postPhonePerf($this, $sample)->assertStatus(302);
        expect(filesize($this->log))->toBe(0);
    })->with([
        'top level' => [phonePerfSample(['extra' => 1])],
        'nested' => [phonePerfSample(['viewport' => ['w' => 1, 'h' => 1, 'z' => 1]])],
        'wrong type' => [phonePerfSample(['tier' => 'ultra'])],
    ]);

    test('a body that is not a JSON object, or too large, is refused', function () {
        postPhonePerf($this, 'not json')->assertStatus(422);
        postPhonePerf($this, '"a string"')->assertStatus(422);
        postPhonePerf($this, str_repeat(' ', 17000))->assertStatus(413);
        expect(filesize($this->log))->toBe(0);
    });

    test('it is rate limited', function () {
        foreach (range(1, 60) as $i) {
            postPhonePerf($this, phonePerfSample())->assertNoContent();
        }
        postPhonePerf($this, phonePerfSample())->assertTooManyRequests();
    });
});

describe('the live quality log (P04)', function () {
    beforeEach(function () {
        $this->app->detectEnvironment(fn () => 'local');
        Route::middleware('web')->group(base_path('routes/dev.php'));
        $this->log = tempnam(sys_get_temp_dir(), 'phone-perf');
        $this->app->instance(RecordPhonePerf::class, new RecordPhonePerf($this->log));
    });

    afterEach(fn () => @unlink($this->log));

    test('start rung, rung now and every step are recorded', function () {
        // a pinned lab rung reports 'forced L2' (run 2 lost every pinned row to a lowercase-only rule)
        postPhonePerf($this, phonePerfSample(['quality' => ['start' => 2, 'level' => 2, 'pinned' => true, 'reason' => 'forced L2', 'steps' => []]]))->assertNoContent();
        $quality = ['start' => 3, 'level' => 5, 'pinned' => false, 'reason' => 'phone gpu-tier 1', 'steps' => [
            ['at' => 2100, 'from' => 3, 'to' => 4, 'reason' => 'slow', 'ratio' => 1.6],
            ['at' => 3900, 'from' => 4, 'to' => 5, 'reason' => 'slow', 'ratio' => 1.31],
        ]];

        postPhonePerf($this, phonePerfSample(['quality' => $quality]))->assertNoContent();

        $lines = explode("\n", trim((string) file_get_contents($this->log)));
        $line = json_decode(end($lines), true);
        expect($line['quality']['steps'][1]['to'])->toBe(5)->and($line['quality']['start'])->toBe(3)->and($lines)->toHaveCount(2);
    });

    test('unknown quality keys and reasons are rejected (validation redirect, as for the other keys)', function () {
        postPhonePerf($this, phonePerfSample(['quality' => ['start' => 3, 'level' => 3, 'pinned' => false, 'reason' => 'x', 'steps' => [], 'extra' => 1]]))->assertStatus(302);
        postPhonePerf($this, phonePerfSample(['quality' => ['start' => 3, 'level' => -1, 'pinned' => false, 'reason' => 'x', 'steps' => [
            ['at' => 1, 'from' => 8, 'to' => -1, 'reason' => 'bored', 'ratio' => 2],
        ]]]))->assertStatus(302);
        expect((string) file_get_contents($this->log))->toBe('');
    });
});

describe('startup steps and per-scene longest task (P04)', function () {
    beforeEach(function () {
        $this->app->detectEnvironment(fn () => 'local');
        Route::middleware('web')->group(base_path('routes/dev.php'));
        $this->log = tempnam(sys_get_temp_dir(), 'phone-perf');
        $this->app->instance(RecordPhonePerf::class, new RecordPhonePerf($this->log));
    });

    afterEach(fn () => @unlink($this->log));

    test('timed startup steps and a pinned-rung benchmark are recorded', function () {
        $stats = ['frames' => 120, 'fps' => 59.0, 'p50' => 16.6, 'p95' => 20.0, 'max' => 30.0, 'js_p50' => 3.0, 'js_p95' => 5.0, 'long_tasks' => 1, 'long_max' => 58];
        $sample = phonePerfSample([
            'kind' => 'bench',
            'startup' => [['name' => 'compile night-bottle', 'ms' => 42, 'at' => 1830], ['name' => 'env-capture-men', 'ms' => 31]],
            'bench' => ['id' => 'abcd1234', 'run' => 1, 'runs' => 6, 'config' => 'L2', 'scenes' => [
                ['name' => 'pour', 'ms' => 3000, 'top' => '58ms night-scene.js FrameRequestCallback', ...$stats],
            ]],
        ]);

        postPhonePerf($this, $sample)->assertNoContent();

        $line = json_decode(trim((string) file_get_contents($this->log)), true);
        expect($line['startup'][0]['name'])->toBe('compile night-bottle')
            ->and($line['startup'][0]['at'])->toBe(1830)
            ->and($line['bench']['config'])->toBe('L2')
            ->and($line['bench']['scenes'][0]['top'])->toContain('FrameRequestCallback');
    });
});
