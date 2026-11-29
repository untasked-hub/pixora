<?php

namespace App\Services\Render;

use App\Models\Design;

interface AssetResolverInterface
{
    public function resolve(array $element, ?Design $design = null): ?string;
}
