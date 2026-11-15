<?php

namespace App\Filament\Resources\Products\Pages;

use App\Actions\Catalog\DeleteProduct;
use App\Filament\Resources\Products\ProductResource;
use App\Filament\Support\Panel;
use App\Models\Product;
use Filament\Actions\DeleteAction;
use Filament\Resources\Pages\EditRecord;

class EditProduct extends EditRecord
{
    protected static string $resource = ProductResource::class;

    protected function getHeaderActions(): array
    {
        return [
            DeleteAction::make()
                ->using(function (Product $record): bool {
                    app(DeleteProduct::class)(Panel::admin(), $record);

                    return true;
                }),
        ];
    }
}
