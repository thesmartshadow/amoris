<?php

namespace App\Enums;

enum AdminRole: string
{
    case Owner = 'owner';
    case Staff = 'staff';
}
