<?php

use Spatie\LaravelSettings\Migrations\SettingsBlueprint;
use Spatie\LaravelSettings\Migrations\SettingsMigration;

/**
 * Defaults for every owner-controlled setting (DOMAIN.md §8–§9).
 */
return new class extends SettingsMigration
{
    public function up(): void
    {
        $this->migrator->inGroup('commerce', function (SettingsBlueprint $group): void {
            $group->add('stock_deduction', 'on_place');
            $group->add('max_qty_per_line', 10);
            $group->add('low_stock_threshold', 3);
        });

        $this->migrator->inGroup('delivery', function (SettingsBlueprint $group): void {
            $group->add('fee_mode', 'per_governorate');
            $group->add('flat_fee', null);
            $group->add('checkout_note', [
                'ar' => 'نتواصل معك هاتفياً لتأكيد الطلب وموعد التوصيل، عادةً خلال يوم إلى ثلاثة أيام.',
                'en' => 'We will call you to confirm the order and the delivery time, usually within one to three days.',
            ]);
        });

        $this->migrator->inGroup('orders', function (SettingsBlueprint $group): void {
            $owner = config('amoris.owner.email');

            $group->add('number_prefix', 'AM');
            $group->add('include_year', true);
            $group->add('padding', 6);
            $group->add('customer_cancel_until', 'new');
            $group->add('notification_emails', is_string($owner) && $owner !== '' ? [$owner] : []);
            $group->add('send_customer_email', true);
        });

        $this->migrator->inGroup('accounts', function (SettingsBlueprint $group): void {
            $group->add('require_verified_email', false);
        });

        $this->migrator->inGroup('catalog', function (SettingsBlueprint $group): void {
            $group->add('show_out_of_stock', true);
            $group->add('out_of_stock_last', true);
            $group->add('similar_products_count', 8);
        });

        $this->migrator->inGroup('display', function (SettingsBlueprint $group): void {
            $group->add('default_locale', 'ar');
            $group->add('arabic_digits', 'latin');
            $group->add('currency_label', ['ar' => 'د.ع', 'en' => 'IQD']);
        });

        $this->migrator->inGroup('experience', function (SettingsBlueprint $group): void {
            $group->add('enable_3d_hero', true);
            $group->add('enable_intro_animation', true);
            $group->add('motion_level', 'full');
        });

        $this->migrator->inGroup('content', function (SettingsBlueprint $group): void {
            $group->add('announcement', [
                'active' => false,
                'text' => ['ar' => '', 'en' => ''],
                'link' => null,
                'color' => 'navy',
            ]);
        });

        $this->migrator->inGroup('store', function (SettingsBlueprint $group): void {
            $group->add('name', ['ar' => 'أموريس للعطور', 'en' => 'AMORIS Fragrance']);
            $group->add('phones', ['07726230304', '07823111800']);
            $group->add('address', ['ar' => 'بابل – مول BDC – الطابق الأول', 'en' => 'Babil – BDC Mall – first floor']);
            $group->add('map_url', null);
            $group->add('socials', ['instagram' => 'https://www.instagram.com/amoris.iraq']);
            $group->add('opening_hours', ['ar' => '', 'en' => '']);
        });

        $this->migrator->inGroup('policies', function (SettingsBlueprint $group): void {
            foreach (['exchange', 'returns', 'cancellation', 'privacy', 'terms'] as $policy) {
                $group->add($policy, ['ar' => '', 'en' => '']);
            }
        });

        $this->migrator->inGroup('seo', function (SettingsBlueprint $group): void {
            $group->add('default_title', ['ar' => 'أموريس للعطور', 'en' => 'AMORIS Fragrance']);
            $group->add('default_description', [
                'ar' => 'عطور رجالية ونسائية وللجنسين من أموريس ودور عطور مختارة، مع الدفع عند الاستلام في العراق.',
                'en' => "Men's, women's and unisex perfumes from AMORIS and selected houses, cash on delivery across Iraq.",
            ]);
            $group->add('og_image_path', null);
        });
    }
};
