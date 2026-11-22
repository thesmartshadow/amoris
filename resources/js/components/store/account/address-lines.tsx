// An address as the courier reads it: recipient, phone (LTR), governorate · area, the line, notes.
export type Address = {
    id: number;
    label: string | null;
    recipientName: string;
    phone: string;
    governorateId: number;
    governorate: string;
    area: string;
    addressLine: string;
    notes: string | null;
    isDefault: boolean;
    /** saved while the email was never proven, kept through the first reset (P08 step 0) */
    needsReview: boolean;
};

export function AddressLines({
    address,
}: {
    address: Pick<
        Address,
        | 'recipientName'
        | 'phone'
        | 'governorate'
        | 'area'
        | 'addressLine'
        | 'notes'
    >;
}) {
    return (
        <address className="grid gap-1 text-base leading-[1.8] not-italic">
            <span className="font-medium">
                <bdi>{address.recipientName}</bdi>
            </span>
            <bdi dir="ltr" className="justify-self-start price">
                {address.phone}
            </bdi>
            <span>
                {address.governorate} · <bdi>{address.area}</bdi>
            </span>
            {/* bdi: the text keeps its own direction, the line keeps the page's alignment */}
            <span>
                <bdi>{address.addressLine}</bdi>
            </span>
            {address.notes && (
                <span className="text-ink-600">
                    <bdi>{address.notes}</bdi>
                </span>
            )}
        </address>
    );
}
