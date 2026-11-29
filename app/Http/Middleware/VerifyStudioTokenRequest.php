<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use Illuminate\Http\Request;

class VerifyStudioTokenRequest
{
    public function __construct(private PreventRequestForgery $protection) {}

    public function handle(Request $request, Closure $next)
    {
        return $this->protection->handle($request, $next);
    }
}
