<?php

namespace App\Http\Controllers;

use Inertia\Inertia;
use Inertia\Response;

class DashboardController extends Controller
{
    public function home(): Response
    {
        return Inertia::render('Welcome', [
            'shareToken' => null,
            'title' => config('app.name', 'Untasked App'),
        ]);
    }

    public function index(): Response
    {
        return Inertia::render('Dashboard');
    }
}
