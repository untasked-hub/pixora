<?php

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PreferBrandedHost;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Facades\Vite;

$app = Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // Fly terminates TLS and forwards plain HTTP with X-Forwarded-Proto.
        // Without this, Ziggy/Inertia emit http:// URLs and browsers block XHR as mixed content.
        $middleware->trustProxies(at: '*');
        $middleware->trimStrings(except: ['document.pages.*.elements.*.text', 'document.pages.*.elements.*.name', 'text']);
        $middleware->convertEmptyStringsToNull(except: [
            fn (\Illuminate\Http\Request $request) => $request->is('api/v1/*', 'studio-api/designs', 'studio-api/designs/*'),
        ]);
        // Do not call trustHosts / restrict accepted hosts. The app may be reached on
        // fly.dev, branded *.untasked.run, custom domains, or another provider after
        // the owner downloads the code. Fly only routes hostnames with a cert on this app.
        // Keep cookies host-only: never set SESSION_DOMAIN to the parent branded domain.
        // No login route in the starter — guests on auth routes go home instead of RouteNotFoundException 500.
        $middleware->redirectGuestsTo('/');
        $middleware->web(append: [
            PreferBrandedHost::class,
            HandleInertiaRequests::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(fn ($request) => $request->is('api/v1/*', 'studio-api/tokens', 'studio-api/tokens/*') || $request->expectsJson());
        $exceptions->render(function (\Throwable $error, \Illuminate\Http\Request $request) {
            if (! $request->is('api/v1/*')) {
                return null;
            }

            return \App\Http\Responses\ApiError::render($error);
        });
    })->create();

$app->booted(function () {
    // Force https scheme only. Do not forceRootUrl — the app is served from multiple
    // hosts (branded, fly.dev, candidate, custom domains) and asset/Ziggy URLs must
    // follow the request Host (PreferBrandedHost + trustProxies). The branded router
    // keeps X-Untasked-Original-Host because Fly's second hop often overwrites
    // X-Forwarded-Host with fly.dev.
    $url = config('app.url');
    if (is_string($url) && str_starts_with($url, 'https://')) {
        URL::forceScheme('https');
    }

    // Root-relative Vite URLs stay same-origin on every public host (avoids CORS blank pages).
    Vite::createAssetPathsUsing(function (string $path, ?bool $secure = null): string {
        return str_starts_with($path, '/') ? $path : '/'.$path;
    });
});

return $app;
