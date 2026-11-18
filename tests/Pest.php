<?php

use App\Domain\Auth\AdminPermission;
use App\Enums\AdminRole;
use App\Models\Admin;
use App\Models\Brand;
use App\Models\Product;
use App\Models\ProductVariant;
use Tests\ConcurrencyTestCase;
use Tests\TestCase;

/*
|--------------------------------------------------------------------------
| Test Case
|--------------------------------------------------------------------------
|
| The closure you provide to your test functions is always bound to a specific PHPUnit test
| case class. By default, that class is "PHPUnit\Framework\TestCase". Of course, you may
| need to change it using the "pest()" function to bind different classes or traits.
|
*/

pest()->extend(TestCase::class)
    ->in('Feature');

pest()->extend(ConcurrencyTestCase::class)
    ->in('Concurrency');

require_once __DIR__.'/Support/Checkout.php';

/*
|--------------------------------------------------------------------------
| Expectations
|--------------------------------------------------------------------------
|
| When you're writing tests, you often need to check that values meet certain conditions. The
| "expect()" function gives you access to a set of "expectations" methods that you can use
| to assert different things. Of course, you may extend the Expectation API at any time.
|
*/

expect()->extend('toBeOne', function () {
    return $this->toBe(1);
});

/*
|--------------------------------------------------------------------------
| Functions
|--------------------------------------------------------------------------
|
| While Pest is very powerful out-of-the-box, you may have some testing code specific to your
| project that you don't want to repeat in every file. Here you can also expose helpers as
| global functions to help you to reduce the number of lines of code in your test files.
|
*/

/**
 * An active owner account (seed PermissionSeeder first when staff are involved).
 */
function owner(): Admin
{
    return Admin::factory()->owner()->create();
}

/**
 * An active staff account with the shared staff role plus the given extra permissions.
 */
function staffWith(AdminPermission ...$extra): Admin
{
    $staff = Admin::factory()->create(['role' => AdminRole::Staff]);
    $staff->assignRole(AdminPermission::STAFF_ROLE);
    $staff->givePermissionTo(array_map(fn (AdminPermission $permission) => $permission->value, $extra));

    return $staff->fresh() ?? $staff;
}

/**
 * A product on sale with one size per entry: [size_ml => [price, stock]] (stock 0 = sold out).
 *
 * @param  array<string, mixed>  $attributes
 * @param  array<int, array{0: int, 1: int}>  $sizes
 */
function perfume(array $attributes = [], array $sizes = [50 => [50_000, 5]], ?Brand $brand = null): Product
{
    $product = Product::factory()->for($brand ?? Brand::factory())->create($attributes);

    foreach ($sizes as $ml => [$price, $stock]) {
        $variant = ProductVariant::factory()->for($product);
        ($stock > 0 ? $variant->withStock($stock) : $variant)->create(['size_ml' => $ml, 'price' => $price]);
    }

    return $product->refresh();
}
