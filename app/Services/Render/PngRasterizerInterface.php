<?php

namespace App\Services\Render;

interface PngRasterizerInterface
{
    public function rasterize(RenderedSvg $svg, int $scale = 1): string;
}
