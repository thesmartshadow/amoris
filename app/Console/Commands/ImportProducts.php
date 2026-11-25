<?php

namespace App\Console\Commands;

use App\Domain\Catalog\Import\CatalogImporter;
use App\Domain\Catalog\Import\CatalogImportPlanner;
use App\Domain\Catalog\Import\CatalogSheet;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;
use RuntimeException;

/**
 * P10a (owner decision at P04): the product data sheet goes in through this command, not an admin
 * screen. Always run --dry-run first: it checks every row and prints, in Arabic by default, what is
 * wrong (row by row) and what would change, and writes nothing. Without --dry-run the same checks
 * run again and nothing is written unless the whole file is clean; then perfumes and sizes are
 * created or updated (perfume = "Perfume ID", size = SKU: re-running changes nothing), new sizes
 * get their opening stock through the stock ledger, photos come from --images, and the search
 * index is rebuilt. docs/RUNBOOK.md §Catalog import, docs/client/amoris-catalog-template.xlsx.
 */
#[Signature('amoris:import-products
    {file : The filled template (.xlsx) or a CSV with the same columns}
    {--images= : Folder with the photos named in the sheet}
    {--dry-run : Check and report only; write nothing}
    {--update-stock : Also set the stock of sizes that already exist to the sheet\'s quantity}
    {--replace-images : Replace the photos of perfumes that already have some}
    {--report= : Also write the row-by-row report to this CSV file}
    {--lang=ar : Report language (ar or en)}')]
#[Description('Import the product sheet (dry run first): perfumes, sizes, prices, opening stock, photos')]
class ImportProducts extends Command
{
    public function handle(CatalogSheet $sheet, CatalogImportPlanner $planner, CatalogImporter $importer): int
    {
        app()->setLocale($this->option('lang') === 'en' ? 'en' : 'ar');

        $file = (string) $this->argument('file');
        $imagesDir = $this->option('images');
        $imagesDir = is_string($imagesDir) && $imagesDir !== '' ? rtrim($imagesDir, '/') : null;

        if (! is_file($file)) {
            $this->error(__('import.file.missing', ['path' => $file]));

            return self::FAILURE;
        }

        if ($imagesDir !== null && ! is_dir($imagesDir)) {
            $this->error(__('import.file.images_dir', ['path' => $imagesDir]));

            return self::FAILURE;
        }

        try {
            $read = $sheet->read($file);
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        if ($read['missing'] !== []) {
            $this->error(__('import.file.headers', ['columns' => implode('، ', $read['missing'])]));

            return self::FAILURE;
        }

        if ($read['rows'] === []) {
            $this->error(__('import.file.empty'));

            return self::FAILURE;
        }

        $updateStock = (bool) $this->option('update-stock');
        $plan = $planner->plan($read['rows'], $imagesDir, $updateStock, (bool) $this->option('replace-images'));
        $errors = array_values(array_filter($plan['messages'], fn (array $m): bool => $m['level'] === 'error'));
        $warnings = array_filter($plan['messages'], fn (array $m): bool => $m['level'] === 'warning');

        $this->table(
            [__('import.row', ['row' => '']), '', ''],
            array_map(fn (array $m): array => [$m['row'], __('import.status.'.$m['level']), $m['text']], $plan['messages']),
        );
        $this->summary($plan, count($errors), count($warnings));
        $this->writeReport($plan['messages']);

        if ($this->option('dry-run')) {
            $this->info(__('import.dry_run_done'));

            return $errors === [] ? self::SUCCESS : self::FAILURE;
        }

        if ($errors !== []) {
            $this->error(__('import.refused', ['count' => count($errors)]));

            return self::FAILURE;
        }

        $count = $importer->apply($plan['products'], $updateStock, 'import '.basename($file));
        $this->info(__('import.done', ['count' => $count]));

        return self::SUCCESS;
    }

    /**
     * @param  array{products: list<array{product: mixed, images: list<string>, sizes: list<array{variant: mixed, price: int, compare_at_price: int|null}>}>, new_brands: list<string>}  $plan
     */
    private function summary(array $plan, int $errors, int $warnings): void
    {
        $products = collect($plan['products']);
        $sizes = $products->flatMap(fn (array $p): array => $p['sizes']);

        $this->table([__('import.summary.title'), ''], [
            [__('import.summary.products_new'), $products->whereNull('product')->count()],
            [__('import.summary.products_updated'), $products->whereNotNull('product')->count()],
            [__('import.summary.sizes_new'), $sizes->whereNull('variant')->count()],
            [__('import.summary.sizes_updated'), $sizes->filter(fn (array $s): bool => $s['variant'] !== null && ($s['variant']->price !== $s['price'] || $s['variant']->compare_at_price !== $s['compare_at_price']))->count()],
            [__('import.summary.brands_new'), count($plan['new_brands'])],
            [__('import.summary.images'), $products->sum(fn (array $p): int => count($p['images']))],
            [__('import.summary.errors'), $errors],
            [__('import.summary.warnings'), $warnings],
        ]);
    }

    /**
     * @param  list<array{row: int, level: string, text: string}>  $messages
     */
    private function writeReport(array $messages): void
    {
        $path = $this->option('report');

        if (! is_string($path) || $path === '') {
            return;
        }

        $out = fopen($path, 'wb');

        if ($out === false) {
            $this->warn("Cannot write {$path}");

            return;
        }

        fwrite($out, "\u{FEFF}"); // Excel opens UTF-8 Arabic correctly with a BOM
        fputcsv($out, [__('import.row', ['row' => '']), '', ''], escape: '');

        foreach ($messages as $message) {
            fputcsv($out, [$message['row'], __('import.status.'.$message['level']), $message['text']], escape: '');
        }

        fclose($out);
    }
}
