{{-- The customer's order confirmation (P07): number, lines, totals, where it goes, COD, next steps. --}}
@php($end = in_array(app()->getLocale(), config('app.rtl_locales'), true) ? 'left' : 'right')
<x-email-layout :title="__('mail.order.subject', ['number' => $number])" :preheader="$preheader" :action="['url' => $url, 'label' => __('mail.order.button')]">
    <h1 style="margin:0 0 8px;font-size:22px;line-height:1.4;font-weight:bold;color:#1b1a1f;">{{ $heading }}</h1>
    <p style="margin:0 0 20px;">{{ __('mail.order.intro') }} <strong dir="ltr" style="unicode-bidi:isolate;">{{ $number }}</strong></p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:1px solid #d9cfc2;">
        @foreach ($lines as $line)
            <tr>
                <td style="padding:10px 0;border-bottom:1px solid #d9cfc2;">
                    <strong>{{ $line['name'] }}</strong><br>
                    <span style="font-size:14px;color:#4a4650;">{{ $line['detail'] }}</span>
                </td>
                <td style="padding:10px 0;border-bottom:1px solid #d9cfc2;white-space:nowrap;" align="{{ $end }}">{{ $line['total'] }}</td>
            </tr>
        @endforeach
        <tr><td style="padding:10px 0 0;">{{ __('mail.order.subtotal') }}</td><td style="padding:10px 0 0;white-space:nowrap;" align="{{ $end }}">{{ $subtotal }}</td></tr>
        <tr><td style="padding:4px 0;">{{ __('mail.order.delivery') }}</td><td style="padding:4px 0;white-space:nowrap;" align="{{ $end }}">{{ $fee }}</td></tr>
        <tr><td style="padding:8px 0;border-top:1px solid #1b1a1f;font-weight:bold;">{{ __('mail.order.total') }}</td><td style="padding:8px 0;border-top:1px solid #1b1a1f;font-weight:bold;white-space:nowrap;" align="{{ $end }}">{{ $total }}</td></tr>
    </table>
    <p style="margin:20px 0 4px;"><strong>{{ __('mail.order.deliver_to') }}</strong> {{ $place }}</p>
    <p style="margin:0 0 4px;"><strong>{{ __('mail.order.payment') }}</strong> {{ __('mail.order.cod') }}</p>
    @if ($deliveryNote)
        <p style="margin:12px 0 0;font-size:14px;color:#4a4650;">{{ $deliveryNote }}</p>
    @endif
    <p style="margin:16px 0 0;">{{ __('mail.order.next') }}</p>
</x-email-layout>
