<?php

return [
    'nav' => [
        'orders' => 'Orders',
        'catalog' => 'Catalog',
        'content' => 'Store content',
        'customers' => 'Customers',
        'settings' => 'Settings',
        'administration' => 'Administration',
    ],

    'locale' => [
        'switch_hint' => 'Change the panel language',
    ],

    'common' => [
        'yes' => 'Yes',
        'no' => 'No',
        'arabic' => 'Arabic',
        'english' => 'English',
        'created_at' => 'Created',
        'updated_at' => 'Last updated',
        'active' => 'Active',
        'sort' => 'Order',
        'saved' => 'Saved',
        'not_allowed' => 'You are not allowed to do this.',
    ],

    'permissions' => [
        'products' => [
            'view' => 'View products and the stock log',
            'create' => 'Add products',
            'update' => 'Edit products, sizes and prices',
            'delete' => 'Delete products',
        ],
        'stock' => ['update' => 'Adjust stock (add/remove with a reason)'],
        'catalog' => ['manage' => 'Manage brands and categories'],
        'orders' => [
            'view' => 'View orders',
            'update' => 'Handle orders (confirm, prepare, complete, cancel, delivery fee)',
        ],
        'payments' => ['update' => 'Record collected cash (paid)'],
        'dashboard' => ['finance' => 'See amounts and revenue on the dashboard'],
        'customers' => ['view' => 'View customers and their addresses'],
        'governorates' => ['manage' => 'Manage governorates and delivery fees'],
        'content' => ['manage' => 'Manage banners and home sections'],
        'settings' => ['manage' => 'Edit store settings'],
        'admins' => ['manage' => 'Manage staff accounts'],
    ],

    'admins' => [
        'label' => 'Admin account',
        'plural' => 'Admin accounts',
        'name' => 'Name',
        'email' => 'Email',
        'password' => 'Password',
        'password_help_edit' => 'Leave empty to keep the current password.',
        'is_active' => 'Account active',
        'is_active_help' => 'A deactivated account cannot sign in to the panel.',
        'role' => 'Role',
        'roles' => [
            'owner' => 'Store owner',
            'staff' => 'Staff',
        ],
        'role_help' => 'The owner holds every permission. The store always keeps at least one active owner.',
        'extra_permissions' => 'Extra permissions for this account',
        'extra_permissions_help' => 'On top of the shared staff permissions. You cannot grant a permission you do not hold.',
        'staff_role_permissions' => 'Shared staff permissions',
        'last_owner' => 'Not possible: the store must keep at least one active owner.',
        'self_edit' => 'Your own account is edited on the profile page.',
        'permissions_count' => 'Permissions',
    ],

    'staff_role' => [
        'title' => 'Staff permissions',
        'permissions' => 'What every staff member can do',
        'help' => 'Applies to every staff account. Add permissions for one account on that account’s page.',
    ],
];
