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
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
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
