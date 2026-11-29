<?php

namespace App\Services\Render;

use RuntimeException;

final class RenderException extends RuntimeException
{
    public function __construct(public readonly string $errorCode, string $message)
    {
        parent::__construct($message);
    }
}
