<?php

namespace App\Http\Controllers\Account;

use App\Domain\Account\AccountView;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/** The account's front page: who you are, your default address, your latest orders. */
class ShowAccount extends Controller
{
    use AccountPages;

    public function __invoke(Request $request, AccountView $view): Response
    {
        $user = $this->customer($request);
        $locale = app()->getLocale();
        $default = $user->addresses()->with('governorate')->where('is_default', true)->first();

        return Inertia::render('store/account/overview', [
            'profile' => $view->profile($user),
            'defaultAddress' => $default === null ? null : $view->address($default, $locale),
            'orders' => $user->orders()->withSum('items as items_qty', 'qty')->latest('placed_at')->latest('id')->limit(3)->get()
                ->map(fn ($order) => $view->orderSummary($order, $locale))->all(),
            'counts' => [
                'orders' => $user->orders()->count(),
                'addresses' => $user->addresses()->count(),
                'wishlist' => $user->wishlistItems()->count(),
                // kept through the first reset of a never-proven email (P08 step 0)
                'addressesToReview' => $user->addresses()->where('needs_review', true)->count(),
            ],
            'status' => $request->session()->get('status'),
        ]);
    }
}
