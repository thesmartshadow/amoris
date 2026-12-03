<?php

namespace App\Providers\Filament;

use App\Filament\Auth\AdminAppAuthentication;
use App\Filament\Pages\Auth\EditProfile;
use App\Filament\Pages\Auth\Login;
use App\Filament\Support\AdminNavigationGroup;
use App\Filament\Support\AmorisPalette;
use App\Filament\Support\InitialsAvatarProvider;
use App\Http\Controllers\Admin\PrintOrder;
use App\Http\Controllers\Admin\SwitchAdminLocale;
use App\Http\Middleware\EndRevokedAdminSession;
use App\Http\Middleware\NoIndex;
use App\Http\Middleware\RequireAdminMultiFactor;
use App\Http\Middleware\SetAdminLocale;
use App\Livewire\AdminDatabaseNotifications;
use App\Support\Preview;
use Filament\FontProviders\LocalFontProvider;
use Filament\Http\Middleware\Authenticate;
use Filament\Http\Middleware\AuthenticateSession;
use Filament\Http\Middleware\DisableBladeIconComponents;
use Filament\Http\Middleware\DispatchServingFilamentEvent;
use Filament\Navigation\NavigationGroup;
use Filament\Pages\Dashboard;
use Filament\Panel;
use Filament\PanelProvider;
use Filament\Support\Colors\Color;
use Filament\View\PanelsRenderHook;
use Illuminate\Contracts\View\View;
use Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse;
use Illuminate\Cookie\Middleware\EncryptCookies;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Routing\Middleware\SubstituteBindings;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Route;
use Illuminate\View\Middleware\ShareErrorsFromSession;
use Outerweb\FilamentTranslatableFields\TranslatableFieldsPlugin;

class AdminPanelProvider extends PanelProvider
{
    public function panel(Panel $panel): Panel
    {
        return $panel
            ->default()
            ->id('admin')
            ->path('admin')
            // Filament's login throttles to 5 attempts per minute per IP (AdminLoginThrottleTest);
            // App\Filament\Pages\Auth\Login adds the per-account cap across addresses (P09)
            ->login(Login::class)
            ->profile(EditProfile::class, isSimple: false)
            // P09: authenticator app (TOTP) + 8 recovery codes. "Required" is on for the whole panel
            // (Filament registers the set-up page and its middleware while routes load, before
            // anyone signs in); RequireAdminMultiFactor narrows it to owners and the staff an owner
            // chose. Sign-in asks for the code whenever the account has an app.
            // P10a: binding an app needs a code e-mailed to the account (AdminAppAuthentication);
            // "remember this device" lives in the sign-in page (Login, AdminDeviceTrust).
            ->multiFactorAuthentication(
                // codeWindow(1): the current code ±30 s (Filament's default 8 accepts 17 codes, audit S6)
                [AdminAppAuthentication::make()->recoverable()->regenerableRecoveryCodes()->codeWindow(1)->brandName('AMORIS')],
                isRequired: true,
            )
            ->multiFactorAuthenticationRequiredMiddlewareName(RequireAdminMultiFactor::class)
            ->authGuard('admin')
            // A missing policy or policy method is an error, never an implicit allow.
            ->strictAuthorization()
            ->brandName('AMORIS')
            ->brandLogo(fn (): View => view('filament.brand'))
            ->brandLogoHeight('1.75rem')
            ->favicon(asset('favicon.svg'))
            // no third-party avatar requests (ui-avatars.com would receive every admin's name)
            ->defaultAvatarProvider(InitialsAvatarProvider::class)
            ->colors([
                'primary' => AmorisPalette::FOIL,
                'danger' => AmorisPalette::WINE,
                'gray' => Color::Stone,
            ])
            ->font('Readex Pro', provider: LocalFontProvider::class)
            ->viteTheme('resources/css/filament/admin/theme.css')
            ->sidebarCollapsibleOnDesktop()
            // New-order bell (NewOrderForAdmin), polled.
            ->databaseNotifications(livewireComponent: AdminDatabaseNotifications::class)
            ->databaseNotificationsPolling('30s')
            // Keyed by enum case; labels are closures so they follow the per-request locale (EN switch).
            ->navigationGroups(collect(AdminNavigationGroup::cases())->mapWithKeys(fn (AdminNavigationGroup $group): array => [
                $group->name => NavigationGroup::make(fn (): string => $group->getLabel()),
            ])->all())
            ->plugins([
                TranslatableFieldsPlugin::make()
                    ->supportedLocales(fn (): array => ['ar' => __('admin.common.arabic'), 'en' => __('admin.common.english')])
                    ->defaultLocale('ar'),
            ])
            ->renderHook(PanelsRenderHook::USER_MENU_BEFORE, fn (): View => view('filament.locale-switch'))
            // the client preview on Render: «preview — data for display only» on every page
            ->renderHook(PanelsRenderHook::BODY_START, fn (): string => Preview::enabled() ? view('filament.preview-banner')->render() : '')
            ->authenticatedRoutes(function (): void {
                Route::post('locale', SwitchAdminLocale::class)->name('locale');
                Route::get('orders/{order}/print', PrintOrder::class)->middleware(RequireAdminMultiFactor::class)->name('orders.print');
            })
            ->discoverResources(in: app_path('Filament/Resources'), for: 'App\Filament\Resources')
            ->discoverPages(in: app_path('Filament/Pages'), for: 'App\Filament\Pages')
            ->pages([
                Dashboard::class,
            ])
            ->discoverWidgets(in: app_path('Filament/Widgets'), for: 'App\Filament\Widgets')
            ->widgets([])
            ->middleware([
                EncryptCookies::class,
                AddQueuedCookiesToResponse::class,
                StartSession::class,
                AuthenticateSession::class,
                ShareErrorsFromSession::class,
                PreventRequestForgery::class,
                SubstituteBindings::class,
                DisableBladeIconComponents::class,
                DispatchServingFilamentEvent::class,
                // P09 SEO: the panel never appears in search results
                NoIndex::class.':noindex,nofollow',
            ])
            // Persistent: also applies to Livewire update requests (form errors).
            ->middleware([
                SetAdminLocale::class,
            ], isPersistent: true)
            // P09: Livewire updates re-check MFA on the pages that require it (the set-up page
            // itself does not carry this middleware, so enrolling still works)
            ->persistentMiddleware([RequireAdminMultiFactor::class])
            ->authMiddleware([
                Authenticate::class,
            ])
            // P10a: sessions older than the account's last revocation end (pages and Livewire updates)
            ->authMiddleware([
                EndRevokedAdminSession::class,
            ], isPersistent: true);
    }
}
