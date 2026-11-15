<?php

namespace App\Domain\Content;

use RuntimeException;

/**
 * A home-section change that breaks a content rule (one per scene, house-only collection, ...).
 * `field` names the form field the message belongs to.
 */
final class InvalidHomeSection extends RuntimeException
{
    public function __construct(public readonly string $field, string $message)
    {
        parent::__construct($message);
    }
}
