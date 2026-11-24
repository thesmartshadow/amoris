<?php

namespace App\Domain\Storefront;

use App\Enums\AnnouncementColor;
use App\Settings\ContentSettings;
use App\Settings\DisplaySettings;
use App\Settings\ExperienceSettings;
use App\Settings\PolicySettings;
use App\Settings\SeoSettings;
use App\Settings\StoreSettings;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;

/**
 * The storefront's shared Inertia props: only what the header, footer and motion gate read, in the
 * request's locale. Settings come from the spatie settings cache (busted on save); the result is
 * sent as an Inertia "once" prop keyed by its own hash, so a client re-receives it only after an
 * owner change.
 *
 * @phpstan-type Shell array{store: array<string, mixed>, display: array<string, string>, experience: array<string, mixed>, announcement: array<string, string|null>|null, description: string, seo: array{title: string|null, image: string, siteName: string, defaultLocale: string}, policies: list<string>}
 */
final class StoreShell
{
    /** @var list<string> */
    public const array POLICIES = ['exchange', 'returns', 'cancellation', 'privacy', 'terms'];

    public function __construct(
        private StoreSettings $store,
        private DisplaySettings $display,
        private ExperienceSettings $experience,
        private ContentSettings $content,
        private PolicySettings $policies,
        private SeoSettings $seo,
    ) {}

    /**
     * Shares `shell` for the current locale as an Inertia "once" prop: a client keeps it across
     * visits and receives it again only when its content changes (the key carries its hash).
     */
    public static function share(): void
    {
        $locale = app()->getLocale();
        $payload = app(self::class)->payload($locale);

        Inertia::share('shell', Inertia::once(fn (): array => $payload)
            ->as('shell:'.$locale.':'.substr(hash('xxh128', (string) json_encode($payload)), 0, 16)));
    }

    /**
     * @return Shell
     */
    public function payload(string $locale): array
    {
        return [
            'store' => [
                'name' => $this->localized($this->store->name, $locale),
                'phones' => $this->store->phones,
                'address' => $this->localized($this->store->address, $locale),
                'mapUrl' => $this->store->map_url,
                'socials' => $this->store->socials,
                'openingHours' => $this->localized($this->store->opening_hours, $locale),
            ],
            'display' => [
                'digits' => $this->display->arabic_digits->value,
                'currency' => $this->localized($this->display->currency_label, $locale) ?? ($locale === 'ar' ? 'د.ع' : 'IQD'),
            ],
            'experience' => [
                'enable3d' => $this->experience->enable_3d_hero,
                'enableIntro' => $this->experience->enable_intro_animation,
                'motionLevel' => $this->experience->motion_level->value,
            ],
            'announcement' => $this->announcement($locale),
            // meta description fallback for every store page (the owner's SEO default)
            'description' => $this->localized($this->seo->default_description, $locale) ?? (string) __('store.hero.sub', [], $locale),
            // P09 SEO: the owner's fallback title, the share image (owner's upload, else the default card)
            'seo' => [
                'title' => $this->localized($this->seo->default_title, $locale),
                'image' => $this->shareImage(),
                'siteName' => $this->localized($this->store->name, $locale) ?? (string) config('app.name'),
                // hreflang x-default = the same page in the owner's default language
                'defaultLocale' => $this->display->default_locale->value,
            ],
            'policies' => array_values(array_filter(self::POLICIES, fn (string $key): bool => $this->policy($key, $locale) !== null)),
        ];
    }

    /**
     * Absolute URL of the image link previews show (WhatsApp, Facebook, X): the owner's upload
     * (re-encoded to a 1200×630 JPEG on save, P09) or the default AMORIS card.
     */
    public function shareImage(): string
    {
        $path = $this->seo->og_image_path;

        if (is_string($path) && $path !== '' && Storage::disk('public')->exists($path)) {
            return url(Storage::disk('public')->url($path));
        }

        return url('/og-default.png');
    }

    /**
     * A policy's text in the locale (plain text, never HTML); null = page hidden.
     */
    public function policy(string $key, string $locale): ?string
    {
        if (! in_array($key, self::POLICIES, true)) {
            return null;
        }

        /** @var array<string, string> $texts */
        $texts = $this->policies->{$key};

        return $this->localized($texts, $locale);
    }

    /**
     * The same page in the other locale(s), path and query kept (language switch + hreflang).
     *
     * @return array<string, string>
     */
    public static function alternates(Request $request): array
    {
        /** @var list<string> $locales */
        $locales = config('app.supported_locales');
        $first = $request->segment(1);
        $query = $request->getQueryString();
        $alternates = [];

        foreach ($locales as $locale) {
            $path = in_array($first, $locales, true)
                ? $locale.substr('/'.ltrim($request->path(), '/'), strlen('/'.$first))
                : $locale;
            $alternates[$locale] = url(rtrim($path, '/')).($query !== null ? '?'.$query : '');
        }

        return $alternates;
    }

    /**
     * @return array{text: string, link: string|null, color: string}|null
     */
    private function announcement(string $locale): ?array
    {
        $value = $this->content->announcement;
        $text = is_array($value['text'] ?? null) ? $this->localized($value['text'], $locale) : null;

        if (($value['active'] ?? false) !== true || $text === null) {
            return null;
        }

        $link = $value['link'] ?? null;

        return [
            'text' => $text,
            'link' => is_string($link) && $link !== '' ? $link : null,
            'color' => (AnnouncementColor::tryFrom((string) ($value['color'] ?? '')) ?? AnnouncementColor::Navy)->value,
        ];
    }

    /**
     * @param  array<string, string|null>  $values
     */
    private function localized(array $values, string $locale): ?string
    {
        $text = $values[$locale] ?? null;

        return is_string($text) && trim($text) !== '' ? trim($text) : null;
    }
}
