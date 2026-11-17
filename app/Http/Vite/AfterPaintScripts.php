<?php

namespace App\Http\Vite;

use Illuminate\Support\HtmlString;

/**
 * Production builds: the server-rendered page is complete without JavaScript, so the module
 * preloads and entry scripts start right after the first paint instead of competing with the
 * CSS and fonts for the first bytes (P05 perf: on slow 4G the 230 KB of JS delayed first paint).
 * Stylesheets stay in the head. The Vite dev server (HMR) is never touched.
 */
final class AfterPaintScripts
{
    /**
     * @return array{head: string, preloads: list<string>, scripts: list<string>}
     */
    public static function split(string $tags): array
    {
        preg_match_all('/<link rel="modulepreload"[^>]*href="([^"]+)"[^>]*>/', $tags, $preloads);
        preg_match_all('/<script type="module"[^>]*src="([^"]+)"[^>]*><\/script>/', $tags, $scripts);

        $head = (string) preg_replace(
            ['/<link rel="modulepreload"[^>]*>\s*/', '/<script type="module"[^>]*><\/script>\s*/'],
            '',
            $tags,
        );

        return [
            'head' => trim($head),
            'preloads' => array_values(array_unique($preloads[1])),
            'scripts' => array_values(array_unique($scripts[1])),
        ];
    }

    public static function render(HtmlString|string $tags): HtmlString
    {
        $parts = self::split((string) $tags);
        $urls = json_encode(
            ['p' => $parts['preloads'], 's' => $parts['scripts']],
            JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_THROW_ON_ERROR,
        );

        // the first contentful paint starts the JS (`load` can come before it). Without paint
        // timing: on `load`. A tab that has not painted yet (opened in the background): 4 s
        // after `load` at the latest. An empty app root (no SSR): at DOMContentLoaded
        $loader = <<<JS
            (function (u) {
                var d = document, done = false;
                function add(tag, attrs) { var e = d.createElement(tag); for (var k in attrs) e[k] = attrs[k]; d.head.appendChild(e); }
                function go() {
                    if (done) return; done = true;
                    u.p.forEach(function (h) { add('link', { rel: 'modulepreload', href: h }); });
                    u.s.forEach(function (h) { add('script', { type: 'module', src: h }); });
                }
                var paint = false;
                try {
                    new PerformanceObserver(function (list) {
                        if (list.getEntriesByName('first-contentful-paint').length) setTimeout(go, 0);
                    }).observe({ type: 'paint', buffered: true });
                    paint = PerformanceObserver.supportedEntryTypes.indexOf('paint') >= 0;
                } catch (e) { /* no paint timing */ }
                addEventListener('load', function () { paint ? setTimeout(go, 4000) : go(); });
                // no server-rendered markup (SSR down or skipped): nothing contentful will paint
                // before the app renders it, so start at once
                d.addEventListener('DOMContentLoaded', function () {
                    var app = d.getElementById('app');
                    if (!app || !app.firstElementChild) go();
                });
            })({$urls});
            JS;

        return new HtmlString($parts['head']."\n<script>".$loader.'</script>');
    }
}
