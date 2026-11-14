<?php

namespace Database\Seeders;

use App\Models\Governorate;
use Illuminate\Database\Seeder;

/**
 * Iraq's 19 governorates (Halabja recognised in 2025). Fees start null ("confirmed by phone");
 * the owner sets them in the panel. Re-running keeps fees and activity the owner changed.
 */
class GovernorateSeeder extends Seeder
{
    /** @var list<array{0: string, 1: string, 2: string}> slug, Arabic, English */
    public const array GOVERNORATES = [
        ['baghdad', 'بغداد', 'Baghdad'],
        ['babil', 'بابل', 'Babil'],
        ['basra', 'البصرة', 'Basra'],
        ['nineveh', 'نينوى', 'Nineveh'],
        ['erbil', 'أربيل', 'Erbil'],
        ['sulaymaniyah', 'السليمانية', 'Sulaymaniyah'],
        ['duhok', 'دهوك', 'Duhok'],
        ['halabja', 'حلبجة', 'Halabja'],
        ['kirkuk', 'كركوك', 'Kirkuk'],
        ['anbar', 'الأنبار', 'Anbar'],
        ['diyala', 'ديالى', 'Diyala'],
        ['saladin', 'صلاح الدين', 'Saladin'],
        ['wasit', 'واسط', 'Wasit'],
        ['karbala', 'كربلاء', 'Karbala'],
        ['najaf', 'النجف', 'Najaf'],
        ['qadisiyah', 'القادسية', 'Al-Qadisiyah'],
        ['muthanna', 'المثنى', 'Muthanna'],
        ['dhi-qar', 'ذي قار', 'Dhi Qar'],
        ['maysan', 'ميسان', 'Maysan'],
    ];

    public function run(): void
    {
        foreach (self::GOVERNORATES as $sort => [$slug, $arabic, $english]) {
            Governorate::query()->firstOrCreate(['slug' => $slug], [
                'name' => ['ar' => $arabic, 'en' => $english],
                'delivery_fee' => null,
                'is_active' => true,
                'sort' => $sort,
            ]);
        }
    }
}
