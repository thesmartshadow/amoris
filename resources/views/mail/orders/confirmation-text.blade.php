{{ $heading }}

{{ __('mail.order.intro') }} {{ $number }}

@foreach ($lines as $line)
- {{ $line['name'] }} ({{ $line['detail'] }}): {{ $line['total'] }}
@endforeach

{{ __('mail.order.subtotal') }}: {{ $subtotal }}
{{ __('mail.order.delivery') }}: {{ $fee }}
{{ __('mail.order.total') }}: {{ $total }}

{{ __('mail.order.deliver_to') }} {{ $place }}
{{ __('mail.order.payment') }} {{ __('mail.order.cod') }}
@if ($deliveryNote)
{{ $deliveryNote }}
@endif

{{ __('mail.order.next') }}

{{ __('mail.order.button') }}: {{ $url }}

— {{ __('mail.layout.footer') }}
