<?php

namespace App\Actions\Account;

use App\Models\Address;
use App\Models\Governorate;
use App\Models\User;
use App\Rules\IraqiMobile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

/**
 * Creates or edits one of the customer's own addresses (SPEC §6: several addresses, one default).
 * Ownership is never read from input. The recipient's name and phone may differ from the account.
 * The user's address rows are locked so the default moves atomically: the first address becomes
 * the default, and choosing "default" clears the previous one (partial unique index as backstop).
 */
final class SaveAddress
{
    public const int MAX_ADDRESSES = 20;

    /**
     * @param  array<string, mixed>  $input
     */
    public function __invoke(User $user, array $input, ?Address $address = null): Address
    {
        foreach (['label', 'recipient_name', 'phone', 'area', 'address_line', 'notes'] as $key) {
            $input[$key] = is_string($input[$key] ?? null) && trim($input[$key]) !== '' ? trim($input[$key]) : null;
        }

        /** @var array{label: string|null, recipient_name: string, phone: string, governorate_id: int|string, area: string, address_line: string, notes: string|null, is_default?: bool} $data */
        $data = Validator::make($input, [
            'label' => ['nullable', 'string', 'max:40'],
            'recipient_name' => ['required', 'string', 'min:2', 'max:120'],
            'phone' => ['required', 'string', 'max:30', new IraqiMobile],
            // an active governorate, or the one this address already has (kept while editing other
            // fields after the owner deactivated it)
            'governorate_id' => ['required', 'integer', Rule::exists(Governorate::class, 'id')->where(
                fn ($query) => $query->where('is_active', true)->when($address?->governorate_id, fn ($q, $id) => $q->orWhere('id', $id)),
            )],
            'area' => ['required', 'string', 'max:120'],
            'address_line' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:500'],
            'is_default' => ['sometimes', 'boolean'],
        ])->validate();

        return DB::transaction(function () use ($user, $data, $address): Address {
            $ids = Address::query()->where('user_id', $user->id)->lockForUpdate()->orderBy('id')->pluck('id');

            if ($address === null && $ids->count() >= self::MAX_ADDRESSES) {
                throw ValidationException::withMessages([
                    'address_line' => __('store.account.addresses.limit', ['max' => self::MAX_ADDRESSES]),
                ]);
            }

            $address ??= new Address;
            $wantsDefault = (bool) ($data['is_default'] ?? false) || $ids->isEmpty();

            if ($wantsDefault) {
                Address::query()->where('user_id', $user->id)->where('is_default', true)
                    ->when($address->exists, fn ($query) => $query->whereKeyNot($address->id))
                    ->update(['is_default' => false]);
            }

            $address->fill([
                'label' => $data['label'],
                'recipient_name' => $data['recipient_name'],
                'phone' => $data['phone'],
                'governorate_id' => (int) $data['governorate_id'],
                'area' => $data['area'],
                'address_line' => $data['address_line'],
                'notes' => $data['notes'],
            ]);
            $address->user_id = $user->id;

            if ($wantsDefault) {
                $address->is_default = true;
            } elseif (! $address->exists) {
                $address->is_default = false;
            }

            $address->save();

            return $address;
        });
    }
}
