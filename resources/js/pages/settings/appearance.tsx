import { Head } from '@inertiajs/react';
import AppearanceTabs from '@/components/appearance-tabs';
import Heading from '@/components/heading';
import { edit as editAppearance } from '@/routes/appearance';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import type { ReactNode } from 'react';

export default function Appearance() {
    return (
        <>
            <Head title="Appearance settings" />

            <h1 className="sr-only">Appearance settings</h1>

            <div className="space-y-6">
                <Heading
                    variant="small"
                    title="Appearance settings"
                    description="Update the appearance settings for your account"
                />
                <AppearanceTabs />
            </div>
        </>
    );
}

// the kit's layout, set by the page itself (app.tsx imports no layout: the store bundle
// never loads the kit's navigation and its route helpers)
const layoutProps = {
    breadcrumbs: [
        {
            title: 'Appearance settings',
            href: editAppearance(),
        },
    ],
};

Appearance.layout = (page: ReactNode) => (
    <AppLayout {...layoutProps}>
        <SettingsLayout>{page}</SettingsLayout>
    </AppLayout>
);
