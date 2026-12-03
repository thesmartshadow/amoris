<?php

namespace App\Providers;

use App\Domain\Auth\AdminGate;
use App\Domain\Settings\SettingsActor;
use App\Http\StoreErrorPages;
use App\Listeners\AuditSettingsChanges;
use App\Policies\MediaPolicy;
use App\Policies\PermissionPolicy;
use App\Policies\RolePolicy;
use App\Support\Preview;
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
     * and add-to-cart / wishlist (every guest add can create a cart row). Per visitor (user, else
     * session) with a higher per-IP ceiling: Iraqi mobile carriers put many customers behind one
     * IP (carrier-grade NAT), so the IP alone must not be the key.
     */
    protected function configureStoreRateLimits(): void
    {
        // P09 (audit S14): a client without a valid session cookie gets a new session id on every
        // request, so it is keyed by its address instead
        $visitor = fn (Request $request): string => match (true) {
            $request->user('web')?->getAuthIdentifier() !== null => 'u:'.$request->user('web')->getAuthIdentifier(),
            // a session that existed before this request (the cookie decrypts to its id): an
            // invented or stale cookie gets a fresh id and is keyed by address (re-audit R5)
            $request->hasSession() && $request->cookies->get((string) config('session.cookie')) === $request->session()->getId() => 's:'.$request->session()->getId(),
            default => 'ip:'.$request->ip(),
        };

        RateLimiter::for('store-lookup', fn (Request $request) => [
            Limit::perMinute(120)->by('lookup:'.$visitor($request)),
            Limit::perMinute(1200)->by('lookup-ip:'.$request->ip()),
        ]);
        RateLimiter::for('store-write', fn (Request $request) => [
            Limit::perMinute(30)->by('write:'.$visitor($request)),
            Limit::perMinute(300)->by('write-ip:'.$request->ip()),
        ]);
        // P09 (audit S14): the search results page (a trigram query per visit) and the listing
        // pages (filters, facets): per visitor, with a per-address ceiling sized for carrier NAT
        RateLimiter::for('store-search', fn (Request $request) => [
            Limit::perMinute(60)->by('search:'.$visitor($request)),
            Limit::perMinute(600)->by('search-ip:'.$request->ip()),
        ]);
        RateLimiter::for('store-browse', fn (Request $request) => [
            Limit::perMinute(600)->by('browse-ip:'.$request->ip()),
        ]);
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

        // the client preview shows the production password rules
        Password::defaults(fn (): ?Password => Preview::productionLike()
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
