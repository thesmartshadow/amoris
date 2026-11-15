<?php

use App\Enums\CancelPolicy;
use App\Enums\OrderStatus;

test('a customer may cancel only in the statuses the policy allows', function (CancelPolicy $policy, OrderStatus $status, bool $allowed) {
    expect($policy->allowsCustomerCancel($status))->toBe($allowed);
})->with([
    'none / new' => [CancelPolicy::None, OrderStatus::New, false],
    'none / confirmed' => [CancelPolicy::None, OrderStatus::Confirmed, false],
    'new / new' => [CancelPolicy::New, OrderStatus::New, true],
    'new / confirmed' => [CancelPolicy::New, OrderStatus::Confirmed, false],
    'new / preparing' => [CancelPolicy::New, OrderStatus::Preparing, false],
    'confirmed / new' => [CancelPolicy::Confirmed, OrderStatus::New, true],
    'confirmed / confirmed' => [CancelPolicy::Confirmed, OrderStatus::Confirmed, true],
    'confirmed / preparing' => [CancelPolicy::Confirmed, OrderStatus::Preparing, false],
    'confirmed / completed' => [CancelPolicy::Confirmed, OrderStatus::Completed, false],
    'confirmed / cancelled' => [CancelPolicy::Confirmed, OrderStatus::Cancelled, false],
]);
