<?php

use App\Domain\Orders\OrderNumberGenerator;
use App\Settings\OrderSettings;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Symfony\Component\Process\Process;

function orderNumbers(): OrderNumberGenerator
{
    app()->forgetInstance(OrderSettings::class);

    return app(OrderNumberGenerator::class);
}

it('formats the default AM-YEAR-000123 number', function () {
    expect(orderNumbers()->format(123, CarbonImmutable::parse('2026-06-01 10:00', 'UTC')))->toBe('AM-2026-000123');
});

it('follows the prefix, year and padding settings', function () {
    $settings = app(OrderSettings::class);
    $settings->number_prefix = 'AMR';
    $settings->include_year = false;
    $settings->padding = 4;
    $settings->save();

    expect(orderNumbers()->format(7, CarbonImmutable::parse('2026-06-01')))->toBe('AMR-0007');
});

it('never truncates a sequence longer than the padding', function () {
    expect(orderNumbers()->format(12_345_678, CarbonImmutable::parse('2026-06-01')))->toBe('AM-2026-12345678');
});

it('takes the year from Baghdad time, not UTC', function () {
    $placedAt = CarbonImmutable::parse('2026-12-31 22:30', 'UTC');

    expect(orderNumbers()->format(1, $placedAt))->toBe('AM-2027-000001');
});

it('draws consecutive numbers from the sequence', function () {
    $start = (int) DB::scalar('SELECT last_value FROM order_number_seq');
    $generator = orderNumbers();

    $first = $generator->next(CarbonImmutable::parse('2026-06-01'));
    $second = $generator->next(CarbonImmutable::parse('2026-06-01'));

    expect((int) substr($second, -6))->toBe((int) substr($first, -6) + 1)
        ->and((int) substr($first, -6))->toBeGreaterThanOrEqual($start);
});

it('never hands out the same number to parallel workers', function () {
    $workers = collect(range(1, 6))->map(function () {
        $process = new Process(
            [PHP_BINARY, base_path('tests/Fixtures/order-number-worker.php'), '25'],
            base_path(),
            ['APP_ENV' => 'testing', 'DB_DATABASE' => (string) DB::connection()->getDatabaseName(), 'CACHE_STORE' => 'array'],
        );
        $process->start();

        return $process;
    });

    $numbers = $workers->flatMap(function (Process $process) {
        $process->wait();
        expect($process->getExitCode())->toBe(0, $process->getErrorOutput());

        return array_filter(explode(PHP_EOL, $process->getOutput()));
    });

    expect($numbers)->toHaveCount(150)
        ->and($numbers->unique())->toHaveCount(150);
});
