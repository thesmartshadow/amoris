{{ $heading }}

@foreach ($lines as $line)
{{ $line }}

@endforeach
@if (! empty($code))
{{ $code }}

@endif
@if (! empty($url))
{{ $button }}: {{ $url }}

@endif
@if (! empty($note))
{{ $note }}

@endif
— {{ __('mail.layout.footer') }}
