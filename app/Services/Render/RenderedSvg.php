<?php

namespace App\Services\Render;

final readonly class RenderedSvg
{
    public function __construct(public string $svg, public int $width, public int $height) {}
}
