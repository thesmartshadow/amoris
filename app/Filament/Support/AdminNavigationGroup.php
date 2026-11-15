<?php

namespace App\Filament\Support;

use Filament\Support\Contracts\HasLabel;

/**
 * Sidebar groups, in display order.
 */
enum AdminNavigationGroup implements HasLabel
{
    case Orders;
    case Catalog;
    case Content;
    case Customers;
    case Settings;
    case Administration;

    public function getLabel(): string
    {
        return __('admin.nav.'.strtolower($this->name));
    }
}
