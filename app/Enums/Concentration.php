<?php

namespace App\Enums;

enum Concentration: string
{
    case Parfum = 'parfum';
    case Extrait = 'extrait';
    case Edp = 'edp';
    case Edt = 'edt';
    case Edc = 'edc';
    case Oil = 'oil';
    case Other = 'other';
}
