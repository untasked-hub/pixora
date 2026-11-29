<?php

namespace App\Services\Render;

final class SystemFontResolver implements FontResolverInterface
{
    public function resolve(string $family): string
    {
        return match ($family) {
            'Playfair Display', 'Lora', 'Merriweather', 'Georgia' => "$family, DejaVu Serif, serif",
            'JetBrains Mono', 'monospace' => 'DejaVu Sans Mono, monospace',
            'Inter', 'DM Sans', 'Montserrat', 'Space Grotesk', 'Arial', 'Verdana' => "$family, DejaVu Sans, sans-serif",
            default => 'DejaVu Sans, sans-serif',
        };
    }
}
