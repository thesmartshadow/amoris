{{ $heading }}

@foreach ($lines as $line)
{{ $line }}

@endforeach
{{ $button }}: {{ $url }}

@if (! empty($note))
{{ $note }}

@endif
— {{ __('mail.layout.footer') }}
