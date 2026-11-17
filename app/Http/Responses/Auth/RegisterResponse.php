<?php

namespace App\Http\Responses\Auth;

use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;

final class RegisterResponse implements RegisterResponseContract
{
    use RedirectsToIntended;
}
