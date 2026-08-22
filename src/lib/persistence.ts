/**
 * Everything this app knows lives in localStorage, which browsers treat as
 * disposable: Safari clears script-writable storage after seven days without a
 * visit, and Chrome evicts under storage pressure. `persist()` asks the browser
 * to exempt this origin from that.
 *
 * It is a request, not a guarantee. Firefox prompts, Chrome decides silently on
 * engagement signals, and Safari grants it to sites added to the home screen.
 * Installing the app remains the surest protection; this covers the rest.
 */
export async function requestPersistentStorage(): Promise<'persisted' | 'denied' | 'unsupported'> {
    if (typeof navigator === 'undefined' || !navigator.storage?.persist) return 'unsupported';
    try {
        // Already granted on a previous visit: asking again would be noise.
        if (await navigator.storage.persisted?.()) return 'persisted';
        return (await navigator.storage.persist()) ? 'persisted' : 'denied';
    } catch {
        return 'unsupported';
    }
}

/**
 * How much of the browser's budget the data occupies. Only for telling someone
 * where they stand; nothing depends on it.
 */
export async function storageEstimate(): Promise<{ usedBytes: number; quotaBytes: number } | null> {
    if (typeof navigator === 'undefined' || !navigator.storage?.estimate) return null;
    try {
        const { usage, quota } = await navigator.storage.estimate();
        if (usage === undefined || quota === undefined) return null;
        return { usedBytes: usage, quotaBytes: quota };
    } catch {
        return null;
    }
}
