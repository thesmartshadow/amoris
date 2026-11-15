<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\StoreShell;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

/**
 * A purchase policy (spec §3 footer). Plain text from settings, shown as paragraphs; an empty policy
 * has no page (404) and no footer link.
 */
class ShowPolicy extends Controller
{
    public function __invoke(string $policy, StoreShell $shell): Response
    {
        $text = $shell->policy($policy, app()->getLocale());
        abort_if($text === null, 404);

        return Inertia::render('store/policy', [
            'policy' => $policy,
            'paragraphs' => array_values(array_filter(array_map('trim', preg_split('/\R{2,}/u', $text) ?: []), fn (string $p): bool => $p !== '')),
        ]);
    }
}
