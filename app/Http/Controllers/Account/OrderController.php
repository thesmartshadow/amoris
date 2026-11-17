<?php

namespace App\Http\Controllers\Account;

use App\Actions\Orders\CancelOrder;
use App\Domain\Account\AccountView;
use App\Domain\Orders\Exceptions\IllegalOrderChange;
use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

/**
 * The customer's own orders. The order number in the URL is looked up only among the signed-in
 * customer's orders (never as a global key, P02 audit): someone else's number answers 404.
 */
class OrderController extends Controller
{
    use AccountPages;

    public function index(Request $request, AccountView $view): Response
    {
        $locale = app()->getLocale();
        $orders = $this->customer($request)->orders()->withSum('items as items_qty', 'qty')->latest('placed_at')->latest('id')->paginate(10)->withQueryString();

        return Inertia::render('store/account/orders', [
            'orders' => $orders->getCollection()->map(fn (Order $order) => $view->orderSummary($order, $locale))->all(),
            'pagination' => [
                'current' => $orders->currentPage(),
                'last' => $orders->lastPage(),
                'prev' => $orders->previousPageUrl(),
                'next' => $orders->nextPageUrl(),
            ],
        ]);
    }

    public function show(Request $request, AccountView $view, string $number): Response
    {
        $user = $this->customer($request);
        $order = $this->own($user, $number);

        return Inertia::render('store/account/order', [
            'order' => $view->orderDetail($order, app()->getLocale(), canCancel: Gate::forUser($user)->allows('cancel', $order)),
            'status' => $request->session()->get('status'),
        ]);
    }

    public function cancel(Request $request, CancelOrder $cancel, string $number): RedirectResponse
    {
        $user = $this->customer($request);
        $order = $this->own($user, $number);

        try {
            $cancel($user, $order);
        } catch (IllegalOrderChange) {
            return back()->withErrors(['cancel' => __('store.account.orders.cancel_refused')]);
        }

        return back()->with('status', __('store.account.orders.cancelled'));
    }

    private function own(User $user, string $number): Order
    {
        $order = $user->orders()->where('number', $number)->first() ?? abort(404);
        Gate::forUser($user)->authorize('view', $order);

        return $order;
    }
}
