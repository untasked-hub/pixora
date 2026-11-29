<?php

namespace App\Http\Controllers;

use App\Models\DesignAsset;
use App\Policies\DesignAssetPolicy;
use App\Policies\DesignPolicy;
use App\Services\Storage\AssetStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Str;

class ImageUploadController extends Controller
{
    private const MAX_BYTES = 8 * 1024 * 1024;

    private const ALLOWED_MIMES = [
        'image/png' => 'png',
        'image/jpeg' => 'jpg',
        'image/webp' => 'webp',
        'image/gif' => 'gif',
    ];

    public function __construct(
        private AssetStorage $storage,
        private DesignPolicy $designs,
        private DesignAssetPolicy $assets,
    ) {}

    public function store(Request $request): JsonResponse
    {
        $request->validate([
            'image' => ['required', 'file', 'max:'.(int) (self::MAX_BYTES / 1024), 'mimes:png,jpg,jpeg,webp,gif'],
        ]);

        $file = $request->file('image');
        $bytes = file_get_contents($file->getRealPath());
        if ($bytes === false || $bytes === '') {
            return response()->json(['message' => 'Could not read uploaded image.'], 422);
        }

        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->buffer($bytes);
        $ext = self::ALLOWED_MIMES[$mime] ?? null;
        if ($ext === null) {
            return response()->json(['message' => 'Unsupported image type. Use PNG, JPEG, WebP, or GIF.'], 422);
        }

        $info = @getimagesizefromstring($bytes);
        $width = is_array($info) && isset($info[0]) && $info[0] > 0 ? (int) $info[0] : 400;
        $height = is_array($info) && isset($info[1]) && $info[1] > 0 ? (int) $info[1] : 400;

        $fileId = 'img_'.Str::lower(Str::random(24)).'_'.$ext;
        $key = 'uploads/'.$fileId;

        if (! $this->storage->write($key, $bytes, $mime)) {
            return response()->json(['message' => 'Failed to store uploaded image.'], 502);
        }

        try {
            DesignAsset::create([
                'id' => $fileId,
                'owner' => $this->designs->guest($request, true),
                'user_id' => $request->user()?->id,
                'name' => mb_substr($file->getClientOriginalName(), 0, 160),
                'mime_type' => $mime,
                'byte_size' => strlen($bytes),
                'width' => $info[0] ?? null,
                'height' => $info[1] ?? null,
            ]);
        } catch (\Throwable $error) {
            $this->storage->delete($key);
            throw $error;
        }

        return response()->json([
            'fileId' => $fileId,
            'url' => '/studio-api/images/'.$fileId,
            'width' => $width,
            'height' => $height,
            'mime' => $mime,
        ], 201);
    }

    public function show(Request $request, string $fileId): Response
    {
        $asset = DesignAsset::withTrashed()->find($fileId);
        $share = $request->query('share');
        if ($asset) {
            abort_unless($this->assets->view(
                $request->user(),
                $asset,
                $this->designs->guest($request),
                is_string($share) ? $share : null,
            ), 403);
        }

        $bytes = $this->storage->read('uploads/'.$fileId);
        abort_if($bytes === null, 404);
        $finfo = new \finfo(FILEINFO_MIME_TYPE);
        $mime = (string) $finfo->buffer($bytes);
        if (! array_key_exists($mime, self::ALLOWED_MIMES)) {
            abort(404);
        }

        return response($bytes, 200, [
            'Content-Type' => $mime,
            'Cache-Control' => $asset ? 'private, no-store' : 'public, max-age=31536000, immutable',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
