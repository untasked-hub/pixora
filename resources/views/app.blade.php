<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <link rel="icon" type="image/svg+xml" href="/favicon.svg">

        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="description" content="Pixora — a thoughtfully simple, open-source design studio.">
        <title inertia>{{ $social['title'] ?? 'Pixora — Design your next idea' }}</title>
        @isset($social)
            <meta property="og:title" content="{{ $social['title'] }}">
            <meta property="og:description" content="{{ $social['description'] }}">
            <meta property="og:type" content="website">
            <meta property="og:url" content="{{ $social['url'] }}">
            <meta name="twitter:card" content="{{ $social['image'] ? 'summary_large_image' : 'summary' }}">
            <meta name="twitter:title" content="{{ $social['title'] }}">
            <meta name="twitter:description" content="{{ $social['description'] }}">
            @if ($social['image'])
                <meta property="og:image" content="{{ $social['image'] }}">
                <meta name="twitter:image" content="{{ $social['image'] }}">
            @endif
        @endisset
        <link rel="preconnect" href="https://fonts.googleapis.com">
        <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
        <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;700&family=Lora:wght@400;700&family=Playfair+Display:wght@400;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;700&display=swap" rel="stylesheet">

        @vite(['resources/css/app.css', 'resources/js/app.ts'])
        @inertiaHead
    </head>
    <body class="font-sans antialiased">
        @inertia
    </body>
</html>
