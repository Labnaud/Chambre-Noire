import type { BeanProfile, ShotLog } from '../types';

// A typical double dose; used to estimate consumption when a shot did not
// record its own dose, and to convert grams-left into shots-left.
export const DEFAULT_DOSE_G = 18;

export interface BeanInventory {
    bagSizeGrams: number;
    gramsUsed: number;
    gramsLeft: number;
    shotsLeft: number;
    costPerShot: number | null;
    isLow: boolean; // running low: some left, under 100g
    isEmpty: boolean; // depleted
}

// Returns null when the bean has no bag size recorded (inventory is opt-in).
export function getBeanInventory(bean: BeanProfile, shots: ShotLog[]): BeanInventory | null {
    if (!bean.bagSizeGrams || bean.bagSizeGrams <= 0) return null;

    const key = bean.name.toLowerCase();
    const gramsUsed = shots
        .filter(s => s.beanName.toLowerCase() === key)
        .reduce((sum, s) => sum + (s.doseIn && s.doseIn > 0 ? s.doseIn : DEFAULT_DOSE_G), 0)
        // Brews that were drunk but never logged still came out of the bag.
        + Math.max(0, bean.unloggedGrams ?? 0);

    const gramsLeft = Math.max(0, bean.bagSizeGrams - gramsUsed);
    const shotsLeft = Math.floor(gramsLeft / DEFAULT_DOSE_G);
    const costPerShot = bean.pricePaid && bean.pricePaid > 0
        ? (bean.pricePaid / bean.bagSizeGrams) * DEFAULT_DOSE_G
        : null;

    return {
        bagSizeGrams: bean.bagSizeGrams,
        gramsUsed: Math.round(gramsUsed * 10) / 10,
        gramsLeft: Math.round(gramsLeft * 10) / 10,
        shotsLeft,
        costPerShot: costPerShot != null ? Math.round(costPerShot * 100) / 100 : null,
        isLow: gramsLeft > 0 && gramsLeft < 100,
        isEmpty: gramsLeft <= 0,
    };
}

/**
 * Grams still in the bag, as the figure to offer when the bag is finished.
 * Null when there is no bag size, because then there is nothing to subtract
 * from and the amount has to be asked for instead of guessed.
 */
export function gramsLeftInBag(bean: BeanProfile, shots: ShotLog[]): number | null {
    return getBeanInventory(bean, shots)?.gramsLeft ?? null;
}

/**
 * Closes out a bag that was finished outside the app: whatever was left is
 * added to the coffee drunk without logging, so it counts in the bag maths and
 * the statistics, and the bean leaves rotation. Adds to any earlier unlogged
 * amount rather than replacing it.
 */
export function finishBag(bean: BeanProfile, gramsLeft: number): BeanProfile {
    const added = Number.isFinite(gramsLeft) ? Math.max(0, gramsLeft) : 0;
    const total = Math.round((Math.max(0, bean.unloggedGrams ?? 0) + added) * 10) / 10;
    return {
        ...bean,
        unloggedGrams: total > 0 ? total : bean.unloggedGrams,
        isActive: false,
    };
}
