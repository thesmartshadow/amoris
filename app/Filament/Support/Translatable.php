<?php

namespace App\Filament\Support;

use Closure;
use Filament\Forms\Components\Field;
use Filament\Schemas\Components\Component;

/**
 * Wraps a field in one tab per store locale (ar, en) through the outerweb translatable-fields
 * macro; state lives at `<name>.<locale>`, matching spatie/laravel-translatable columns and the
 * `{ar: [...], en: [...]}` notes lists. The macro is registered by the panel plugin, hence the one ignore.
 */
final class Translatable
{
    /**
     * @param  (Closure(Field, string): Field)|null  $modifyLocalizedFieldUsing
     */
    public static function make(Field $field, ?Closure $modifyLocalizedFieldUsing = null): Component
    {
        // @phpstan-ignore method.notFound
        return $field->translatable(modifyLocalizedFieldUsing: $modifyLocalizedFieldUsing);
    }
}
