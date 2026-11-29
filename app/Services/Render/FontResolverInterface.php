<?php

namespace App\Services\Render;

interface FontResolverInterface
{
    public function resolve(string $family): string;
}
