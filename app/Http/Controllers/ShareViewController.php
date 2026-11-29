<?php

namespace App\Http\Controllers;

use App\Services\DocumentVersionService;
use App\Services\Render\RenderException;
use App\Services\Render\RsvgPngRasterizer;
use App\Services\Render\SvgRenderer;
use App\Services\SharedDesign;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Inertia\Inertia;

class ShareViewController extends Controller
{
    public function show(string $token, SharedDesign $shares): \Inertia\Response
    {
        $metadata = [
            'title' => 'Pixora',
            'description' => 'Create and share designs with Pixora.',
            'image' => null,
            'url' => route('home'),
        ];
        if ($design = $shares->activeDesign($token)) {
            $metadata = [
                'title' => $design->name,
                'description' => 'View this design on Pixora.',
                'url' => route('design.share-page', ['token' => $token]),
                'image' => route('design.share-preview', ['token' => $token, 'format' => 'png']),
            ];
        }

        return Inertia::render('Welcome', ['shareToken' => $token, 'title' => $metadata['title']])
            ->withViewData(['social' => $metadata]);
    }

    public function embed(string $token, SharedDesign $shares): \Inertia\Response
    {
        $design = $shares->activeDesign($token);

        return Inertia::render('EmbedDesignView', [
            'token' => $token,
            'document' => $design ? DocumentVersionService::normalize($design->document) : null,
            'assets' => $design ? $shares->assetUrls($design, $token) : (object) [],
        ]);
    }

    public function preview(Request $request, string $token, string $format, SharedDesign $shares, SvgRenderer $renderer, RsvgPngRasterizer $rasterizer): Response
    {
        [$design, $link] = $shares->find($token);
        try {
            $svg = $renderer->render(DocumentVersionService::normalize($design->document), 0, $design);
            $bytes = $format === 'svg' ? $svg->svg : $rasterizer->rasterize($svg);
        } catch (RenderException) {
            abort(503, 'The design preview is temporarily unavailable.');
        }

        $maxAge = $link->expires_at ? max(0, min(300, (int) now()->diffInSeconds($link->expires_at))) : 300;
        $response = response($bytes, 200, [
            'Content-Type' => $format === 'svg' ? 'image/svg+xml' : 'image/png',
            'Cache-Control' => 'public, max-age='.$maxAge,
            'Content-Security-Policy' => "default-src 'none'; img-src data:; sandbox",
            'X-Content-Type-Options' => 'nosniff',
        ])->setEtag(hash('sha256', $bytes));
        $response->isNotModified($request);

        return $response;
    }
}
