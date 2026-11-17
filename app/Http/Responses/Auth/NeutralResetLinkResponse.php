<?php

namespace App\Http\Responses\Auth;

use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\Password;
use Laravel\Fortify\Contracts\FailedPasswordResetLinkRequestResponse as FailedContract;
use Laravel\Fortify\Contracts\SuccessfulPasswordResetLinkRequestResponse as SuccessfulContract;

/**
 * "Forgot password" answers the same way whatever happened — link sent, no such account, or the
 * broker's per-account throttle — so the form cannot be used to learn who has an account
 * (DOMAIN §6.6, no account enumeration). Bound to both of Fortify's reset-link responses.
 */
final class NeutralResetLinkResponse implements FailedContract, SuccessfulContract
{
    public function __construct(protected string $status) {}

    public function toResponse($request): JsonResponse|RedirectResponse
    {
        $message = __(Password::RESET_LINK_SENT);

        return $request->wantsJson()
            ? new JsonResponse(['message' => $message], 200)
            : back()->with('status', $message);
    }
}
