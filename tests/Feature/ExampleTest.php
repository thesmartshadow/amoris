<?php

use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

test('the root redirects to the default locale', function () {
    $this->get(route('home'))->assertRedirect('/ar');
});
