<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Store owner (seeded admin)
    |--------------------------------------------------------------------------
    |
    | Database\Seeders\OwnerSeeder creates the owner account from these
    | values. Nothing is seeded when the email or password is empty.
    |
    */

    /*
    | Business timezone: the database and the app stay in UTC; dates shown to people and the
    | order-number year use the store's local time.
    */

    'timezone' => env('STORE_TIMEZONE', 'Asia/Baghdad'),

    'owner' => [
        'name' => env('OWNER_NAME', 'Store Owner'),
        'email' => env('OWNER_EMAIL'),
        'password' => env('OWNER_PASSWORD'),
    ],

];
