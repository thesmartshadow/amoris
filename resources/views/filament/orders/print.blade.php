@php($locale = app()->getLocale())
<!doctype html>
<html lang="{{ $locale }}" dir="{{ $locale === 'ar' ? 'rtl' : 'ltr' }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>{{ __('admin.orders.print.title', ['number' => $order->number]) }}</title>
    <style>
        body { font-family: 'Readex Pro', system-ui, sans-serif; color: #162443; margin: 24px; font-size: 14px; }
        h1 { font-size: 20px; margin: 0 0 4px; }
        .muted { color: #5b6476; }
        table { width: 100%; border-collapse: collapse; margin-top: 16px; }
        th, td { padding: 6px 4px; border-bottom: 1px solid #d8d2c8; text-align: start; }
        .num { font-variant-numeric: tabular-nums; }
        .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-top: 16px; }
        .totals td { border: none; }
        @media print { body { margin: 0; } .noprint { display: none; } }
    </style>
</head>
<body>
    <button class="noprint" type="button" id="print">{{ __('admin.orders.actions.print') }}</button>
    {{-- P09 CSP: no inline handlers; a nonced listener instead --}}
    <script nonce="{{ Vite::cspNonce() }}">document.getElementById('print').addEventListener('click', function () { window.print(); });</script>
    <h1>{{ __('admin.orders.print.store') }} — {{ __('admin.orders.print.title', ['number' => $order->number]) }}</h1>
    <div class="muted num" dir="ltr">{{ $order->placed_at->timezone('Asia/Baghdad')->format('Y-m-d H:i') }}</div>

    <div class="grid">
        <div>
            <strong>{{ __('admin.orders.recipient') }}:</strong> {{ $order->shipping_recipient_name }}<br>
            <strong>{{ __('admin.orders.phone') }}:</strong> <span dir="ltr">{{ $order->shipping_phone }}</span><br>
            <strong>{{ __('admin.orders.governorate') }}:</strong> {{ $order->shipping_governorate_name[$locale] ?? $order->shipping_governorate_name['ar'] ?? '' }}<br>
            <strong>{{ __('admin.orders.area') }}:</strong> {{ $order->shipping_area }}<br>
            <strong>{{ __('admin.orders.address') }}:</strong> {{ $order->shipping_address_line }}
            @if ($order->shipping_notes)<br><strong>{{ __('admin.orders.shipping_notes') }}:</strong> {{ $order->shipping_notes }}@endif
        </div>
        <div>
            <strong>{{ __('admin.orders.status') }}:</strong> {{ $order->status->getLabel() }}<br>
            <strong>{{ __('admin.orders.payment_status') }}:</strong> {{ $order->payment_status->getLabel() }} ({{ __('admin.orders.payment_method') }})
            @if ($order->customer_note)<br><strong>{{ __('admin.orders.customer_note') }}:</strong> {{ $order->customer_note }}@endif
        </div>
    </div>

    <table>
        <thead>
            <tr>
                <th>{{ __('admin.orders.product') }}</th>
                <th>{{ __('admin.orders.size') }}</th>
                <th>{{ __('admin.orders.qty') }}</th>
                <th>{{ __('admin.orders.unit_price') }}</th>
                <th>{{ __('admin.orders.line_total') }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($items as $item)
                <tr>
                    <td>{{ $item->product_name_snapshot[$locale] ?? $item->product_name_snapshot['ar'] ?? '' }} — {{ $item->brand_name_snapshot[$locale] ?? $item->brand_name_snapshot['ar'] ?? '' }} <span class="muted" dir="ltr">{{ $item->sku }}</span></td>
                    <td class="num">{{ $item->size_ml }} {{ __('admin.units.ml') }}</td>
                    <td class="num">{{ $item->qty }}</td>
                    <td class="num">{{ number_format($item->unit_price) }}</td>
                    <td class="num">{{ number_format($item->line_total) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table class="totals">
        <tr><td>{{ __('admin.orders.subtotal') }}</td><td class="num">{{ number_format($order->subtotal) }} {{ __('admin.money.iqd') }}</td></tr>
        <tr><td>{{ __('admin.orders.delivery_fee') }}</td><td class="num">{{ $order->delivery_fee === null ? __('admin.orders.fee_unknown') : number_format($order->delivery_fee).' '.__('admin.money.iqd') }}</td></tr>
        <tr><td><strong>{{ __('admin.orders.total') }}</strong></td><td class="num"><strong>{{ number_format($order->total) }} {{ __('admin.money.iqd') }}</strong></td></tr>
    </table>
</body>
</html>
