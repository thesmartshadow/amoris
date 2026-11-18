<?php

namespace App\Http\Controllers\Auth;

use App\Actions\Account\RegisterCustomer;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Registration (P07 step 0): the same answer for a new and a taken email — the "check your
 * email" page; nobody is signed in by registering. The way back (url.intended) is kept for the
 * sign-in that follows. The email is carried in the session to prefill the sign-in form.
 */
class RegisterCustomerController extends Controller
{
    public const string PREFILL_KEY = 'auth.prefill_email';

    public function store(Request $request, RegisterCustomer $register): RedirectResponse
    {
        $email = $register($request->only(['name', 'email', 'password']));
        $request->session()->put(self::PREFILL_KEY, $email);

        return redirect()->route('register.sent', ['locale' => app()->getLocale()]);
    }

    public function sent(Request $request): Response
    {
        return Inertia::render('store/auth/register-sent', [
            'email' => $request->session()->get(self::PREFILL_KEY),
        ]);
    }
}
