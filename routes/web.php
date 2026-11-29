<?php

use App\Http\Controllers\ApiTokenController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BrandKitController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ShareViewController;
use App\Http\Controllers\DesignController;
use App\Http\Controllers\DesignCommentController;
use App\Http\Middleware\VerifyStudioTokenRequest;
use App\Services\SharedDesign;
use Illuminate\Foundation\Http\Middleware\PreventRequestForgery;
use App\Http\Controllers\DesignFolderController;
use App\Http\Controllers\ImageUploadController;
use App\Http\Controllers\MediaLibraryController;
use Illuminate\Support\Facades\Route;

Route::get('/', [DashboardController::class, 'home'])->name('home');
Route::get('/share/{token}', [ShareViewController::class, 'show'])->name('design.share-page');
Route::get('/share/{token}/preview.{format}', [ShareViewController::class, 'preview'])
    ->where(['token' => SharedDesign::TOKEN_PATTERN, 'format' => 'svg|png'])
    ->withoutMiddleware([
        \Illuminate\Cookie\Middleware\AddQueuedCookiesToResponse::class,
        \Illuminate\Session\Middleware\StartSession::class,
        \Illuminate\View\Middleware\ShareErrorsFromSession::class,
        PreventRequestForgery::class,
        \App\Http\Middleware\HandleInertiaRequests::class,
    ])->name('design.share-preview');
Route::get('/embed/{token}', [ShareViewController::class, 'embed'])->name('design.embed');
Route::prefix('studio-api')->middleware('throttle:120,1')->group(function () {
    // Authenticate before checking CSRF so guest writes receive the same 401 as guest reads.
    Route::withoutMiddleware(PreventRequestForgery::class)
        ->middleware(['auth', VerifyStudioTokenRequest::class])
        ->prefix('tokens')->group(function () {
            Route::get('/', [ApiTokenController::class, 'index']);
            Route::post('/', [ApiTokenController::class, 'store']);
            Route::delete('/{tokenId}', [ApiTokenController::class, 'destroy'])->whereNumber('tokenId');
        });
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::post('/auth/register', [AuthController::class, 'register'])->middleware('throttle:10,1,auth-register');
    Route::post('/auth/login', [AuthController::class, 'login'])->middleware('throttle:10,1,auth-login');
    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/resume-key', [DesignController::class, 'resumeKey']);
    Route::post('/resume', [DesignController::class, 'resume'])->middleware('throttle:10,1,resume');
    Route::get('/designs', [DesignController::class, 'index']);
    Route::get('/last-size', [DesignController::class, 'lastSize']);
    Route::post('/designs', [DesignController::class, 'store']);
    Route::get('/designs/{id}', [DesignController::class, 'show'])->whereUuid('id');
    Route::put('/designs/{id}', [DesignController::class, 'update'])->whereUuid('id');
    Route::delete('/designs/{id}', [DesignController::class, 'destroy'])->whereUuid('id');
    Route::post('/designs/{id}/share', [DesignController::class, 'share'])->whereUuid('id');
    Route::delete('/designs/{id}/share', [DesignController::class, 'unshare'])->whereUuid('id');
    (require __DIR__.'/collaboration.php')('id');
    Route::prefix('/shared/{token}')->where(['token' => SharedDesign::TOKEN_PATTERN])->group(function () {
        Route::get('/', [DesignController::class, 'shared']);
        Route::post('/remix', [DesignController::class, 'remix']);
        Route::get('/comments', [DesignCommentController::class, 'sharedIndex']);
        Route::post('/comments', [DesignCommentController::class, 'sharedStore']);
        Route::patch('/comments/{comment}', [DesignCommentController::class, 'sharedUpdate'])->whereUuid('comment');
    });
    Route::post('/images', [ImageUploadController::class, 'store'])->middleware('throttle:30,1,image-upload');
    Route::get('/images/{fileId}', [ImageUploadController::class, 'show'])->where('fileId', '[A-Za-z0-9_-]{1,120}');
});
Route::middleware('auth')->get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');

Route::middleware('throttle:120,1')->group(function () {
    Route::get('/designs', [DesignController::class, 'index']);
    foreach (['', 'studio-api'] as $prefix) {
        Route::prefix($prefix)->group(function () {
            Route::get('/media', [MediaLibraryController::class, 'index']);
            Route::patch('/media/{asset}', [MediaLibraryController::class, 'update']);
            Route::delete('/media/{asset}', [MediaLibraryController::class, 'destroy']);
            Route::post('/folders', [DesignFolderController::class, 'store']);
            Route::patch('/folders/{folder}', [DesignFolderController::class, 'update'])->whereUuid('folder');
            Route::delete('/folders/{folder}', [DesignFolderController::class, 'destroy'])->whereUuid('folder');
            Route::patch('/designs/{id}/folder', [DesignController::class, 'move'])->whereUuid('id');
            Route::post('/designs/{id}/restore', [DesignController::class, 'restore'])->whereUuid('id');
            Route::delete('/designs/{id}/force', [DesignController::class, 'force'])->whereUuid('id');
            Route::get('/brand-kits', [BrandKitController::class, 'index']);
            Route::post('/brand-kits', [BrandKitController::class, 'store']);
            Route::patch('/brand-kits/{brandKit}', [BrandKitController::class, 'update'])->whereUuid('brandKit');
            Route::delete('/brand-kits/{brandKit}', [BrandKitController::class, 'destroy'])->whereUuid('brandKit');
        });
    }
    Route::delete('/designs/{id}', [DesignController::class, 'destroy'])->whereUuid('id');
});
