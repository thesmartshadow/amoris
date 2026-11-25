<?php

namespace App\Console\Commands;

use App\Enums\HomeSectionType;
use App\Models\Admin;
use App\Models\Brand;
use App\Models\Cart;
use App\Models\Category;
use App\Models\HomeSection;
use App\Models\Order;
use App\Models\Product;
use App\Models\StockMovement;
use App\Models\User;
use Database\Seeders\AdminDemoSeeder;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Spatie\MediaLibrary\MediaCollections\Models\Media;

/**
 * P10a, development only: empties the demo catalog and everything made while testing it, so the
 * real catalog can be imported into a development copy (amoris:import-products). Removed: every
 * product, size, brand and category (with their images), every customer with their carts,
 * wishlists, addresses and orders, the stock ledger, the panel's notifications, and the demo admin
 *
 * accounts (demo-owner@amoris.test, *@demo.amoris.test). Kept: the owner and staff accounts,
 * settings and their log, governorates with their fees, banners, the home layout (its product
 * picks are cleared), permissions. Staging and production never have demo data (the demo seeders
 * refuse any other environment), so the command refuses them too.
 */
#[Signature('amoris:delete-demo-data {--force : Do not ask for confirmation}')]
#[Description('Development only: delete the demo catalog, customers and orders before a real import')]
class DeleteDemoData extends Command
{
    public function handle(): int
    {
        if (! app()->environment(['local', 'testing'])) {
            $this->error('Development only (APP_ENV=local). Staging and production never contain demo data.');

            return self::FAILURE;
        }

        $counts = [
            'products' => Product::query()->count(),
            'brands' => Brand::query()->count(),
            'categories' => Category::query()->count(),
            'customers' => User::query()->count(),
            'orders' => Order::query()->count(),
            'demo admins' => $this->demoAdmins()->count(),
        ];

        $this->table(['What', 'Rows'], collect($counts)->map(fn (int $rows, string $what): array => [$what, $rows])->values()->all());

        if (! $this->option('force') && ! $this->confirm('Delete all of this? Settings, governorates, banners and the real admin accounts stay.')) {
            return self::FAILURE;
        }

        // images first: the media library removes their files (a table delete would leave them)
        Media::query()->whereIn('model_type', [(new Product)->getMorphClass(), (new Brand)->getMorphClass(), (new Category)->getMorphClass()])
            ->get()
            ->each(fn (Media $media) => $media->delete());

        DB::transaction(function (): void {
            StockMovement::query()->delete();
            Order::query()->delete(); // items and status history cascade
            Cart::query()->delete(); // cart items cascade
            User::query()->delete(); // addresses and wishlists cascade
            Product::query()->delete(); // sizes, category links and home picks cascade
            Brand::query()->delete();
            Category::query()->whereNotNull('parent_id')->delete();
            Category::query()->delete();
            DB::table('notifications')->where('notifiable_type', (new Admin)->getMorphClass())->delete();
            $this->demoAdmins()->get()->each(fn (Admin $admin) => $admin->delete());

            HomeSection::query()->where('type', HomeSectionType::NightStory)->get()->each(function (HomeSection $story): void {
                $story->update(['settings' => [...($story->settings ?? []), 'story_products' => ['men' => null, 'women' => null]]]);
            });
        });

        Cache::flush();

        $this->info('Demo data deleted. Next: php artisan amoris:import-products <file> --dry-run');

        return self::SUCCESS;
    }

    /**
     * @return Builder<Admin>
     */
    private function demoAdmins(): Builder
    {
        return Admin::query()->where(fn ($query) => $query
            ->where('email', AdminDemoSeeder::EMAIL)
            ->orWhere('email', 'like', '%@demo.amoris.test'));
    }
}
