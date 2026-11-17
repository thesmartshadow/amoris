<?php

namespace App\Listeners;

use App\Actions\Cart\MergeGuestCart;
use App\Domain\Storefront\CurrentCart;
use App\Models\User;
use Illuminate\Auth\Events\Login;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Throwable;

/**
 * A customer signs in (or registers, which signs in): the session's guest cart joins their
 * cart and the session forgets the guest token. Adjustments are flashed to the next page.
 */
final class MergeGuestCartOnLogin
{
    public function __construct(private Request $request, private MergeGuestCart $merge) {}

    public function handle(Login $event): void
    {
        if ($event->guard !== 'web' || ! $event->user instanceof User || ! $this->request->hasSession()) {
            return;
        }

        $session = $this->request->session();
        $token = $session->get(CurrentCart::SESSION_KEY);

        if (! is_string($token) || ! Str::isUuid($token)) {
            $session->forget(CurrentCart::SESSION_KEY);

            return;
        }

        // a failed merge never blocks signing in, and the guest cart stays in the session
        // (the next sign-in or the cart page can still reach it)
        try {
            $notes = ($this->merge)($event->user, $token);
        } catch (Throwable $e) {
            report($e);

            return;
        }

        $session->forget(CurrentCart::SESSION_KEY);

        if ($notes !== []) {
            Inertia::flash('cartMerged', $notes);
        }
    }
}
