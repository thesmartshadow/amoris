<?php

use App\Actions\Account\SaveAddress;
use App\Models\Address;
use App\Models\Governorate;
use App\Models\User;
use App\Notifications\EmailChangedNotice;
use Illuminate\Support\Facades\Notification;

function addressInput(array $overrides = []): array
{
    return [
        'recipient_name' => 'زينب علي',
        'phone' => '07701234567',
        'governorate_id' => Governorate::query()->value('id') ?? Governorate::factory()->create()->id,
        'area' => 'الحلة',
        'address_line' => 'شارع ٤٠، قرب مول BDC',
        ...$overrides,
    ];
}

function defaults(User $user): array
{
    return Address::query()->where('user_id', $user->id)->where('is_default', true)->pluck('id')->all();
}

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

test('the first address becomes the default; later ones only when asked, and there is always exactly one', function () {
    $this->post('/ar/account/addresses', addressInput())->assertRedirect('/ar/account/addresses');
    $first = Address::query()->sole();
    expect($first->is_default)->toBeTrue();

    $this->post('/ar/account/addresses', addressInput(['area' => 'الكرادة']));
    expect(defaults($this->user))->toBe([$first->id]);

    $this->post('/ar/account/addresses', addressInput(['area' => 'المنصور', 'is_default' => true]));
    $third = Address::query()->where('area', 'المنصور')->sole();
    expect(defaults($this->user))->toBe([$third->id]);

    $this->post("/ar/account/addresses/{$first->id}/default");
    expect(defaults($this->user))->toBe([$first->id]);

    // deleting the default hands it to the newest remaining address
    $this->delete("/ar/account/addresses/{$first->id}");
    expect(defaults($this->user))->toBe([$third->id]);
});

test('the recipient may differ from the account holder', function () {
    $this->post('/en/account/addresses', addressInput(['recipient_name' => 'Someone Else', 'phone' => '07801112233']));

    expect(Address::query()->sole())
        ->recipient_name->toBe('Someone Else')
        ->phone->toBe('07801112233')
        ->user_id->toBe($this->user->id);
});

test('Iraqi mobile numbers are accepted in their usual forms and stored one way', function (string $typed) {
    $this->post('/ar/account/addresses', addressInput(['phone' => $typed]))->assertSessionHasNoErrors();

    expect(Address::query()->sole()->phone)->toBe('07701234567');
})->with([
    'local' => '07701234567',
    'spaces' => '0770 123 4567',
    'dashes' => '0770-123-4567',
    'plus country code' => '+9647701234567',
    'country code' => '9647701234567',
    'double zero' => '009647701234567',
    'Arabic-Indic digits' => '٠٧٧٠١٢٣٤٥٦٧',
    'Eastern Arabic-Indic digits' => '۰۷۷۰۱۲۳۴۵۶۷',
]);

test('numbers that are not Iraqi mobiles are refused in Arabic', function (string $typed) {
    $this->post('/ar/account/addresses', addressInput(['phone' => $typed]))->assertSessionHasErrors('phone');

    expect(session('errors')->first('phone'))->toMatch('/\p{Arabic}/u')
        ->and(Address::query()->count())->toBe(0);
})->with(['0770123456', '07201234567', '+447700900123', '0123456789', 'abc']);

test('the profile phone uses the same rule and is optional', function () {
    $this->put('/ar/account/profile', ['name' => 'زينب', 'email' => $this->user->email, 'phone' => '+964 770 123 4567'])->assertSessionHasNoErrors();
    expect($this->user->fresh()->phone)->toBe('07701234567');

    $this->put('/ar/account/profile', ['name' => 'زينب', 'email' => $this->user->email, 'phone' => ''])->assertSessionHasNoErrors();
    expect($this->user->fresh()->phone)->toBeNull();

    $this->put('/ar/account/profile', ['name' => 'زينب', 'email' => $this->user->email, 'phone' => '12345'])->assertSessionHasErrors('phone');
});

test('a deactivated governorate cannot be chosen for a new address', function () {
    $closed = Governorate::factory()->create(['is_active' => false]);

    $this->post('/ar/account/addresses', addressInput(['governorate_id' => $closed->id]))->assertSessionHasErrors('governorate_id');
});

test('an account keeps at most the address limit', function () {
    Address::factory()->count(SaveAddress::MAX_ADDRESSES)->for($this->user)->create(['is_default' => false]);

    $this->post('/ar/account/addresses', addressInput())->assertSessionHasErrors('address_line');
    expect(Address::query()->count())->toBe(SaveAddress::MAX_ADDRESSES);
});

test('changing the email asks for confirmation again; the password change needs the current one', function () {
    $this->put('/en/account/profile', ['name' => 'Zainab', 'email' => 'new@example.com', 'phone' => '', 'current_password' => 'password'])->assertSessionHasNoErrors();
    expect($this->user->fresh())->email->toBe('new@example.com')->email_verified_at->toBeNull();

    $this->put('/en/account/password', ['current_password' => 'wrong', 'password' => 'another-password'])->assertSessionHasErrors('current_password');
    $this->put('/en/account/password', ['current_password' => 'password', 'password' => 'another-password'])->assertSessionHasNoErrors();
    expect(Hash::check('another-password', $this->user->fresh()->password))->toBeTrue();
});

test('an address on a governorate the owner later closed can still be edited', function () {
    $closing = Governorate::factory()->create();
    $this->post('/ar/account/addresses', addressInput(['governorate_id' => $closing->id]));
    $address = Address::query()->sole();
    $closing->forceFill(['is_active' => false])->save();

    $this->put("/ar/account/addresses/{$address->id}", addressInput(['governorate_id' => $closing->id, 'phone' => '07801112233']))
        ->assertSessionHasNoErrors();
    expect($address->fresh()->phone)->toBe('07801112233');

    // but it is not offered to a new address
    $this->post('/ar/account/addresses', addressInput(['governorate_id' => $closing->id]))->assertSessionHasErrors('governorate_id');
});

test('a new email needs the current password and the previous address is told', function () {
    Notification::fake();
    $old = $this->user->email;

    $this->put('/ar/account/profile', ['name' => 'زينب', 'email' => 'taken-over@example.com'])->assertSessionHasErrors('current_password');
    expect($this->user->fresh()->email)->toBe($old);

    $this->put('/ar/account/profile', ['name' => 'زينب', 'email' => 'mine@example.com', 'current_password' => 'password'])->assertSessionHasNoErrors();
    expect($this->user->fresh()->email)->toBe('mine@example.com');
    Notification::assertSentOnDemand(
        EmailChangedNotice::class,
        fn ($notification, $channels, $notifiable) => $notifiable->routes['mail'] === $old && $notification->newEmail === 'mine@example.com',
    );

    // name or phone alone never asks for the password
    $this->put('/ar/account/profile', ['name' => 'زينب علي', 'email' => 'mine@example.com', 'phone' => ''])->assertSessionHasNoErrors();
});
