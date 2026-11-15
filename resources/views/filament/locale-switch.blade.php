@php($other = app()->getLocale() === 'ar' ? 'en' : 'ar')
<form method="POST" action="{{ route('filament.admin.locale') }}" class="flex items-center">
    @csrf
    <input type="hidden" name="locale" value="{{ $other }}">
    <x-filament::button type="submit" color="gray" size="sm" outlined :tooltip="__('admin.locale.switch_hint')">
        <span lang="{{ $other }}">{{ $other === 'ar' ? 'العربية' : 'English' }}</span>
    </x-filament::button>
</form>
