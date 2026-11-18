<?php

namespace App\Providers;

use App\Actions\Fortify\ResetUserPassword;
use App\Http\Controllers\Auth\RegisterCustomerController;
use App\Http\Responses\Auth\LoginResponse;
use App\Http\Responses\Auth\LogoutResponse;
use App\Http\Responses\Auth\NeutralResetLinkResponse;
use App\Http\Responses\Auth\PasswordResetResponse;
use App\Http\Responses\Auth\VerifyEmailResponse;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse;
use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Laravel\Fortify\Contracts\LogoutResponse as LogoutResponseContract;
use Laravel\Fortify\Contracts\PasswordResetResponse as PasswordResetResponseContract;
use Laravel\Fortify\Contracts\SuccessfulPasswordResetLinkRequestResponse;
use Laravel\Fortify\Contracts\VerifyEmailResponse as VerifyEmailResponseContract;
use Laravel\Fortify\Fortify;

/**
 * Customer auth (P06): Fortify's controllers and actions, on routes the app registers itself under
 * `/{locale}` (routes/auth.php), with the storefront's own pages and Arabic/English messages.
 */
class FortifyServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        Fortify::ignoreRoutes();

        $this->app->singleton(LoginResponseContract::class, LoginResponse::class);
        $this->app->singleton(LogoutResponseContract::class, LogoutResponse::class);
        // bound, not a singleton: Fortify passes the broker status as a constructor argument
        $this->app->bind(PasswordResetResponseContract::class, PasswordResetResponse::class);
        $this->app->singleton(VerifyEmailResponseContract::class, VerifyEmailResponse::class);
        // the same answer for known and unknown emails (no account enumeration)
        $this->app->bind(SuccessfulPasswordResetLinkRequestResponse::class, NeutralResetLinkResponse::class);
        $this->app->bind(FailedPasswordResetLinkRequestResponse::class, NeutralResetLinkResponse::class);
    }

    public function boot(): void
    {
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);

        $this->configureViews();
        $this->configureRateLimiting();
    }

    private function configureViews(): void
    {
        Fortify::loginView(fn (Request $request) => Inertia::render('store/auth/login', [
            'status' => $request->session()->get('status'),
            // after "check your email": the address just typed on the registration form
            'email' => $request->session()->get(RegisterCustomerController::PREFILL_KEY),
        ]));

        Fortify::registerView(fn () => Inertia::render('store/auth/register'));

        Fortify::requestPasswordResetLinkView(fn (Request $request) => Inertia::render('store/auth/forgot-password', [
            'status' => $request->session()->get('status'),
        ]));

        Fortify::resetPasswordView(fn (Request $request) => Inertia::render('store/auth/reset-password', [
            'email' => is_string($request->query('email')) ? $request->query('email') : '',
            'token' => (string) $request->route('token'),
        ]));
    }

    /**
     * DOMAIN §6.6: login, registration and password reset are rate limited — per account and
     * per address, so one address cannot spray many accounts and one account is not locked out
     * by strangers alone.
     */
    private function configureRateLimiting(): void
    {
        $email = fn (Request $request): string => Str::transliterate(Str::lower((string) $request->input('email')));

        RateLimiter::for('login', fn (Request $request) => [
            Limit::perMinute(5)->by('login:'.$email($request).'|'.$request->ip()),
            Limit::perMinute(30)->by('login-ip:'.$request->ip()),
        ]);

        RateLimiter::for('register', fn (Request $request) => [
            Limit::perMinute(3)->by('register:'.$request->ip()),
            Limit::perHour(20)->by('register-h:'.$request->ip()),
        ]);

        // the reset link: one per minute per address (it is an email to a stranger's inbox)
        RateLimiter::for('password-email', fn (Request $request) => [
            Limit::perMinute(1)->by('reset-link:'.$email($request)),
            Limit::perMinute(5)->by('reset-link-ip:'.$request->ip()),
        ]);

        RateLimiter::for('password-reset', fn (Request $request) => [
            Limit::perMinute(5)->by('reset:'.$request->ip()),
        ]);

        // order placement (DOMAIN §6.6): per customer, with a wide per-address ceiling (shared NAT)
        RateLimiter::for('place-order', fn (Request $request) => [
            Limit::perMinute(5)->by('place-order:'.($request->user('web')?->getAuthIdentifier() ?? $request->ip())),
            Limit::perHour(30)->by('place-order-h:'.($request->user('web')?->getAuthIdentifier() ?? $request->ip())),
            Limit::perMinute(50)->by('place-order-ip:'.$request->ip()),
        ]);

        // "send the link again" (account, success and order pages, P08 step 0): an email to the
        // account's own inbox, one a minute and six an hour per customer
        RateLimiter::for('verification-send', fn (Request $request) => [
            Limit::perMinute(1)->by('verify-send:'.($request->user('web')?->getAuthIdentifier() ?? $request->ip())),
            Limit::perHour(6)->by('verify-send-h:'.($request->user('web')?->getAuthIdentifier() ?? $request->ip())),
        ]);

        RateLimiter::for('account-write', fn (Request $request) => [
            Limit::perMinute(20)->by('account:'.($request->user('web')?->getAuthIdentifier() ?? $request->ip())),
        ]);
    }
}
