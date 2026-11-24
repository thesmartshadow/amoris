<?php

use App\Logging\RedactPersonalData;

it('removes emails, Iraqi phone numbers and PostgreSQL key details from log text', function (string $in, string $out) {
    expect(RedactPersonalData::redact($in))->toBe($out);
})->with([
    'email' => ['order for zahra.ali@gmail.com failed', 'order for [email] failed'],
    'local mobile' => ['call 07701234567 now', 'call [phone] now'],
    'spaced mobile' => ['call 0770 123 4567', 'call [phone]'],
    'international' => ['+9647701234567', '[phone]'],
    'arabic-indic' => ['الرقم ٠٧٧٠١٢٣٤٥٦٧', 'الرقم [phone]'],
    'postgres detail' => ['DETAIL:  Key (email)=(x@y.iq) already exists.', 'DETAIL:  Key (email)=([redacted]) already exists.'],
    'order number kept' => ['order AM-2026-000123 total 65000', 'order AM-2026-000123 total 65000'],
]);
