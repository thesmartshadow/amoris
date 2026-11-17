<?php

namespace App\Http\Controllers\Account;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * "Check your inbox" (P06). Fortify's own prompt sends a verified customer to the unlocalized
 * `fortify.home`; here they go to their account in the page's language.
 */
class ShowVerifyEmail extends Controller
{
    public function __invoke(Request $request): RedirectResponse|Response
    {
        /** @var User $user */
        $user = $request->user('web');

        if ($user->hasVerifiedEmail()) {
            return redirect()->route('store.account', ['locale' => app()->getLocale()]);
        }

        return Inertia::render('store/auth/verify-email', [
            'status' => $request->session()->get('status'),
        ]);
    }
}
