<?php

test('the root redirects to the default locale', function () {
    $this->get(route('home'))->assertRedirect('/ar');
});
