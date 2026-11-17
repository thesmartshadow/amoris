<?php

return [
    'layout' => [
        'link_fallback' => 'If the button does not work, copy this link into your browser:',
        'cod' => 'Cash on delivery',
        'footer' => 'You received this email because your address is registered with our store. If you did not ask for it, ignore it.',
    ],
    'verify' => [
        'subject' => 'Confirm your email',
        'heading' => 'Hello :name',
        'line' => 'Press the button to confirm the email address of your account.',
        'button' => 'Confirm email',
        'note' => 'The link is valid for :minutes minutes.',
    ],
    'reset' => [
        'subject' => 'Reset your password',
        'heading' => 'Password reset request',
        'line' => 'We received a request to change the password of your account. Press the button to choose a new one.',
        'button' => 'Choose a new password',
        'note' => 'The link is valid for :minutes minutes. If you did not ask for this, do nothing.',
    ],
    'email_changed' => [
        'subject' => 'The email of your account was changed',
        'heading' => 'Your account email was changed',
        'line' => 'The email of your account is now :email. Sign-in links and order emails will go there from now on.',
        'button' => 'Open the store',
        'note' => 'If you did not make this change, call the store right away using the numbers at the bottom of the site.',
    ],
];
