<?php

namespace App\Http;

use App\Domain\Storefront\StoreShell;
use App\Settings\DisplaySettings;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\App;
use Illuminate\Support\Facades\URL;
use Inertia\ExceptionResponse;
use PDOException;
use RedisException;
use Throwable;

/**
 * Storefront error pages in the brand style (404, 403, 419, 429, 500, 503) with their real status
 * codes, for page loads (GET/HEAD: form posts keep their own throttle/expiry flows). The locale comes from the first path segment (SetLocale never ran for an unmatched URL),
 * else `display.default_locale`. The admin panel, Livewire and JSON requests keep Laravel's own
 * responses; with APP_DEBUG a server error still shows the debug page.
 */
final class StoreErrorPages
{
    /** @var list<int> */
    public const array STATUSES = [403, 404, 410, 419, 429, 500, 503];

    public function __invoke(ExceptionResponse $response): ?ExceptionResponse
    {
        $request = $response->request;
        $status = $response->statusCode();

        if (! in_array($status, self::STATUSES, true)
            || ! $request->isMethodSafe()
            || $request->expectsJson() && ! $request->header('X-Inertia')
            || $request->is('admin', 'admin/*', 'livewire*', 'up', '__dev/*', 'storage/*', 'build/*')
            || ($status >= 500 && config('app.debug'))
            // the brand page reads settings, the session user and the cart from the database and
            // Redis: when those are what failed, Laravel's static error page is the safe answer
            || self::isInfrastructureFailure($response->exception)) {
            return null;
        }

        App::setLocale($this->locale($request->segment(1)));
        URL::defaults(['locale' => App::getLocale()]);
        try {
            StoreShell::share();
        } catch (Throwable) {
            // no settings shell: the page renders with the layout's defaults
        }

        return $response->render('store/error', ['status' => $status])->withSharedData();
    }

    private static function isInfrastructureFailure(Throwable $exception): bool
    {
        for ($e = $exception; $e !== null; $e = $e->getPrevious()) {
            if ($e instanceof QueryException || $e instanceof PDOException || $e instanceof RedisException) {
                return true;
            }
        }

        return false;
    }

    private function locale(?string $segment): string
    {
        /** @var list<string> $supported */
        $supported = config('app.supported_locales');

        if (is_string($segment) && in_array($segment, $supported, true)) {
            return $segment;
        }

        try {
            return app(DisplaySettings::class)->default_locale->value;
        } catch (Throwable) {
            return (string) config('app.locale');
        }
    }
}
