<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" dir="{{ in_array(app()->getLocale(), config('app.rtl_locales'), true) ? 'rtl' : 'ltr' }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script>
            (function() {
                const appearance = '{{ $appearance ?? "system" }}';

                if (appearance === 'system') {
                    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;

                    if (prefersDark) {
                        document.documentElement.classList.add('dark');
                    }
                }
            })();
        </script>

        @if (($page['component'] ?? '') === 'design-lab/signature')
            {{-- P01c intro: decide before first paint, so the hero never flashes under the cover.
                 Once per session; off for reduced motion and the lab's experience settings. --}}
            <script>
                (function () {
                    try {
                        var q = new URLSearchParams(location.search);
                        if (q.has('studio')) return;
                        if (q.get('intro') === '1') sessionStorage.removeItem('amoris.intro.seen');
                        if (sessionStorage.getItem('amoris.intro.seen')) return;
                        var s = JSON.parse(localStorage.getItem('amoris.lab.experience') || '{}');
                        if (s.enableIntroAnimation === false || s.motionLevel === 'reduced' || s.forceReducedMotion) return;
                        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                        document.documentElement.dataset.intro = 'pending';
                    } catch (e) {}
                })();
            </script>
        @endif

        {{-- Inline style to set the HTML background color based on our theme in app.css --}}
        <style>
            html {
                background-color: oklch(1 0 0);
            }

            html.dark {
                background-color: oklch(0.145 0 0);
            }
        </style>

        <link rel="icon" href="/favicon.ico" sizes="any">
        <link rel="icon" href="/favicon.svg" type="image/svg+xml">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png">

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
