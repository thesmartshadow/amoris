<?php

namespace App\Enums;

enum DeliveryFeeMode: string
{
    case PerGovernorate = 'per_governorate';
    case Flat = 'flat';
    case OnCall = 'on_call';
}
