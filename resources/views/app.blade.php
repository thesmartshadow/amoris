<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" dir="{{ in_array(app()->getLocale(), config('app.rtl_locales'), true) ? 'rtl' : 'ltr' }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        @php($component = $page['component'] ?? '')
        @php($isStore = str_starts_with($component, 'store/') || $component === 'design-lab/night')
        {{-- store pages draw under the notch / home indicator and pad with the safe-area insets --}}
        <meta name="viewport" content="width=device-width, initial-scale=1{{ $isStore ? ', viewport-fit=cover' : '' }}">
        {{-- P09 CSP: Vite's preload helper reads the nonce from here for the chunks it adds --}}
        @if (Vite::cspNonce())
            <meta property="csp-nonce" nonce="{{ Vite::cspNonce() }}">
        @endif

        {{-- Inline script to detect system dark mode preference and apply it immediately --}}
        <script nonce="{{ Vite::cspNonce() }}">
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
            <script nonce="{{ Vite::cspNonce() }}">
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
        @elseif ($component === 'store/home' && ($page['props']['sections'][0]['type'] ?? null) === 'hero' && ($page['props']['sections'][0]['variant'] ?? null) === 'night')
            @php($experience = $page['props']['shell']['experience'] ?? [])
            @php($intro = $page['props']['sections'][0]['intro'] ?? 'full')
            @if (($experience['enableIntro'] ?? true) && ($experience['motionLevel'] ?? 'full') === 'full' && $intro !== 'off')
            {{-- The night film (P01d), decided before first paint from the owner's settings
                 (DOMAIN §9 experience.*, hero intro full/short/off): a first visit gets S0 + the
                 full film, returning visitors and "short" the film from the hinge. Off for the
                 OS reduced-motion setting; a CSS failsafe reveals everything after 6 s. --}}
            <script nonce="{{ Vite::cspNonce() }}">
                (function () {
                    try {
                        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                        var seen = sessionStorage.getItem('amoris.night.seen') || localStorage.getItem('amoris.night.seen');
                        document.documentElement.dataset.night = seen || @json($intro === 'short') ? 'film' : 'preload';
                    } catch (e) {}
                })();
            </script>
            @endif
        @elseif ($component === 'design-lab/night')
            @if (empty($page['props']['collection'] ?? null))
            {{-- P01d night film: decide before first paint (headline hidden behind its masks,
                 S0 cover on the first visit of the session). Off for reduced motion and the
                 lab's experience settings; a CSS failsafe reveals everything after 3 s. --}}
            <script nonce="{{ Vite::cspNonce() }}">
                (function () {
                    try {
                        var q = new URLSearchParams(location.search);
                        if (q.has('t') || q.get('film') === '0') return;
                        if (q.get('film') === '1') { sessionStorage.removeItem('amoris.night.seen'); localStorage.removeItem('amoris.night.seen'); }
                        var s = JSON.parse(localStorage.getItem('amoris.lab.experience') || '{}');
                        if (s.enableIntroAnimation === false || s.motionLevel === 'reduced' || s.forceReducedMotion) return;
                        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
                        // a returning visitor (this session or an earlier one) gets the short film
                        var seen = sessionStorage.getItem('amoris.night.seen') || localStorage.getItem('amoris.night.seen');
                        document.documentElement.dataset.night = seen ? 'film' : 'preload';
                    } catch (e) {}
                })();
            </script>
            @endif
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
        @if (Vite::isRunningHot())
            @vite(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"])
        @else
            {{-- P05 perf: CSS in the head, JS right after the first paint (App\Http\Vite\AfterPaintScripts) --}}
            {{ \App\Http\Vite\AfterPaintScripts::render(Vite::__invoke(['resources/css/app.css', 'resources/js/app.tsx', "resources/js/pages/{$page['component']}.tsx"]), Vite::cspNonce()) }}
        @endif
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="font-sans antialiased">
        <x-inertia::app />
    </body>
</html>
