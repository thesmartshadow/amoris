<?php

namespace App\Filament\Support;

/**
 * Panel colours from the AMORIS tokens (resources/css/tokens.css). Primary is a foil scale whose
 * 300–600 stops are the token values and whose darker stops end at --foil-ink, so Filament can pick
 * shades with readable text; gray stays Filament's neutral for usability.
 * tests/Unit/AdminThemeTest.php keeps the token stops in sync.
 */
final class AmorisPalette
{
    /** @var array<int, string> */
    public const array FOIL = [
        50 => '#faf6f1',
        100 => '#f3eadf',
        200 => '#ead9c5',
        300 => '#e2c7a5',
        400 => '#d6b48f',
        500 => '#c8a588',
        600 => '#a98563',
        700 => '#8d6c4c',
        800 => '#7a5c3a',
        900 => '#5e4630',
        950 => '#3a2a1c',
    ];

    /** @var array<int, string> */
    public const array WINE = [
        50 => '#fbf2f6',
        100 => '#f5e1ea',
        200 => '#e9bfd1',
        300 => '#d48fae',
        400 => '#bc5f88',
        500 => '#a3325f',
        600 => '#841a4b',
        700 => '#6d103c',
        800 => '#560c30',
        900 => '#470a28',
        950 => '#3d0821',
    ];
}
