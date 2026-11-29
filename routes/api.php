<?php

use App\Http\Controllers\BrandKitController;
use App\Http\Controllers\DesignApiController;
use App\Http\Controllers\DesignFolderController;
use App\Http\Controllers\MediaLibraryController;
use App\Http\Controllers\RenderJobApiController;
use App\Http\Middleware\RequireApiAbility;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->group(function () {
    Route::get('/openapi.json', [DesignApiController::class, 'openapi']);
    Route::get('/templates', [DesignApiController::class, 'templates'])
        ->middleware(RequireApiAbility::class.':templates:read,optional');

    Route::middleware('auth:sanctum')->group(function () {
        (require __DIR__.'/collaboration.php')('design', true);
        Route::post('/designs', [DesignApiController::class, 'store'])
            ->middleware(RequireApiAbility::class.':designs:write');
        Route::get('/designs/{design}', [DesignApiController::class, 'show'])->whereUuid('design')
            ->middleware(RequireApiAbility::class.':designs:read');
        Route::middleware(RequireApiAbility::class.':designs:read')->group(function () {
            Route::get('/designs', [DesignApiController::class, 'index']);
            Route::get('/assets', [MediaLibraryController::class, 'index']);
            Route::get('/assets/{asset}', [MediaLibraryController::class, 'show']);
            Route::get('/folders', [DesignFolderController::class, 'index']);
            Route::get('/brand-kits', [BrandKitController::class, 'index']);
            Route::get('/brand-kits/{brandKit}', [BrandKitController::class, 'show'])->whereUuid('brandKit');
            Route::get('/designs/{design}/lint', [DesignApiController::class, 'lint'])->whereUuid('design');
            Route::get('/designs/{design}/renders', [RenderJobApiController::class, 'index'])->whereUuid('design');
            Route::post('/designs/{design}/renders', [RenderJobApiController::class, 'store'])->whereUuid('design');
            Route::get('/renders/{renderJob}', [RenderJobApiController::class, 'show'])->whereUlid('renderJob');
            Route::get('/renders/{renderJob}/artifact', [RenderJobApiController::class, 'artifact'])->whereUlid('renderJob');
        });
        Route::middleware(RequireApiAbility::class.':designs:write')->group(function () {
            Route::patch('/designs/{design}', [DesignApiController::class, 'update'])->whereUuid('design');
            Route::delete('/designs/{design}', [DesignApiController::class, 'destroy'])->whereUuid('design');
            Route::post('/designs/{design}/restore', [DesignApiController::class, 'restore'])->whereUuid('design')->withTrashed();
            Route::patch('/assets/{asset}', [MediaLibraryController::class, 'update']);
            Route::delete('/assets/{asset}', [MediaLibraryController::class, 'destroy']);
            Route::post('/folders', [DesignFolderController::class, 'store']);
            Route::patch('/folders/{folder}', [DesignFolderController::class, 'update'])->whereUuid('folder');
            Route::delete('/folders/{folder}', [DesignFolderController::class, 'destroy'])->whereUuid('folder');
            Route::post('/brand-kits', [BrandKitController::class, 'store']);
            Route::patch('/brand-kits/{brandKit}', [BrandKitController::class, 'update'])->whereUuid('brandKit');
            Route::delete('/brand-kits/{brandKit}', [BrandKitController::class, 'destroy'])->whereUuid('brandKit');
        });
        Route::post('/designs/{design}/commands', [DesignApiController::class, 'command'])->whereUuid('design')
            ->middleware(RequireApiAbility::class.':designs:write');
    });
});
