import { describe, it, expect } from 'vitest';
import { getBeanInventory, DEFAULT_DOSE_G, gramsLeftInBag, finishBag } from './inventory';
import type { BeanProfile, ShotLog } from '../types';

const bean = (over: Partial<BeanProfile> = {}): BeanProfile => ({
    id: 'b1',
    name: 'Ethiopia',
    isActive: true,
    createdAt: new Date(),
    ...over,
});

const shot = (over: Partial<ShotLog> = {}): ShotLog => ({
    id: Math.random().toString(),
    beanName: 'Ethiopia',
    method: 'Espresso',
    basket: 'Double',
    grindSize: 12,
    strength: 2,
    rating: 'Balanced',
    timestamp: new Date(),
    ...over,
});

describe('getBeanInventory', () => {
    it('returns null when no bag size is recorded (inventory is opt-in)', () => {
        expect(getBeanInventory(bean(), [shot()])).toBeNull();
    });

    it('subtracts each shot dose, defaulting to a standard dose when missing', () => {
        // One 20g shot + one dose-less shot (counts as DEFAULT_DOSE_G).
        const inv = getBeanInventory(bean({ bagSizeGrams: 250 }), [
            shot({ doseIn: 20 }),
            shot({ doseIn: undefined }),
        ]);
        expect(inv?.gramsUsed).toBe(20 + DEFAULT_DOSE_G);
        expect(inv?.gramsLeft).toBe(250 - 20 - DEFAULT_DOSE_G);
    });

    it('only counts shots of the same bean (case-insensitive)', () => {
        const inv = getBeanInventory(bean({ name: 'Ethiopia', bagSizeGrams: 100 }), [
            shot({ beanName: 'ethiopia', doseIn: 18 }),
            shot({ beanName: 'Colombia', doseIn: 18 }),
        ]);
        expect(inv?.gramsUsed).toBe(18);
    });

    it('floors grams-left at zero and flags an empty bag', () => {
        const inv = getBeanInventory(bean({ bagSizeGrams: 30 }), [shot({ doseIn: 18 }), shot({ doseIn: 18 })]);
        expect(inv?.gramsLeft).toBe(0);
        expect(inv?.isEmpty).toBe(true);
        expect(inv?.shotsLeft).toBe(0);
    });

    it('flags a low bag under 100g while some remains', () => {
        const inv = getBeanInventory(bean({ bagSizeGrams: 120 }), [shot({ doseIn: 40 })]);
        expect(inv?.gramsLeft).toBe(80);
        expect(inv?.isLow).toBe(true);
        expect(inv?.isEmpty).toBe(false);
    });

    it('derives cost per shot from price and bag size, null without a price', () => {
        // $20 for 250g => $0.08/g => 18g shot => $1.44
        const priced = getBeanInventory(bean({ bagSizeGrams: 250, pricePaid: 20 }), []);
        expect(priced?.costPerShot).toBe(1.44);
        const unpriced = getBeanInventory(bean({ bagSizeGrams: 250 }), []);
        expect(unpriced?.costPerShot).toBeNull();
    });
});

describe('coffee drunk without a brew record', () => {
    it('comes out of the bag like any other grams', () => {
        const inv = getBeanInventory(
            bean({ bagSizeGrams: 300, unloggedGrams: 210 }),
            [shot({ doseIn: 18 }), shot({ doseIn: 18 })],
        );
        expect(inv?.gramsUsed).toBe(246);
        expect(inv?.gramsLeft).toBe(54);
    });

    it('can finish a bag on its own', () => {
        const inv = getBeanInventory(bean({ bagSizeGrams: 300, unloggedGrams: 300 }), []);
        expect(inv?.gramsLeft).toBe(0);
        expect(inv?.isEmpty).toBe(true);
    });

    it('never credits grams back to the bag', () => {
        const withNegative = getBeanInventory(bean({ bagSizeGrams: 300, unloggedGrams: -50 }), []);
        const withNone = getBeanInventory(bean({ bagSizeGrams: 300 }), []);
        expect(withNegative?.gramsLeft).toBe(withNone?.gramsLeft);
    });
});

describe('finishing a bag', () => {
    it('offers what is left in the bag', () => {
        const b = bean({ bagSizeGrams: 250, unloggedGrams: 10 });
        expect(gramsLeftInBag(b, [shot({ doseIn: 18 }), shot({ doseIn: 17.5 })])).toBe(204.5);
    });

    it('has nothing to offer without a bag size', () => {
        expect(gramsLeftInBag(bean(), [shot()])).toBeNull();
    });

    it('counts the rest as drunk, adding to what was already unlogged, and retires the bean', () => {
        const done = finishBag(bean({ bagSizeGrams: 250, unloggedGrams: 10 }), 204.5);
        expect(done.unloggedGrams).toBe(214.5);
        expect(done.isActive).toBe(false);
    });

    it('leaves the bag reading empty afterwards', () => {
        const shots = [shot({ doseIn: 18 })];
        const b = bean({ bagSizeGrams: 250 });
        const inv = getBeanInventory(finishBag(b, gramsLeftInBag(b, shots)!), shots);
        expect(inv?.gramsLeft).toBe(0);
        expect(inv?.isEmpty).toBe(true);
    });

    it('still retires the bean when nothing was left, without inventing grams', () => {
        const done = finishBag(bean(), 0);
        expect(done.unloggedGrams).toBeUndefined();
        expect(done.isActive).toBe(false);
    });

    it('ignores a negative or non-numeric amount', () => {
        expect(finishBag(bean({ unloggedGrams: 30 }), -5).unloggedGrams).toBe(30);
        expect(finishBag(bean({ unloggedGrams: 30 }), Number.NaN).unloggedGrams).toBe(30);
    });
});
