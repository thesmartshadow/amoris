<?php

namespace App\Providers;

use App\Domain\Auth\AdminGate;
use App\Domain\Settings\SettingsActor;
use App\Http\StoreErrorPages;
use App\Listeners\AuditSettingsChanges;
use App\Policies\MediaPolicy;
use App\Policies\PermissionPolicy;
use App\Policies\RolePolicy;
use Carbon\CarbonImmutable;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Inertia\Inertia;
use Spatie\MediaLibrary\MediaCollections\Models\Media;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // Holds the diff between SavingSettings and SettingsSaved.
        $this->app->singleton(AuditSettingsChanges::class);
        // Who is saving settings (SaveSettings); scoped so it never leaks between requests/jobs.
        $this->app->scoped(SettingsActor::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();

        Gate::before(AdminGate::before(...));
        Gate::policy(Role::class, RolePolicy::class);
        Gate::policy(Permission::class, PermissionPolicy::class);
        Gate::policy(Media::class, MediaPolicy::class);

        Inertia::handleExceptionsUsing(new StoreErrorPages);

        $this->configureStoreRateLimits();
    }

    /**
     * Storefront JSON + writes (P05): typing in the search overlay, the filter sheet's live count,
     * and add-to-cart / wishlist (every guest add can create a cart row). Per IP.
     */
    protected function configureStoreRateLimits(): void
    {
        RateLimiter::for('store-lookup', fn (Request $request) => Limit::perMinute(120)->by($request->ip()));
        RateLimiter::for('store-write', fn (Request $request) => Limit::perMinute(30)->by($request->ip()));
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        // Writing a non-fillable attribute (money, status, role…) throws instead of being dropped.
        Model::preventSilentlyDiscardingAttributes(! app()->isProduction());

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
