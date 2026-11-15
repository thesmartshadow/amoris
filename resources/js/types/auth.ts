export type User = {
    id: number;
    name: string;
    email: string;
    avatar?: string;
    email_verified_at: string | null;
    [key: string]: unknown;
};

/** HandleInertiaRequests shares only these fields (never the whole model). */
export type Auth = {
    user: User | null;
};
