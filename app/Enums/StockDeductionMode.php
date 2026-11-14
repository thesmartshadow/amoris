<?php

namespace App\Enums;

enum StockDeductionMode: string
{
    case OnPlace = 'on_place';
    case OnConfirm = 'on_confirm';
}
