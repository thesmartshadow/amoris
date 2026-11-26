// P10a-QA D-5: a choice made in a <select> before the page hydrated (a slow phone: the store's JS
// starts after the first paint) was lost — React's hydration resets a controlled select to its
// state's value, the placeholder, before any effect runs (text inputs keep theirs: P08,
// components/store/ui/field useKeepTypedValue). app.tsx records every named select's choice
// right before hydrating; a form takes its own back once with useKeepChosenValue.
const chosen = new Map<string, string>();

export function rememberChosenBeforeHydration(root: ParentNode): void {
    root.querySelectorAll<HTMLSelectElement>('select[name]').forEach(
        (select) => {
            if (select.value !== '') {
                chosen.set(select.name, select.value);
            }
        },
    );
}

/** The value chosen before hydration in the select named `name` (read once). */
export function takeChosenBeforeHydration(name: string): string | undefined {
    const value = chosen.get(name);
    chosen.delete(name);

    return value;
}
