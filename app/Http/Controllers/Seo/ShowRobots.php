<?php

namespace App\Http\Controllers\Seo;

use App\Http\Controllers\Controller;
use Illuminate\Http\Response;

/**
 * P09 SEO: GET /robots.txt. Everything is crawlable except the admin panel and Livewire; pages
 * that must stay out of results (cart, checkout, account, filters, search) say `noindex` instead,
 * which crawlers can only read when they may fetch the page. A copy that must never be indexed
 * (staging) sets SEO_INDEXABLE=false and disallows everything; P10a: APP_STAGING=true always does.
 */
final class ShowRobots extends Controller
{
    public function __invoke(): Response
    {
        $lines = config('amoris.seo.indexable') && ! config('amoris.staging.enabled')
            ? ['User-agent: *', 'Disallow: /admin', 'Disallow: /livewire', 'Disallow: /filament', '', 'Sitemap: '.url('/sitemap.xml')]
            : ['User-agent: *', 'Disallow: /'];

        return response(implode("\n", $lines)."\n", 200, ['Content-Type' => 'text/plain; charset=UTF-8', 'Cache-Control' => 'public, max-age=3600']);
    }
}
