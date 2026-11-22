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
        // P09 (Later P03 EN panel): each language's field writes in its own direction — Arabic
        // stays right-to-left in the English panel, English left-to-right in the Arabic one
        $withDirection = function (Field $field, string $locale) use ($modifyLocalizedFieldUsing): Field {
            if (method_exists($field, 'extraInputAttributes')) {
                $field->extraInputAttributes(['dir' => $locale === 'ar' ? 'rtl' : 'ltr'], merge: true);
            }

            $modified = $modifyLocalizedFieldUsing !== null ? $modifyLocalizedFieldUsing($field, $locale) : null;

            return $modified instanceof Field ? $modified : $field;
        };

        // @phpstan-ignore method.notFound
        return $field->translatable(modifyLocalizedFieldUsing: $withDirection);
    }
}
