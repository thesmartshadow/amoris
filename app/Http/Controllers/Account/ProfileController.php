<?php

namespace App\Http\Controllers\Account;

use App\Actions\Account\UpdatePassword;
use App\Actions\Account\UpdateProfile;
use App\Domain\Account\AccountView;
use App\Http\Controllers\Controller;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** Personal details (name, email, phone) and the password, on one page. */
class ProfileController extends Controller
{
    use AccountPages;

    public function edit(Request $request, AccountView $view): Response
    {
        return Inertia::render('store/account/profile', [
            'profile' => $view->profile($this->customer($request)),
            'status' => $request->session()->get('status'),
        ]);
    }

    public function update(Request $request, UpdateProfile $update): RedirectResponse
    {
        $update($this->customer($request), $request->only(['name', 'email', 'phone', 'current_password']));

        return back()->with('status', __('store.account.profile.saved'));
    }

    public function password(Request $request, UpdatePassword $update): RedirectResponse
    {
        $update($this->customer($request), $request->only(['current_password', 'password']));

        return back()->with('status', __('store.account.password.saved'));
    }
}
