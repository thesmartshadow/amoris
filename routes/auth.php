<?php

use App\Http\Controllers\Account\ShowVerifyEmail;
use App\Http\Controllers\Auth\RegisterCustomerController;
use App\Http\Controllers\Store\RedirectToLocalized;
use App\Http\Middleware\NoIndex;
use App\Http\Middleware\RefuseLockedSignIn;
use App\Http\Middleware\SetLocale;
use Illuminate\Support\Facades\Route;
use Laravel\Fortify\Http\Controllers\AuthenticatedSessionController;
use Laravel\Fortify\Http\Controllers\EmailVerificationNotificationController;
use Laravel\Fortify\Http\Controllers\NewPasswordController;
use Laravel\Fortify\Http\Controllers\PasswordResetLinkController;
use Laravel\Fortify\Http\Controllers\RegisteredUserController;
use Laravel\Fortify\Http\Controllers\VerifyEmailController;

/*
 * Customer auth (P06): Fortify's controllers under `/{locale}`, with Fortify's own route names
 * (its notifications and redirects use them). Only the features the spec asks for: register,
 * sign in/out, reset by email, email verification. No 2FA, passkeys or password confirmation.
 */
Route::prefix('{locale}')
    ->where(['locale' => implode('|', config('app.supported_locales'))])
    ->middleware([SetLocale::class, NoIndex::class])
    ->group(function () {
        Route::middleware('guest:web')->group(function () {
            Route::get('login', [AuthenticatedSessionController::class, 'create'])->name('login');
            Route::post('login', [AuthenticatedSessionController::class, 'store'])->middleware(['throttle:login', RefuseLockedSignIn::class])->name('login.store');
            Route::get('register', [RegisteredUserController::class, 'create'])->name('register');
            // own controller: one answer for new and taken emails (no account enumeration)
            Route::post('register', [RegisterCustomerController::class, 'store'])->middleware('throttle:register')->name('register.store');
            Route::get('register/check-email', [RegisterCustomerController::class, 'sent'])->name('register.sent');
            Route::get('forgot-password', [PasswordResetLinkController::class, 'create'])->name('password.request');
            Route::post('forgot-password', [PasswordResetLinkController::class, 'store'])->middleware('throttle:password-email')->name('password.email');
            Route::get('reset-password/{token}', [NewPasswordController::class, 'create'])->name('password.reset');
            Route::post('reset-password', [NewPasswordController::class, 'store'])->middleware('throttle:password-reset')->name('password.update');
        });

        Route::middleware('auth:web')->group(function () {
            Route::post('logout', [AuthenticatedSessionController::class, 'destroy'])->name('logout');
            Route::get('email/verify', ShowVerifyEmail::class)->name('verification.notice');
            Route::get('email/verify/{id}/{hash}', VerifyEmailController::class)
                ->middleware(['signed', 'throttle:6,1'])->name('verification.verify');
            Route::post('email/verification-notification', [EmailVerificationNotificationController::class, 'store'])
                ->middleware('throttle:verification-send')->name('verification.send');
        });
    });

// The starter kit's unprefixed URLs (old bookmarks, the P04/P05 header links): to the localized page.
Route::get('login', RedirectToLocalized::class)->defaults('to', 'login');
Route::get('register', RedirectToLocalized::class)->defaults('to', 'register');
Route::get('forgot-password', RedirectToLocalized::class)->defaults('to', 'password.request');
Route::get('dashboard', RedirectToLocalized::class)->defaults('to', 'store.account');
Route::get('settings/{any?}', RedirectToLocalized::class)->where('any', '.*')->defaults('to', 'store.account.profile');
