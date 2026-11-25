<?php

// P10a: تنبيهات تشغيل الخادم (amoris:monitor) — تُرسل إلى OPS_ALERT_EMAILS.
return [
    'subject' => 'خادم أموريس: :what',
    'failed_jobs' => [
        'what' => ':count مهمة خلفية فشلت',
        'line' => 'فشلت منذ الفحص السابق: :jobs. ربما لم يصل بريدٌ إلى زبون أو موظف.',
        'action' => 'على الخادم: docker compose ... exec app php artisan queue:failed ثم queue:retry all بعد إصلاح السبب (docs/RUNBOOK.md §Failed jobs).',
    ],
    'disk' => [
        'what' => 'القرص قارب الامتلاء (:free GB / :percent% فارغ)',
        'line' => 'تتوقف النسخ الاحتياطية ورفع الصور وقاعدة البيانات عند امتلاء القرص.',
        'action' => 'فرّغ مساحة: docker system prune (صور قديمة) والسجلات القديمة؛ وافحص مجلد النسخ المؤقت (docs/RUNBOOK.md §Disk).',
    ],
    'backlog' => [
        'what' => ':count مهمة تنتظر في الطابور',
        'line' => 'عامل الطابور متوقف أو بطيء: رسائل الطلبات تتأخر.',
        'action' => 'افحص حاوية queue: docker compose ... ps queue / logs queue (docs/RUNBOOK.md §Queue).',
    ],
    'footer' => 'أرسله amoris:monitor (كل ٥ دقائق، مرة واحدة على الأكثر لكل مشكلة في كل فترة).',
];
