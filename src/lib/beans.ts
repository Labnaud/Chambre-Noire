import type { ShotLog, BeanProfile, BrewMethod, Repurchase } from '../types';

export function getDaysSinceRoast(roastDate: string | undefined): number | null {
    if (!roastDate) return null;
    const roast = new Date(roastDate);
    const now = new Date();
    return Math.floor((now.getTime() - roast.getTime()) / (1000 * 60 * 60 * 24));
}

export function getFreshnessStatus(days: number | null): { label: string; color: string } {
    // CSS custom properties so freshness badges re-skin across all six themes
    if (days === null) return { label: 'Unknown', color: 'var(--color-muted)' };
    if (days < 7) return { label: 'Resting', color: 'var(--color-very-sour)' };
    if (days <= 21) return { label: 'Peak', color: 'var(--color-balanced)' };
    if (days <= 35) return { label: 'Fading', color: 'var(--color-sour)' };
    return { label: 'Stale', color: 'var(--color-very-bitter)' };
}

// Lowercased names of beans switched off in the library. A bean that is not
// in the library at all is not hidden: typing a name straight into the form is
// a normal flow and those shots must still show.
export function inactiveBeanNames(beans: BeanProfile[]): Set<string> {
    return new Set(beans.filter(b => !b.isActive).map(b => b.name.trim().toLowerCase()));
}

export function activeShots(shots: ShotLog[], beans: BeanProfile[]): ShotLog[] {
    const hidden = inactiveBeanNames(beans);
    return hidden.size === 0 ? shots : shots.filter(s => !hidden.has(s.beanName.trim().toLowerCase()));
}

export function isDialedIn(beanName: string, shots: ShotLog[], method: BrewMethod): boolean {
    const key = beanName.trim().toLowerCase();
    if (!key) return false;
    return shots.some(s =>
        s.beanName.trim().toLowerCase() === key
        && s.method === method
        && s.rating === 'Balanced');
}

export function getUniqueBeans(shots: ShotLog[]): string[] {
    return Array.from(new Set(shots.map(s => s.beanName))).sort();
}

export interface FreshnessAlert {
    variant: 'resting' | 'peak' | 'fading' | 'stale';
    label: string;
    color: string;
    text: string;
}

export function getFreshnessAlert(beanName: string, beans: BeanProfile[]): FreshnessAlert | null {
    if (!beanName.trim()) return null;
    const profile = beans.find(b => b.name.toLowerCase() === beanName.toLowerCase());
    if (!profile?.roastDate) return null;

    const days = getDaysSinceRoast(profile.roastDate);
    if (days === null) return null;

    const freshness = getFreshnessStatus(days);

    // Every state is reported, not just the bad ones. This used to return null
    // at 21 days or fresher, because a full-width paragraph saying nothing is
    // wrong is noise; as a badge on the title row, "Peak" is the most useful
    // thing it can say.
    const age = days === 0
        ? 'was roasted today'
        : `was roasted ${days} ${days === 1 ? 'day' : 'days'} ago`;

    const advice = days < 7
        ? '. Still degassing, so expect it to keep changing for a few more days.'
        : days <= 21
            ? '. In its best window.'
            : days <= 35
                ? '. Still good, but best to use soon.'
                : '. Consider adjusting grind finer to compensate.';

    const variant = days < 7 ? 'resting' : days <= 21 ? 'peak' : days <= 35 ? 'fading' : 'stale';

    return {
        variant,
        label: freshness.label,
        color: freshness.color,
        text: `${profile.name} ${age}${advice}`,
    };
}

/**
 * Whether a shot's bean is decaffeinated. Resolved by name because that is the
 * only link a shot keeps to its bean; an unknown bean is treated as regular,
 * which errs on the side of counting caffeine rather than missing it.
 */
export function isDecafBean(beanName: string, beans: BeanProfile[]): boolean {
    const key = beanName.trim().toLowerCase();
    if (!key) return false;
    return beans.find(b => b.name.trim().toLowerCase() === key)?.isDecaf === true;
}

/** A lookup for the whole shot list at once, so a render does not scan per shot. */
export function decafLookup(beans: BeanProfile[]): (beanName: string) => boolean {
    const decaf = new Set(
        beans.filter(b => b.isDecaf).map(b => b.name.trim().toLowerCase()),
    );
    return (beanName: string) => decaf.has(beanName.trim().toLowerCase());
}

/**
 * The "buy again?" answer as it is shown. Stored as 'Mixed' because that is
 * what existing libraries and backups already hold; renaming the stored value
 * would invalidate them on load. On screen it is Maybe, the answer that keeps
 * the question open.
 */
export function repurchaseLabel(answer: Repurchase): string {
    return answer === 'Mixed' ? 'Maybe' : answer;
}

/**
 * Whether "buy again?" still needs asking. Yes and No are settled for good;
 * Maybe, or no answer at all, is asked again at the next sweet spot.
 */
export function isRepurchaseOpen(bean: BeanProfile | undefined): boolean {
    return bean?.repurchase === undefined || bean.repurchase === 'Mixed';
}

export interface SweetSpotPrompt {
    /** First sweet spot on this method with no tasting note saved yet. */
    askNotes: boolean;
    askRepurchase: boolean;
}

/**
 * What to ask when a brew lands on Balanced. The tasting note is per method;
 * the buy-again question is per bean, so it can come up on a method whose
 * note is already written. Null when there is nothing to ask. A bean that is
 * not in the library yet gets both, since saving the answers creates it.
 */
export function sweetSpotPrompt(bean: BeanProfile | undefined, method: BrewMethod): SweetSpotPrompt | null {
    const askNotes = !bean?.methodNotes?.[method]?.trim();
    const askRepurchase = isRepurchaseOpen(bean);
    return askNotes || askRepurchase ? { askNotes, askRepurchase } : null;
}
