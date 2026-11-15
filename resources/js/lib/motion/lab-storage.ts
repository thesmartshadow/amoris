// Design lab only: the dev panel's experience toggles, kept per browser. The storefront
// never imports this (its experience comes from the owner's settings).
import type { ExperienceSettings, ExperienceStorage } from './experience';

const STORAGE_KEY = 'amoris.lab.experience';

export const labExperienceStorage: ExperienceStorage = {
    read: () => {
        try {
            const raw = window.localStorage.getItem(STORAGE_KEY);

            return raw ? (JSON.parse(raw) as Partial<ExperienceSettings>) : {};
        } catch {
            return {};
        }
    },
    write: (settings) => {
        try {
            window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch {
            // storage blocked: the setting still applies to this page
        }
    },
};
