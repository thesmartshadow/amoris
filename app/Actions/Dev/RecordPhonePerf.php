<?php

namespace App\Actions\Dev;

use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

/**
 * P01d round 4 (lab only): validates one phone performance sample against a strict schema
 * and appends it as a JSON line to storage/logs/phone-perf.jsonl. Unknown keys are rejected
 * at every level (top level here, nested levels through the `array:<keys>` rule).
 */
class RecordPhonePerf
{
    private const STATS = 'frames,fps,p50,p95,max,js_p50,js_p95,long_tasks,long_max';

    private const TOP_LEVEL = [
        'v', 'session', 'kind', 'page', 'tier', 'quality', 'startup', 'perf', 'dpr', 'device_dpr', 'viewport', 'gpu',
        'ua', 't', 'ready_ms', 'startup_long_max', 'hidden', 'window', 'loaf', 'bench',
    ];

    public function __construct(private ?string $path = null) {}

    public function path(): string
    {
        return $this->path ?? storage_path('logs/phone-perf.jsonl');
    }

    /**
     * @param  array<mixed>  $sample
     * @return array<string, mixed>
     *
     * @throws ValidationException
     */
    public function __invoke(array $sample, ?string $ip): array
    {
        $unknown = array_diff(array_map('strval', array_keys($sample)), self::TOP_LEVEL);
        if ($unknown !== []) {
            throw ValidationException::withMessages(['sample' => 'Unknown keys: '.implode(', ', $unknown)]);
        }

        $number = 'numeric|min:0|max:100000';
        $validated = Validator::make($sample, [
            'v' => 'required|integer|in:1',
            'session' => 'required|string|regex:/^[a-z0-9]{4,16}$/',
            'kind' => 'required|in:summary,bench,final',
            'page' => 'required|string|max:200|starts_with:/',
            'tier' => 'required|in:high,mid,low,pending',
            // P04 live quality: the start rung, the rung now (-1 = LOW), every step down
            'quality' => 'sometimes|array:start,level,pinned,reason,steps',
            'quality.start' => 'exclude_without:quality|present|nullable|integer|between:-1,20',
            'quality.level' => 'exclude_without:quality|present|nullable|integer|between:-1,20',
            'quality.pinned' => 'exclude_without:quality|required|boolean',
            'quality.reason' => 'exclude_without:quality|present|string|max:60|regex:/^[a-zA-Z0-9 \-]*$/',
            'quality.steps' => 'exclude_without:quality|present|array|max:12',
            'quality.steps.*' => 'exclude_without:quality|array:at,from,to,reason,ratio',
            'quality.steps.*.at' => 'exclude_without:quality|required|integer|min:0',
            'quality.steps.*.from' => 'exclude_without:quality|required|integer|between:-1,20',
            'quality.steps.*.to' => 'exclude_without:quality|required|integer|between:-1,20',
            'quality.steps.*.reason' => 'exclude_without:quality|required|in:slow,floor,context-lost',
            'quality.steps.*.ratio' => 'exclude_without:quality|required|numeric|min:0|max:1000',
            // P04: the timed startup steps (P08: up to 100, each with when it ended, so one
            // phone run splits the time to ready into waiting and working)
            'startup' => 'sometimes|array|max:100',
            'startup.*' => 'array:name,ms,at',
            'startup.*.name' => 'required|string|max:60',
            'startup.*.ms' => 'required|integer|min:0|max:120000',
            'startup.*.at' => 'sometimes|integer|min:0|max:3600000',
            'perf' => 'required|string|max:100|regex:/^[a-z,\-]*$/',
            'dpr' => 'required|numeric|between:0.25,6',
            'device_dpr' => 'required|numeric|between:0.25,6',
            'viewport' => 'required|array:w,h',
            'viewport.w' => 'required|integer|between:1,10000',
            'viewport.h' => 'required|integer|between:1,10000',
            'gpu' => 'present|string|max:200',
            'ua' => 'required|string|max:300',
            't' => 'required|integer|min:0',
            'ready_ms' => 'present|nullable|integer|min:0',
            'startup_long_max' => 'required|integer|min:0',
            'hidden' => 'required|boolean',
            'window' => 'required|array:'.self::STATS.',ticks,heap_mb,hz',
            'window.frames' => 'required|integer|min:0',
            'window.long_tasks' => 'required|integer|min:0',
            'window.ticks' => 'sometimes|integer|min:0',
            'window.heap_mb' => 'sometimes|nullable|'.$number,
            'window.hz' => 'sometimes|integer|between:0,1000',
            ...$this->statRules('window', $number),
            'loaf' => 'sometimes|array|max:10',
            'loaf.*' => 'array:dur,blocking,script,invoker',
            'loaf.*.dur' => 'required|'.$number,
            'loaf.*.blocking' => 'required|'.$number,
            'loaf.*.script' => 'present|string|max:200',
            'loaf.*.invoker' => 'present|string|max:120',
            'bench' => 'sometimes|array:id,run,runs,config,scenes',
            'bench.id' => 'required_with:bench|string|regex:/^[a-z0-9]{4,16}$/',
            'bench.run' => 'required_with:bench|integer|between:1,20',
            'bench.runs' => 'required_with:bench|integer|between:1,20',
            'bench.config' => 'required_with:bench|string|max:100|regex:/^[a-zA-Z0-9,\-]*$/',
            'bench.scenes' => 'required_with:bench|array|max:12',
            'bench.scenes.*' => 'array:name,ms,top,'.self::STATS,
            'bench.scenes.*.top' => 'sometimes|string|max:120',
            'bench.scenes.*.name' => 'required|in:intro,seam,story,cards,pour,back',
            'bench.scenes.*.ms' => 'required|integer|min:0|max:120000',
            'bench.scenes.*.frames' => 'required|integer|min:0',
            'bench.scenes.*.long_tasks' => 'required|integer|min:0',
            ...$this->statRules('bench.scenes.*', $number),
        ])->validate();

        $line = ['at' => now()->toIso8601String(), 'ip' => $ip, ...$validated];
        file_put_contents($this->path(), json_encode($line, JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR)."\n", FILE_APPEND | LOCK_EX);

        return $line;
    }

    /**
     * @return array<string, string>
     */
    private function statRules(string $prefix, string $number): array
    {
        $rules = [];
        foreach (['fps', 'p50', 'p95', 'max', 'js_p50', 'js_p95', 'long_max'] as $key) {
            $rules["{$prefix}.{$key}"] = 'required|'.$number;
        }

        return $rules;
    }
}
