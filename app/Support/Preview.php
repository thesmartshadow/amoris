<?php

namespace App\Support;

/**
 * The client preview on Render (config amoris.preview, docs/PREVIEW-RENDER.md). Never true in
 * production: the config ignores AMORIS_PREVIEW when APP_ENV=production.
 */
final class Preview
{
    public static function enabled(): bool
    {
        return (bool) config('amoris.preview.enabled') && ! app()->isProduction();
    }

    /** Demo data (sample catalog, demo orders) may be written: development, or the preview. */
    public static function allowsDemoData(): bool
    {
        return app()->environment('local') || self::enabled();
    }

    /** Production's HTTPS-only behaviour (HSTS, upgrade-insecure-requests, password rules). */
    public static function productionLike(): bool
    {
        return app()->isProduction() || self::enabled();
    }
}
