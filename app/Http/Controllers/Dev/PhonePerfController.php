<?php

namespace App\Http\Controllers\Dev;

use App\Actions\Dev\RecordPhonePerf;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use JsonException;

/**
 * P01d round 4 (lab only): receives the ?debug=1 HUD's phone performance samples. The body
 * is JSON sent as text/plain (sendBeacon on pagehide cannot set a JSON content type or a
 * CSRF header), so it is decoded here. Registered only when APP_ENV=local (routes/dev.php).
 */
class PhonePerfController extends Controller
{
    private const MAX_BYTES = 16384;

    public function __invoke(Request $request, RecordPhonePerf $record): Response
    {
        $raw = $request->getContent();
        abort_if(strlen($raw) > self::MAX_BYTES, 413);

        try {
            $sample = json_decode($raw, true, 8, JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            abort(422, 'Body is not JSON.');
        }
        abort_unless(is_array($sample), 422, 'Body is not a JSON object.');

        $record($sample, $request->ip());

        return response()->noContent();
    }
}
