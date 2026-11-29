<?php

use App\Http\Controllers\DesignCommentController;
use App\Http\Controllers\DesignShareLinkController;
use App\Http\Middleware\RequireApiAbility;
use Illuminate\Support\Facades\Route;

return static function (string $designParameter, bool $api = false): void {
    $prefix = '/designs/{'.$designParameter.'}';
    $group = static function (string $ability, Closure $routes) use ($api): void {
        Route::middleware($api ? [RequireApiAbility::class.':designs:'.$ability] : [])->group($routes);
    };

    $group('read', function () use ($prefix, $designParameter) {
        Route::get($prefix.'/share-links', [DesignShareLinkController::class, 'index'])->whereUuid($designParameter);
        Route::get($prefix.'/comments', [DesignCommentController::class, 'index'])->whereUuid($designParameter);
    });
    $group('write', function () use ($prefix, $designParameter) {
        Route::post($prefix.'/share-links', [DesignShareLinkController::class, 'store'])->whereUuid($designParameter);
        Route::patch($prefix.'/share-links/{link}', [DesignShareLinkController::class, 'update'])->whereUuid([$designParameter, 'link']);
        Route::delete($prefix.'/share-links/{link}', [DesignShareLinkController::class, 'destroy'])->whereUuid([$designParameter, 'link']);
        Route::post($prefix.'/comments', [DesignCommentController::class, 'store'])->whereUuid($designParameter);
        Route::patch($prefix.'/comments/{comment}', [DesignCommentController::class, 'update'])->whereUuid([$designParameter, 'comment']);
        Route::delete($prefix.'/comments/{comment}', [DesignCommentController::class, 'destroy'])->whereUuid([$designParameter, 'comment']);
    });
};
