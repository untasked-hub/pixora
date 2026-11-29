<?php

namespace App\Services\Storage;

use App\Filesystem\UntaskedStorageAdapter;
use Illuminate\Support\Facades\Storage;

class AssetStorage
{
    private function gateway(): ?UntaskedStorageAdapter
    {
        $url = config('filesystems.disks.untasked.url');
        $token = config('filesystems.disks.untasked.token');

        return is_string($url) && $url !== '' && is_string($token) && $token !== ''
            ? new UntaskedStorageAdapter($url, $token)
            : null;
    }

    public function write(string $key, string $bytes, string $mime): bool
    {
        $gateway = $this->gateway();

        return $gateway ? $gateway->writeObject($key, $bytes, $mime)->successful()
            : Storage::disk('local')->put($key, $bytes);
    }

    public function read(string $key): ?string
    {
        if ($gateway = $this->gateway()) {
            $result = $gateway->readObject($key);
            abort_if(! $result->successful() && $result->status() !== 404, 502);

            return $result->status() === 404 ? null : $result->body();
        }

        $disk = Storage::disk('local');

        return $disk->exists($key) ? $disk->get($key) : null;
    }

    public function delete(string $key): bool
    {
        if ($gateway = $this->gateway()) {
            $result = $gateway->deleteObject($key);

            return $result->successful() || $result->status() === 404;
        }

        return Storage::disk('local')->delete($key);
    }
}
