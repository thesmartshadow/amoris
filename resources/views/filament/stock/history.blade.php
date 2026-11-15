{{-- Per-size stock movements (newest first). Rendered inside a Filament modal. --}}
<div class="overflow-x-auto">
    @if ($movements->isEmpty())
        <p class="text-sm text-gray-500">—</p>
    @else
        <table class="w-full text-sm">
            <thead>
                <tr class="text-start text-gray-500">
                    <th class="py-1 text-start font-medium">{{ __('admin.common.created_at') }}</th>
                    <th class="py-1 text-start font-medium">{{ __('admin.stock.delta') }}</th>
                    <th class="py-1 text-start font-medium">{{ __('admin.stock.stock_after') }}</th>
                    <th class="py-1 text-start font-medium">{{ __('admin.stock.reason') }}</th>
                    <th class="py-1 text-start font-medium">{{ __('admin.stock.admin') }}</th>
                    <th class="py-1 text-start font-medium">{{ __('admin.stock.note') }}</th>
                </tr>
            </thead>
            <tbody>
                @foreach ($movements as $movement)
                    <tr class="border-t border-gray-200 dark:border-white/10">
                        <td class="py-1 tabular-nums" dir="ltr">{{ $movement->created_at->timezone('Asia/Baghdad')->format('Y-m-d H:i') }}</td>
                        <td class="py-1 tabular-nums" dir="ltr">{{ $movement->delta > 0 ? '+' : '' }}{{ $movement->delta }}</td>
                        <td class="py-1 tabular-nums">{{ $movement->stock_after }}</td>
                        <td class="py-1">{{ $movement->reason->getLabel() }}@if ($movement->order) · {{ $movement->order->number }}@endif</td>
                        <td class="py-1">{{ $movement->admin?->name ?? '—' }}</td>
                        <td class="py-1">{{ $movement->note ?? '—' }}</td>
                    </tr>
                @endforeach
            </tbody>
        </table>
    @endif
</div>
