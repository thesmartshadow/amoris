<?php

// The design lab is a local-only tool (PLAN P01): it must not exist in any other environment.
beforeEach(function () {
    $this->withoutVite();
});

test('the design lab is not registered outside the local environment', function () {
    expect(app()->isLocal())->toBeFalse();

    $this->get('/ar/design-lab/type')->assertNotFound();
    $this->get('/en/design-lab/brand')->assertNotFound();
});
