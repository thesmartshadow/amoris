<?php

namespace App\Http\Middleware;

use App\Domain\Auth\AccountSignInLimit;
use Closure;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * P09: the storefront sign-in refuses an account that collected too many failed sign-ins in the
 * last hour, from any address (AccountSignInLimit). The throttle message is shown at the email
 * field like the per-address limit (bootstrap/app.php), the password is never checked.
 */
final class RefuseLockedSignIn
{
    public function __construct(private AccountSignInLimit $limit) {}

    public function handle(Request $request, Closure $next): Response
    {
        $email = $request->input('email');

        if (is_string($email) && $email !== '' && $this->limit->tooMany('web', $email, $request->ip())) {
            throw new ThrottleRequestsException(headers: ['Retry-After' => $this->limit->availableIn('web', $email, $request->ip())]);
        }

        return $next($request);
    }
}
