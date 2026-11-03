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

    'owner' => [
        'name' => env('OWNER_NAME', 'Store Owner'),
        'email' => env('OWNER_EMAIL'),
        'password' => env('OWNER_PASSWORD'),
    ],

];
