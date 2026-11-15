/// <reference types="vite/client" />

interface ImportMetaEnv {
    readonly VITE_APP_NAME?: string;
    /** '1' = include the design lab pages in a production build (LAN lab sessions) */
    readonly VITE_DESIGN_LAB?: string;
}
