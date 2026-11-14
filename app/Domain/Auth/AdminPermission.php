<?php

namespace App\Domain\Auth;

/**
 * Admin-panel permissions (spatie/laravel-permission, guard `admin`). The owner holds all of them
 * implicitly (Gate::before); staff get the operational subset in STAFF_DEFAULTS, and the owner can
 * grant more per staff member.
 */
enum AdminPermission: string
{
    case ProductsView = 'products.view';
    case ProductsCreate = 'products.create';
    case ProductsUpdate = 'products.update';
    case ProductsDelete = 'products.delete';
    case StockUpdate = 'stock.update';
    case CatalogManage = 'catalog.manage';
    case OrdersView = 'orders.view';
    case OrdersUpdate = 'orders.update';
    case PaymentsUpdate = 'payments.update';
    case DashboardFinance = 'dashboard.finance';
    case CustomersView = 'customers.view';
    case GovernoratesManage = 'governorates.manage';
    case ContentManage = 'content.manage';
    case SettingsManage = 'settings.manage';
    case AdminsManage = 'admins.manage';

    public const string GUARD = 'admin';

    public const string STAFF_ROLE = 'staff';

    /** @var list<self> */
    public const array STAFF_DEFAULTS = [self::OrdersView, self::OrdersUpdate, self::ProductsView, self::StockUpdate];
}
