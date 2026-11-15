{{-- Order timeline: placement, every status change, fee and payment entries (oldest first). --}}
@php($order = $getRecord())
<ol class="space-y-3">
    <li class="flex gap-3 text-sm">
        <span class="mt-1.5 size-2 shrink-0 rounded-full bg-gray-400"></span>
        <div>
            <div class="font-medium">{{ __('admin.orders.history.placed') }}</div>
            <div class="text-gray-500 tabular-nums" dir="ltr">{{ $order->placed_at->timezone('Asia/Baghdad')->format('Y-m-d H:i') }}</div>
        </div>
    </li>
    @foreach ($order->statusHistory()->with('admin')->get() as $entry)
        <li class="flex gap-3 text-sm">
            <span class="mt-1.5 size-2 shrink-0 rounded-full bg-primary-500"></span>
            <div>
                <div class="font-medium">
                    @if ($entry->from_status !== $entry->to_status)
                        {{ $entry->from_status?->getLabel() ?? '—' }} {{ app()->getLocale() === 'ar' ? '←' : '→' }} {{ $entry->to_status->getLabel() }}
                    @else
                        {{ $entry->note }}
                    @endif
                </div>
                @if ($entry->from_status !== $entry->to_status && $entry->note)
                    <div>{{ $entry->note }}</div>
                @endif
                <div class="text-gray-500">
                    <span class="tabular-nums" dir="ltr">{{ $entry->created_at->timezone('Asia/Baghdad')->format('Y-m-d H:i') }}</span>
                    · {{ __('admin.orders.history.by') }}
                    {{ $entry->admin?->name ?? ($entry->user_id ? __('admin.orders.history.customer') : __('admin.orders.history.system')) }}
                </div>
            </div>
        </li>
    @endforeach
</ol>
