<?php

use App\Models\Address;
use App\Models\Governorate;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

/*
 * P08 step 0 (owner, from P07 F6): addresses kept through the first reset of a never-proven email
 * are flagged until the customer reviews them (keep, edit, or make default). While one is flagged
 * the account says so and checkout preselects no address.
 */

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->actingAs($this->user);
});

function flaggedAddress(User $user, array $attributes = []): Address
{
    return Address::factory()->for($user)->create(['needs_review' => true, ...$attributes]);
}

test('the account and the address book say which addresses need review', function () {
    $flagged = flaggedAddress($this->user);
    $fine = Address::factory()->for($this->user)->create();

    $this->get('/ar/account')->assertOk()
        ->assertInertia(fn (Assert $page) => $page->where('counts.addressesToReview', 1));
    $this->get('/ar/account/addresses')->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('addresses', fn ($addresses) => collect($addresses)->pluck('needsReview', 'id')->all()
                === [$fine->id => false, $flagged->id => true]));
});

test('keeping, editing or making an address the default reviews it', function () {
    [$kept, $edited, $defaulted] = [flaggedAddress($this->user), flaggedAddress($this->user), flaggedAddress($this->user)];

    $this->post("/ar/account/addresses/{$kept->id}/keep")->assertRedirect()->assertSessionHas('status');
    $this->put("/ar/account/addresses/{$edited->id}", [
        'recipient_name' => 'زينب علي', 'phone' => '07701234567', 'governorate_id' => $edited->governorate_id,
        'area' => 'الكرادة', 'address_line' => 'شارع 62', 'notes' => null,
    ])->assertSessionHasNoErrors();
    $this->post("/ar/account/addresses/{$defaulted->id}/default")->assertRedirect();

    expect(Address::query()->where('needs_review', true)->count())->toBe(0)
        ->and($defaulted->fresh()->is_default)->toBeTrue();
});

test('another customer\'s address cannot be kept', function () {
    $theirs = flaggedAddress(User::factory()->create());

    $this->post("/ar/account/addresses/{$theirs->id}/keep")->assertNotFound();

    expect($theirs->fresh()->needs_review)->toBeTrue();
});

test('checkout preselects the default address, and none while one needs review', function () {
    $governorate = Governorate::factory()->create();
    cartWith($this->user, [[onSale(), 1]]);
    $default = Address::factory()->for($this->user)->default()->create(['governorate_id' => $governorate->id]);

    expect(checkoutPage()['selectedAddressId'])->toBe($default->id);

    $flagged = flaggedAddress($this->user, ['governorate_id' => $governorate->id]);
    $page = checkoutPage();

    expect($page['selectedAddressId'])->toBeNull()
        ->and(collect($page['addresses'])->firstWhere('id', $flagged->id)['needsReview'])->toBeTrue();

    // choosing it explicitly still places the order
    $quote = collect($page['governorates'])->firstWhere('id', $governorate->id)['quote'];
    $this->post('/ar/checkout', ['idempotency_key' => $page['idempotencyKey'], 'address_id' => $flagged->id, 'quote' => $quote])
        ->assertSessionHasNoErrors()->assertRedirect();
});
