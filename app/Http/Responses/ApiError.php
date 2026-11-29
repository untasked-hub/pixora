<?php

namespace App\Http\Responses;

use Illuminate\Auth\AuthenticationException;
use Illuminate\Http\Exceptions\HttpResponseException;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class ApiError
{
    public static function fail(int $status, string $code, string $message, array $details = []): never
    {
        throw new HttpResponseException(self::response($status, $code, $message, $details));
    }

    public static function render(Throwable $error): ?JsonResponse
    {
        if ($error instanceof HttpResponseException) {
            return null;
        }

        if ($error instanceof ValidationException) {
            return self::response(422, 'validation_failed', $error->getMessage(), ['fields' => $error->errors()]);
        }

        if ($error instanceof AuthenticationException) {
            return self::response(401, 'unauthenticated', 'A valid Bearer token is required.');
        }

        if ($error instanceof HttpExceptionInterface) {
            $status = $error->getStatusCode();
            [$code, $fallback] = match ($status) {
                403 => ['forbidden', 'You do not have access to this resource.'],
                404 => ['not_found', 'The requested resource could not be found.'],
                422 => ['validation_failed', 'The request could not be processed.'],
                429 => ['rate_limited', 'Retry after the rate limit resets.'],
                default => ['request_failed', 'The request failed.'],
            };

            return self::response($status, $code, $status < 500 && $error->getMessage() !== '' ? $error->getMessage() : $fallback)
                ->withHeaders($error->getHeaders());
        }

        return self::response(500, 'server_error', 'The server could not complete the request.');
    }

    private static function response(int $status, string $code, string $message, array $details = []): JsonResponse
    {
        return response()->json(['error' => ['code' => $code, 'message' => $message] + $details], $status);
    }
}
