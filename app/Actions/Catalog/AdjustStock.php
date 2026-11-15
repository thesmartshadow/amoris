<?php

namespace App\Actions\Catalog;

use App\Domain\Catalog\Exceptions\InsufficientStock;
use App\Domain\Catalog\StockLedger;
use App\Enums\StockMovementReason;
use App\Models\Admin;
use App\Models\ProductVariant;
use App\Models\StockMovement;
use Illuminate\Support\Facades\Gate;
use InvalidArgumentException;

/**
 * The panel's "Adjust stock": a signed delta with a reason and a note, booked through StockLedger
 * (stock is never a raw form field). Order reasons are reserved for the order Actions.
 */
final class AdjustStock
{
    /** @var list<StockMovementReason> */
    public const array PANEL_REASONS = [StockMovementReason::Import, StockMovementReason::AdminAdjust];

    public const int MAX_DELTA = 100_000;

    public function __construct(private StockLedger $ledger) {}

    /**
     * @throws InsufficientStock when the delta would take stock below zero
     */
    public function __invoke(Admin $actor, ProductVariant $variant, int $delta, StockMovementReason $reason, ?string $note = null): StockMovement
    {
        Gate::forUser($actor)->authorize('updateStock', $variant);

        if (! in_array($reason, self::PANEL_REASONS, true)) {
            throw new InvalidArgumentException('Order stock reasons are booked by the order Actions only.');
        }

        if ($delta === 0 || abs($delta) > self::MAX_DELTA) {
            throw new InvalidArgumentException('Stock adjustment must be a non-zero change of at most '.self::MAX_DELTA.'.');
        }

        $note = $note !== null ? trim($note) : null;

        if ($reason === StockMovementReason::AdminAdjust && ($note === null || $note === '')) {
            throw new InvalidArgumentException('A correction needs a note.');
        }

        $movement = $this->ledger->adjust($variant, $delta, $reason, admin: $actor, note: $note === '' ? null : $note);

        if ($movement === null) {
            throw new InvalidArgumentException('Nothing to adjust.');
        }

        return $movement;
    }
}
