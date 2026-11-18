<?php

namespace App\Http\Responses\Auth;

use App\Domain\Storefront\ReturnPath;
use App\Http\Controllers\Auth\RegisterCustomerController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

/**
 * After signing in or registering: back to the storefront page that sent the customer here
 * (checkout, a product, the wishlist), else their account. The stored intended URL is only
 * followed when it is a storefront path of this site (no open redirect, never /admin).
 */
trait RedirectsToIntended
{
    public function toResponse($request): JsonResponse|RedirectResponse
    {
        /** @var Request $request */
        if ($request->wantsJson()) {
            return new JsonResponse('', 204);
        }

        $intended = ReturnPath::fromUrl($request->session()->pull('url.intended'));
        $request->session()->forget(RegisterCustomerController::PREFILL_KEY);

        return redirect()->to($intended ?? route('store.account', ['locale' => app()->getLocale()]));
    }
}
