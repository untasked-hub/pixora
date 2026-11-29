<?php

namespace App\Services\Render;

use App\Models\Design;
use App\Services\Storage\AssetStorage;
use DOMDocument;
use DOMXPath;

final class StorageAssetResolver implements AssetResolverInterface
{
    private const MAX_BYTES = 8 * 1024 * 1024;

    public function __construct(private AssetStorage $storage) {}

    public function resolve(array $element, ?Design $design = null): ?string
    {
        $src = $element['src'] ?? '';
        if (str_starts_with($src, 'data:')) {
            if (strlen($src) > 4 * ceil(self::MAX_BYTES / 3) + 40
                || ! preg_match('~^data:image/(png|jpe?g|webp|gif|svg\+xml);base64,~i', $src, $match)) {
                return null;
            }
            $bytes = base64_decode(substr($src, strlen($match[0])), true);
            $mime = 'image/'.strtolower($match[1]);
            $mime = $mime === 'image/jpg' ? 'image/jpeg' : $mime;

            return $bytes === false ? null : $this->dataUri($bytes, $mime);
        }

        if ($src !== '' && ! preg_match('~^/(?:api/|studio-api/)?images/([a-zA-Z0-9_-]{1,120})$~D', $src, $match)) {
            return null;
        }
        $id = $match[1] ?? $element['asset_id'] ?? $element['fileId'] ?? '';
        if ($design === null || ! preg_match('/^[a-zA-Z0-9_-]{1,120}$/D', $id)
            || ! $this->hasAsset($design, $id)) {
            return null;
        }
        $bytes = $this->storage->read('uploads/'.$id);

        return $bytes === null ? null : $this->dataUri($bytes);
    }

    private function hasAsset(Design $design, string $id): bool
    {
        return $design->relationLoaded('assets')
            ? $design->assets->contains('id', $id)
            : $design->assets()->whereKey($id)->exists();
    }

    private function dataUri(string $bytes, ?string $declared = null): ?string
    {
        if ($bytes === '' || strlen($bytes) > self::MAX_BYTES) {
            return null;
        }
        if ($declared === 'image/svg+xml') {
            return $this->safeSvg($bytes) ? 'data:image/svg+xml;base64,'.base64_encode($bytes) : null;
        }
        $info = @getimagesizefromstring($bytes);
        $mime = $info['mime'] ?? null;
        if (! in_array($mime, ['image/png', 'image/jpeg', 'image/webp', 'image/gif'], true)
            || ($declared !== null && $mime !== $declared)
            || $info[0] * $info[1] > 4096 * 4096) {
            return null;
        }

        return 'data:'.$mime.';base64,'.base64_encode($bytes);
    }

    private function safeSvg(string $bytes): bool
    {
        // Limit inline SVG to passive geometry and local paint servers.
        if (strlen($bytes) > 256 * 1024 || str_contains($bytes, '<!DOCTYPE') || str_contains($bytes, "\0")) {
            return false;
        }
        $xml = new DOMDocument;
        if (! $xml->loadXML($bytes, LIBXML_NONET | LIBXML_NOERROR | LIBXML_NOWARNING)
            || $xml->doctype !== null || $xml->documentElement?->localName !== 'svg'
            || (new DOMXPath($xml))->query('//processing-instruction()')->length > 0) {
            return false;
        }
        foreach ($xml->getElementsByTagName('*') as $node) {
            if ($node->namespaceURI !== 'http://www.w3.org/2000/svg'
                || ! in_array($node->localName, ['svg', 'g', 'defs', 'path', 'rect', 'circle', 'ellipse', 'line',
                    'polyline', 'polygon', 'linearGradient', 'radialGradient', 'stop', 'clipPath', 'title', 'desc'], true)) {
                return false;
            }
            foreach ($node->attributes as $attribute) {
                if ($attribute->namespaceURI !== null || ! preg_match('/^(?:id|viewBox|preserveAspectRatio|x[12]?|y[12]?|width|height|cx|cy|r[xy]?|fx|fy|d|points|transform|opacity|fill(?:-opacity|-rule)?|stroke(?:-width|-opacity|-linecap|-linejoin|-dasharray)?|gradientUnits|gradientTransform|offset|stop-color|stop-opacity|clip-path)$/D', $attribute->name)) {
                    return false;
                }
                if (in_array($attribute->name, ['fill', 'stroke', 'stop-color', 'clip-path'], true)
                    && ! preg_match('/^(?:url\(#[\w-]+\)|(?:#[0-9a-fA-F]+|[a-zA-Z]+|rgba?\([0-9.,% ]+\)))$/D', $attribute->value)) {
                    return false;
                }
            }
        }

        return true;
    }
}
