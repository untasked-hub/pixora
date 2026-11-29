<?php

namespace App\Filesystem;

use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Thin HTTP adapter over UNTASKED_STORAGE_URL for object put/get/delete.
 * Prefer this disk for durable app objects; visitor uploads use the uploads intent flow.
 */
class UntaskedStorageAdapter
{
    public function __construct(
        private readonly string $baseUrl,
        private readonly string $token,
    ) {}

    public function put(string $key, string $contents): void
    {
        $response = $this->writeObject($key, $contents, 'application/octet-stream');

        if (! $response->successful()) {
            throw new RuntimeException('Untasked storage put failed: '.$response->status());
        }
    }

    public function get(string $key): string
    {
        $response = $this->readObject($key);

        if (! $response->successful()) {
            throw new RuntimeException('Untasked storage get failed: '.$response->status());
        }

        return $response->body();
    }

    public function delete(string $key): void
    {
        $this->deleteObject($key)->throw();
    }

    public function writeObject(string $key, string $contents, string $mime): Response
    {
        return Http::withToken($this->token)->withBody($contents, $mime)->put($this->objectUrl($key));
    }

    public function readObject(string $key): Response
    {
        return Http::withToken($this->token)->get($this->objectUrl($key));
    }

    public function deleteObject(string $key): Response
    {
        return Http::withToken($this->token)->delete($this->objectUrl($key));
    }

    private function objectUrl(string $key): string
    {
        return rtrim($this->baseUrl, '/').'/objects/'.ltrim($key, '/');
    }
}
