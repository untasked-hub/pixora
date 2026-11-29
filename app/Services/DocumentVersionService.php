<?php

namespace App\Services;

class DocumentVersionService
{
    private const LABELS = [
        'text' => 'Text',
        'rect' => 'Rectangle',
        'ellipse' => 'Circle',
        'image' => 'Image',
        'sticker' => 'Sticker',
    ];

    public static function trimLayerName(string $name): string
    {
        return preg_replace('/^[\p{Z}\x{0009}-\x{000D}\x{FEFF}]+|[\p{Z}\x{0009}-\x{000D}\x{FEFF}]+$/u', '', $name) ?? $name;
    }

    public static function normalize(array $document): array
    {
        $document['version'] = 2;
        foreach ($document['pages'] as &$page) {
            foreach ($page['elements'] as $index => &$element) {
                $name = self::trimLayerName($element['name'] ?? '');
                $element['name'] = $name === '' ? self::LABELS[$element['type']].' '.($index + 1) : $name;
                $element['visible'] ??= true;
            }
            unset($element);
        }

        return $document;
    }
}
