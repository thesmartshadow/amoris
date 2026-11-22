<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\HomePage;
use App\Domain\Storefront\StructuredData;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class ShowHome extends Controller
{
    public function __invoke(HomePage $home, StructuredData $data): Response
    {
        $locale = app()->getLocale();

        return Inertia::render('store/home', [
            ...$home->build($locale),
            // P09 SEO: canonical + Store / WebSite JSON-LD (address and phones from the settings)
            'seo' => [
                'canonical' => route('store.home', ['locale' => $locale]),
                'jsonLd' => $data->home($locale),
            ],
        ]);
    }
}
