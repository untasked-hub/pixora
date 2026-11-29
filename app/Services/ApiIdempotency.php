<?php

namespace App\Services;

use App\Http\Responses\ApiError;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ApiIdempotency
{
    public function run(Request $request, string $endpoint, Closure $operation): JsonResponse
    {
        $key = $request->header('Idempotency-Key');
        if ($key === null) {
            return $operation();
        }
        if (! preg_match('/^[!-~]{1,255}$/D', $key)) {
            ApiError::fail(422, 'invalid_idempotency_key', 'Use 1–255 printable ASCII characters without spaces.');
        }

        $identity = ['user_id' => $request->user()->id, 'endpoint' => $endpoint, 'key' => $key];
        $payload = $request->isJson() ? json_decode($request->getContent()) : $request->all();
        $inputs = [$this->sortPayload($payload), $this->sortPayload((object) $request->query())];
        $hash = hash('sha256', json_encode($inputs, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION));

        return DB::transaction(function () use ($identity, $hash, $operation) {
            DB::table('api_idempotency_keys')->insertOrIgnore($identity + ['payload_hash' => $hash]);
            $entry = DB::table('api_idempotency_keys')->where($identity);
            $row = (clone $entry)->lockForUpdate()->first();

            if (! hash_equals($row->payload_hash, $hash)) {
                ApiError::fail(409, 'idempotency_conflict', 'This key was already used with a different request payload.');
            }

            if ($row->status !== null) {
                return JsonResponse::fromJsonString($row->body, $row->status, [
                    'ETag' => $row->etag,
                    'Idempotency-Replayed' => 'true',
                ]);
            }

            $response = $operation();
            $entry->update([
                'status' => $response->getStatusCode(),
                'body' => $response->getContent(),
                'etag' => $response->headers->get('ETag'),
            ]);

            return $response;
        }, 3);
    }

    private function sortPayload(mixed $value): mixed
    {
        if (is_object($value)) {
            $members = (array) $value;
            ksort($members, SORT_STRING);

            return (object) array_map($this->sortPayload(...), $members);
        }

        return is_array($value) ? array_map($this->sortPayload(...), $value) : $value;
    }
}
