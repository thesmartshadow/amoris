<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" dir="{{ in_array(app()->getLocale(), config('app.rtl_locales'), true) ? 'rtl' : 'ltr' }}" @class(['dark' => ($appearance ?? 'system') == 'dark'])>
    <head>
        <meta charset="utf-8">
        {{-- the night lab draws under the notch / home indicator and pads with the safe-area insets --}}
        <meta name="viewport" content="width=device-width, initial-scale=1{{ ($page['component'] ?? '') === 'design-lab/night' ? ', viewport-fit=cover' : '' }}">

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
        @elseif (($page['component'] ?? '') === 'design-lab/night')
            @if (empty($page['props']['collection'] ?? null))
            {{-- P01d night film: decide before first paint (headline hidden behind its masks,
                 S0 cover on the first visit of the session). Off for reduced motion and the
                 lab's experience settings; a CSS failsafe reveals everything after 3 s. --}}
            <script>
                (function () {
                    try {
                        var q = new URLSearchParams(location.search);
                        if (q.get('tier') === 'low' || q.has('t') || q.get('film') === '0') return;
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
            {{-- the film's pre-paint states must apply on the first paint: inline, not in a lazy chunk --}}
            <style>
                /* P01d night lab only: the film's pre-paint states (set by the inline script in app.blade.php). */

                /* the S0 cover exists only on the first visit of the session */
                [data-night-cover] {
                    display: none;
                }
                :root[data-night='preload'] [data-night-cover] {
                    display: block;
                    animation: night-failsafe 0s linear 6s forwards;
                }

                /* the headline is painted from the first frame (LCP), under the cover on a first
                   visit; the film masks and reveals it only once the cover is opaque over it */
                @keyframes night-failsafe {
                    to {
                        visibility: hidden;
                    }
                }


                /* round 4 (critic r4 N6): focus and anchors never land under the fixed header or
                   the phone thumb bar */
                html {
                    scroll-padding-top: 6rem;
                    scroll-padding-bottom: 5rem;
                }

                /* the canvas cross-fades in over the SSR poster once its first complete frame is drawn */
                [data-night-canvas] {
                    opacity: 0;
                    transition: opacity 600ms var(--ease-out);
                }
                [data-night-canvas][data-ready] {
                    opacity: 1;
                }
            </style>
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
