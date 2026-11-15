<?php

namespace App\Domain\Auth;

use Spatie\Permission\Models\Role;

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

    /**
     * The shared role every staff account has (seeded by PermissionSeeder).
     */
    public static function staffRole(): Role
    {
        return Role::query()->where('name', self::STAFF_ROLE)->where('guard_name', self::GUARD)->firstOrFail();
    }

    /**
     * @return list<string> permission names of the shared staff role
     */
    public static function staffRolePermissionNames(): array
    {
        return array_values(array_filter(self::staffRole()->permissions->pluck('name')->all(), is_string(...)));
    }

    public function label(): string
    {
        return __('admin.permissions.'.$this->value);
    }

    /**
     * @return array<string, string> value => label, for checkbox lists
     */
    public static function options(): array
    {
        $options = [];

        foreach (self::cases() as $permission) {
            $options[$permission->value] = $permission->label();
        }

        return $options;
    }
}
