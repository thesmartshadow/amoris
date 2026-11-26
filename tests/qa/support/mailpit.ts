import { expect } from '@playwright/test';

// Mailpit (local SMTP catcher, compose service `mailpit`): the QA specs read the e-mails the store
// sent through its REST API. The playwright container uses the host network.
const MAILPIT = process.env.MAILPIT_URL ?? 'http://localhost:8025';

export type MailSummary = {
    ID: string;
    Subject: string;
    To: { Address: string }[];
    Created: string;
};

export type Mail = MailSummary & {
    From: { Name: string; Address: string };
    HTML: string;
    Text: string;
};

export async function search(query: string): Promise<MailSummary[]> {
    const res = await fetch(
        `${MAILPIT}/api/v1/search?limit=50&query=${encodeURIComponent(query)}`,
    );
    const body = (await res.json()) as { messages: MailSummary[] };
    return body.messages ?? [];
}

export async function message(id: string): Promise<Mail> {
    const res = await fetch(`${MAILPIT}/api/v1/message/${id}`);
    return (await res.json()) as Mail;
}

/** The newest e-mail to `to` (whose subject matches), waiting for the queue to send it. */
export async function waitForMail(
    to: string,
    subject?: RegExp,
    { after, timeout = 45_000 }: { after?: Date; timeout?: number } = {},
): Promise<Mail> {
    let found: MailSummary | undefined;
    await expect
        .poll(
            async () => {
                const list = await search(`to:"${to}"`);
                found = list.find(
                    (m) =>
                        (!subject || subject.test(m.Subject)) &&
                        (!after || new Date(m.Created) >= after),
                );
                return Boolean(found);
            },
            { timeout, intervals: [1_000, 2_000] },
        )
        .toBe(true);
    return {
        ...found!,
        ...(await message(found!.ID)),
        Created: found!.Created,
    };
}

/** The first link in the e-mail whose href matches. */
export function link(mail: Mail, href: RegExp): string {
    const hrefs = [...mail.HTML.matchAll(/href="([^"]+)"/g)].map((m) =>
        m[1].replace(/&amp;/g, '&'),
    );
    const hit = hrefs.find((h) => href.test(h));
    if (!hit) {
        throw new Error(`no link ${href} in "${mail.Subject}"`);
    }
    return hit;
}
