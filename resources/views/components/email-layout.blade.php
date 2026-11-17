{{--
    AMORIS transactional email layout (P06): verify, reset, and later the order emails (P07).
    Bilingual by the recipient's locale: <html lang dir> and every block's dir/align follow it.
    Email clients ignore stylesheets and web fonts, so styles are inline, colours are the token
    values written out (DESIGN.md §2: navy field, foil wordmark, ivory paper, ink text), corners
    are square, and the layout is one 560 px column of role="presentation" tables.
    Accessible: real text (no text in images), alt on the wordmark, AA contrast, a visible link
    under the button, 16 px body.
    Use: <x-email-layout :title :preheader :action="['url' => …, 'label' => …]">body</x-email-layout>
--}}
@props(['title' => null, 'preheader' => '', 'action' => null, 'footer' => null])
@php
    $locale = app()->getLocale();
    $rtl = in_array($locale, config('app.rtl_locales'), true);
    $dir = $rtl ? 'rtl' : 'ltr';
    $align = $rtl ? 'right' : 'left';
    $font = $rtl
        ? "Tahoma, 'Segoe UI', 'Geeza Pro', Arial, sans-serif"
        : "'Helvetica Neue', 'Segoe UI', Arial, sans-serif";
    $store = (string) (app(\App\Settings\StoreSettings::class)->name[$locale] ?? 'AMORIS');
@endphp
<!DOCTYPE html>
<html lang="{{ $locale }}" dir="{{ $dir }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="x-apple-disable-message-reformatting">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>{{ $title ?? $store }}</title>
</head>
<body style="margin:0;padding:0;background-color:#efe8de;">
    <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;" aria-hidden="true">{{ $preheader }}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#efe8de;">
        <tr>
            <td align="center" style="padding:24px 12px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;width:100%;background-color:#f6f1ea;">
                    <tr>
                        <td align="center" style="background-color:#162443;padding:28px 24px;border-bottom:2px solid #c8a588;">
                            <img src="{{ asset('images/mail/wordmark-foil@2x.png') }}" width="159" height="24" alt="AMORIS" style="display:block;border:0;width:159px;height:24px;">
                        </td>
                    </tr>
                    <tr>
                        <td dir="{{ $dir }}" align="{{ $align }}" style="padding:36px 32px 8px;font-family:{{ $font }};font-size:16px;line-height:1.7;color:#1b1a1f;text-align:{{ $align }};">
                            {{ $slot }}
                        </td>
                    </tr>
                    @if (is_array($action))
                        <tr>
                            <td dir="{{ $dir }}" align="{{ $align }}" style="padding:16px 32px 8px;">
                                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                                    <tr>
                                        <td style="background-color:#162443;border:1px solid #c8a588;">
                                            <a href="{{ $action['url'] }}" style="display:inline-block;padding:14px 32px;font-family:{{ $font }};font-size:16px;line-height:1.2;color:#f6f1ea;text-decoration:none;font-weight:bold;">{{ $action['label'] }}</a>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        <tr>
                            <td dir="{{ $dir }}" align="{{ $align }}" style="padding:16px 32px 8px;font-family:{{ $font }};font-size:14px;line-height:1.6;color:#4a4650;text-align:{{ $align }};">
                                {{ __('mail.layout.link_fallback') }}<br>
                                <a href="{{ $action['url'] }}" dir="ltr" style="color:#7a5c3a;word-break:break-all;">{{ $action['url'] }}</a>
                            </td>
                        </tr>
                    @endif
                    <tr>
                        <td dir="{{ $dir }}" align="{{ $align }}" style="padding:32px 32px 32px;font-family:{{ $font }};font-size:13px;line-height:1.6;color:#4a4650;text-align:{{ $align }};border-top:1px solid #d9cfc2;">
                            {{ $store }} · {{ __('mail.layout.cod') }}<br>
                            {{ $footer ?? __('mail.layout.footer') }}
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
