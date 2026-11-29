<?php

namespace App\Http\Middleware;

use App\Http\Responses\ApiError;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;

class RequireApiAbility
{
    public function handle(Request $request, Closure $next, string $ability, ?string $mode = null)
    {
        if ($mode === 'optional' && $request->bearerToken() === null) {
            return $next($request);
        }

        $token = $request->user('sanctum')?->currentAccessToken();
        if (! $token instanceof PersonalAccessToken) {
            ApiError::fail(401, 'unauthenticated', 'A valid Bearer token is required.');
        }
        if (! $token->can($ability)) {
            ApiError::fail(403, 'insufficient_scope', 'The token requires the '.$ability.' ability.');
        }

        return $next($request);
    }
}
