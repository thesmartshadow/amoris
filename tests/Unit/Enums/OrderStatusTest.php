<?php

use App\Enums\OrderStatus;

/**
 * The full transition table (DOMAIN.md §2). Every pair not listed here is forbidden.
 *
 * @var array<string, list<string>>
 */
const ALLOWED_ORDER_TRANSITIONS = [
    'new' => ['confirmed', 'cancelled'],
    'confirmed' => ['preparing', 'cancelled'],
    'preparing' => ['completed', 'cancelled'],
    'completed' => [],
    'cancelled' => [],
];

dataset('order status pairs', function () {
    foreach (OrderStatus::cases() as $from) {
        foreach (OrderStatus::cases() as $to) {
            yield "{$from->value} → {$to->value}" => [$from, $to];
        }
    }
});

test('a transition is allowed exactly when the lifecycle table lists it', function (OrderStatus $from, OrderStatus $to) {
    $expected = in_array($to->value, ALLOWED_ORDER_TRANSITIONS[$from->value], true);

    expect($from->canTransitionTo($to))->toBe($expected);
})->with('order status pairs');

test('completed and cancelled are terminal', function (OrderStatus $status) {
    expect($status->isTerminal())->toBeTrue()
        ->and($status->allowedTransitions())->toBe([]);
})->with([OrderStatus::Completed, OrderStatus::Cancelled]);

test('open statuses are not terminal', function (OrderStatus $status) {
    expect($status->isTerminal())->toBeFalse();
})->with([OrderStatus::New, OrderStatus::Confirmed, OrderStatus::Preparing]);
