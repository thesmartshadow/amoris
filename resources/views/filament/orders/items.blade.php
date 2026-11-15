{{-- Order lines from the order's own snapshot (never the live catalog). $getRecord() is the Order. --}}
@php($order = $getRecord())
@php($locale = app()->getLocale())
<div class="overflow-x-auto">
    <table class="w-full text-sm">
        <thead>
            <tr class="text-gray-500">
                <th class="py-2 text-start font-medium">{{ __('admin.orders.product') }}</th>
                <th class="py-2 text-start font-medium">{{ __('admin.orders.size') }}</th>
                <th class="py-2 text-start font-medium">{{ __('admin.orders.qty') }}</th>
                <th class="py-2 text-start font-medium">{{ __('admin.orders.unit_price') }}</th>
                <th class="py-2 text-start font-medium">{{ __('admin.orders.line_total') }}</th>
            </tr>
        </thead>
        <tbody>
            @foreach ($order->items()->orderBy('id')->get() as $item)
                <tr class="border-t border-gray-200 dark:border-white/10">
                    <td class="py-2">
                        <div class="font-medium">{{ $item->product_name_snapshot[$locale] ?? $item->product_name_snapshot['ar'] ?? '' }}</div>
                        <div class="text-gray-500">{{ $item->brand_name_snapshot[$locale] ?? $item->brand_name_snapshot['ar'] ?? '' }} · <span dir="ltr">{{ $item->sku }}</span></div>
                    </td>
                    <td class="py-2 tabular-nums">{{ $item->size_ml }} {{ __('admin.units.ml') }}</td>
                    <td class="py-2 tabular-nums">{{ $item->qty }}</td>
                    <td class="py-2 tabular-nums">
                        {{ number_format($item->unit_price) }}
                        @if ($item->compare_at_price)
                            <span class="text-gray-400 line-through">{{ number_format($item->compare_at_price) }}</span>
                        @endif
                    </td>
                    <td class="py-2 tabular-nums">{{ number_format($item->line_total) }} {{ __('admin.money.iqd') }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>
</div>
