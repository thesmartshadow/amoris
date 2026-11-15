<?php

namespace App\Domain\Orders;

use App\Enums\CancelPolicy;
use App\Enums\DeliveryFeeMode;
use App\Enums\StockDeductionMode;
use App\Settings\CommerceSettings;
use App\Settings\DeliverySettings;
use App\Settings\OrderSettings;
use Illuminate\Contracts\Database\Eloquent\Castable;
use Illuminate\Contracts\Database\Eloquent\CastsAttributes;
use Illuminate\Database\Eloquent\Model;
use InvalidArgumentException;
use JsonException;

/**
 * The behaviour-affecting settings in force when an order was placed (`orders.rules_snapshot`).
 * Changing a setting later never changes how an existing order behaves.
 */
final readonly class RulesSnapshot implements Castable
{
    public const int VERSION = 1;

    public function __construct(
        public StockDeductionMode $stockDeduction,
        public DeliveryFeeMode $deliveryFeeMode,
        public ?int $flatFee,
        public CancelPolicy $customerCancelUntil,
    ) {}

    public static function current(): self
    {
        $delivery = app(DeliverySettings::class);

        return new self(
            stockDeduction: app(CommerceSettings::class)->stock_deduction,
            deliveryFeeMode: $delivery->fee_mode,
            flatFee: $delivery->flat_fee,
            customerCancelUntil: app(OrderSettings::class)->customer_cancel_until,
        );
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public static function fromArray(array $data): self
    {
        if (($data['v'] ?? null) !== self::VERSION) {
            throw new InvalidArgumentException('Unsupported rules snapshot version.');
        }

        $flatFee = $data['flat_fee'] ?? null;

        if ($flatFee !== null && ! is_int($flatFee)) {
            throw new InvalidArgumentException('Rules snapshot has an invalid flat fee.');
        }

        return new self(
            stockDeduction: StockDeductionMode::from(self::string($data, 'stock_deduction')),
            deliveryFeeMode: DeliveryFeeMode::from(self::string($data, 'delivery_fee_mode')),
            flatFee: $flatFee,
            customerCancelUntil: CancelPolicy::from(self::string($data, 'customer_cancel_until')),
        );
    }

    /**
     * @return array{v: int, stock_deduction: string, delivery_fee_mode: string, flat_fee: int|null, customer_cancel_until: string}
     */
    public function toArray(): array
    {
        return [
            'v' => self::VERSION,
            'stock_deduction' => $this->stockDeduction->value,
            'delivery_fee_mode' => $this->deliveryFeeMode->value,
            'flat_fee' => $this->flatFee,
            'customer_cancel_until' => $this->customerCancelUntil->value,
        ];
    }

    /**
     * @param  array<mixed>  $arguments
     * @return CastsAttributes<RulesSnapshot, RulesSnapshot>
     */
    public static function castUsing(array $arguments): CastsAttributes
    {
        return new class implements CastsAttributes
        {
            public function get(Model $model, string $key, mixed $value, array $attributes): RulesSnapshot
            {
                if (! is_string($value)) {
                    throw new InvalidArgumentException('Order has no rules snapshot.');
                }

                try {
                    $data = json_decode($value, true, flags: JSON_THROW_ON_ERROR);
                } catch (JsonException $exception) {
                    throw new InvalidArgumentException('Corrupt rules snapshot.', previous: $exception);
                }

                return RulesSnapshot::fromArray(is_array($data) ? $data : []);
            }

            /**
             * @return array<string, string>
             */
            public function set(Model $model, string $key, mixed $value, array $attributes): array
            {
                if (! $value instanceof RulesSnapshot) {
                    throw new InvalidArgumentException('rules_snapshot must be a RulesSnapshot.');
                }

                return [$key => json_encode($value->toArray(), JSON_THROW_ON_ERROR)];
            }
        };
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private static function string(array $data, string $key): string
    {
        $value = $data[$key] ?? null;

        if (! is_string($value)) {
            throw new InvalidArgumentException("Rules snapshot is missing [{$key}].");
        }

        return $value;
    }
}
