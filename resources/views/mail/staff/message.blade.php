{{-- E-mail to the store's own people (P10a-QA D-6): heading, lines, an optional code, an optional button. --}}
<x-email-layout :title="$heading" :preheader="$preheader" :action="$url ? ['url' => $url, 'label' => $button] : null">
    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.4;font-weight:bold;color:#1b1a1f;">{{ $heading }}</h1>
    @foreach ($lines as $line)
        <p style="margin:0 0 12px;">{{ $line }}</p>
    @endforeach
    @if (! empty($code))
        <p dir="ltr" style="margin:8px 0 20px;font-size:28px;line-height:1.2;font-weight:bold;letter-spacing:6px;color:#1b1a1f;text-align:center;">{{ $code }}</p>
    @endif
    @if (! empty($note))
        <p style="margin:16px 0 0;font-size:14px;color:#4a4650;">{{ $note }}</p>
    @endif
</x-email-layout>
