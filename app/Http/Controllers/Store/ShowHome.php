<?php

namespace App\Http\Controllers\Store;

use App\Domain\Storefront\HomePage;
use App\Http\Controllers\Controller;
use Inertia\Inertia;
use Inertia\Response;

class ShowHome extends Controller
{
    public function __invoke(HomePage $home): Response
    {
        return Inertia::render('store/home', $home->build(app()->getLocale()));
    }
}
