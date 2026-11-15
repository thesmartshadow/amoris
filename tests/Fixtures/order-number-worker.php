<?php

/**
 * Child process for OrderNumberGeneratorTest: boots the app against the test database and prints
 * `count` order numbers, one per line. Run with APP_ENV=testing DB_DATABASE=amoris_test.
 */

use App\Domain\Orders\OrderNumberGenerator;
use Illuminate\Contracts\Console\Kernel;

require __DIR__.'/../../vendor/autoload.php';

$app = require __DIR__.'/../../bootstrap/app.php';
$app->make(Kernel::class)->bootstrap();

$count = (int) ($argv[1] ?? 1);
$generator = $app->make(OrderNumberGenerator::class);

for ($i = 0; $i < $count; $i++) {
    echo $generator->next(now()), PHP_EOL;
}
