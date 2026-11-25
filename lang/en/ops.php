<?php

// P10a: operations alerts (amoris:monitor) — sent to OPS_ALERT_EMAILS.
return [
    'subject' => 'AMORIS server: :what',
    'failed_jobs' => [
        'what' => ':count new failed background job(s)',
        'line' => 'Failed since the last check: :jobs. Customers or staff may have missed an e-mail.',
        'action' => 'On the server: docker compose ... exec app php artisan queue:failed, then queue:retry all once the cause is fixed (docs/RUNBOOK.md §Failed jobs).',
    ],
    'disk' => [
        'what' => 'disk almost full (:free GB / :percent% free)',
        'line' => 'Backups, uploads and the database stop working when the disk is full.',
        'action' => 'Free space: docker system prune (old images), old logs; check the backup temp folder (docs/RUNBOOK.md §Disk).',
    ],
    'backlog' => [
        'what' => ':count jobs waiting in the queue',
        'line' => 'The queue worker is stopped or too slow: order e-mails are delayed.',
        'action' => 'Check the queue container: docker compose ... ps queue / logs queue (docs/RUNBOOK.md §Queue).',
    ],
    'footer' => 'Sent by amoris:monitor (every 5 minutes, at most once per problem per period).',
];
