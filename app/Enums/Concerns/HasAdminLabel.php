<?php

namespace App\Enums\Concerns;

/**
 * Filament label for a backed enum: `admin.enums.<EnumName>.<value>` (lang/{ar,en}/admin.php).
 */
trait HasAdminLabel
{
    public function getLabel(): string
    {
        return __('admin.enums.'.class_basename(self::class).'.'.$this->value);
    }
}
