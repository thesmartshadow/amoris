<?php

namespace App\Domain\Auth\Exceptions;

use RuntimeException;

/**
 * The change would leave the store without an active owner account.
 */
final class LastActiveOwner extends RuntimeException
{
    public function __construct()
    {
        parent::__construct('The store must keep at least one active owner account.');
    }
}
