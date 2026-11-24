<?php

namespace App\Http\Controllers\Seo;

use App\Domain\Seo\Sitemap;
use App\Http\Controllers\Controller;
use Illuminate\Http\Response;

/** P09 SEO: GET /sitemap.xml (App\Domain\Seo\Sitemap). */
final class ShowSitemap extends Controller
{
    public function __invoke(Sitemap $sitemap): Response
    {
        return response($sitemap->xml(), 200, [
            'Content-Type' => 'application/xml; charset=UTF-8',
            'Cache-Control' => 'public, max-age=3600',
        ]);
    }
}
