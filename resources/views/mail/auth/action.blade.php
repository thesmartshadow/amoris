{{-- One-action account email (verify, reset): heading, lines, the button, a closing line. --}}
<x-email-layout :title="$heading" :preheader="$preheader" :action="['url' => $url, 'label' => $button]">
    <h1 style="margin:0 0 16px;font-size:22px;line-height:1.4;font-weight:bold;color:#1b1a1f;">{{ $heading }}</h1>
    @foreach ($lines as $line)
        <p style="margin:0 0 12px;">{{ $line }}</p>
    @endforeach
    @if (! empty($note))
        <p style="margin:16px 0 0;font-size:14px;color:#4a4650;">{{ $note }}</p>
    @endif
</x-email-layout>
