import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
    computeCaffeine, DAILY_LIMIT, caffeineLevelAt, solveKa, resolveBedtime,
    computeForecast, dosesFromShots, allDoses, resolveTimeToday, includedShots, caffeineForShot, DECAF_RETAINED,
} from './caffeine';
import type { ShotLog, Basket } from '../types';

const NOW = new Date('2026-05-12T12:00:00Z');

beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(NOW);
});

afterEach(() => {
    vi.useRealTimers();
});

const shot = (basket: Basket, daysAgo = 0): ShotLog => ({
    id: Math.random().toString(),
    beanName: 'Ethiopia',
    method: 'Espresso',
    basket,
    grindSize: 12,
    strength: 2,
    rating: 'Balanced',
    timestamp: new Date(NOW.getTime() - daysAgo * 24 * 60 * 60 * 1000),
});

describe('computeCaffeine', () => {
    it('returns all zeros for an empty shot list', () => {
        const stats = computeCaffeine([]);
        expect(stats.todayCaffeine).toBe(0);
        expect(stats.todayShotCount).toBe(0);
        expect(stats.avgDaily).toBe(0);
        expect(stats.percentage).toBe(0);
        expect(stats.statusText).toBe('Feeling fresh');
    });

    it('sums caffeine by basket size for today only', () => {
        const stats = computeCaffeine([
            shot('Single'),
            shot('Double'),
            shot('Double', 3),
        ]);
        expect(stats.todayCaffeine).toBe(55 + 110);
        expect(stats.todayShotCount).toBe(1 + 2);
    });

    it('computes average daily caffeine over the past week', () => {
        const stats = computeCaffeine([
            shot('Double', 0),
            shot('Double', 1),
            shot('Double', 2),
            shot('Double', 8),
        ]);
        expect(stats.avgDaily).toBe(Math.round((110 * 3) / 7));
    });

    it('flags low status under 200mg', () => {
        const stats = computeCaffeine([shot('Single'), shot('Single')]);
        expect(stats.status).toBe('low');
        expect(stats.statusText).toBe('Room for more');
    });

    it('flags moderate status between 200 and 300mg', () => {
        const stats = computeCaffeine([shot('Double'), shot('Double')]);
        expect(stats.todayCaffeine).toBe(220);
        expect(stats.status).toBe('moderate');
    });

    it('flags high status above 300mg', () => {
        const stats = computeCaffeine([shot('Double'), shot('Double'), shot('Double')]);
        expect(stats.todayCaffeine).toBe(330);
        expect(stats.status).toBe('high');
    });

    it('caps percentage at 100', () => {
        const stats = computeCaffeine(Array.from({ length: 10 }, () => shot('Double')));
        expect(stats.percentage).toBe(100);
    });

    it('reports DAILY_LIMIT in the result', () => {
        expect(computeCaffeine([]).dailyLimit).toBe(DAILY_LIMIT);
    });
});

describe('pharmacokinetic model', () => {
    const HL = 5.7;
    const at = (h: number, m = 0) => { const d = new Date(2026, 4, 1, h, m, 0, 0); return d; };

    it('is zero before the dose is taken', () => {
        const doses = [{ mg: 100, at: at(8) }];
        expect(caffeineLevelAt(doses, at(7), HL)).toBe(0);
        expect(caffeineLevelAt(doses, at(8), HL)).toBe(0);
    });

    it('peaks about 35 minutes after the dose', () => {
        const doses = [{ mg: 100, at: at(8) }];
        const peak = caffeineLevelAt(doses, at(8, 35), HL);
        expect(peak).toBeGreaterThan(caffeineLevelAt(doses, at(8, 15), HL));
        expect(peak).toBeGreaterThan(caffeineLevelAt(doses, at(9, 15), HL));
    });

    it('recovers close to the full dose at peak', () => {
        // absorption is much faster than elimination, so the peak lands just
        // under the dose itself
        const peak = caffeineLevelAt([{ mg: 100, at: at(8) }], at(8, 35), HL);
        expect(peak).toBeGreaterThan(80);
        expect(peak).toBeLessThan(100);
    });

    it('halves roughly every half-life once absorption is done', () => {
        const doses = [{ mg: 200, at: at(0) }];
        const early = at(6);
        // offset in ms: the Date constructor truncates a fractional hour
        const later = new Date(early.getTime() + HL * 60 * 60 * 1000);
        expect(caffeineLevelAt(doses, later, HL) / caffeineLevelAt(doses, early, HL))
            .toBeCloseTo(0.5, 2);
    });

    it('sums independent doses', () => {
        const one = [{ mg: 100, at: at(8) }];
        const two = [{ mg: 100, at: at(8) }, { mg: 50, at: at(12) }];
        expect(caffeineLevelAt(two, at(16), HL))
            .toBeCloseTo(caffeineLevelAt(one, at(16), HL) + caffeineLevelAt([two[1]], at(16), HL), 6);
    });

    it('scales linearly with dose', () => {
        const single = caffeineLevelAt([{ mg: 50, at: at(8) }], at(14), HL);
        const double = caffeineLevelAt([{ mg: 100, at: at(8) }], at(14), HL);
        expect(double).toBeCloseTo(single * 2, 6);
    });

    it('a longer half-life leaves more in the system', () => {
        const doses = [{ mg: 100, at: at(8) }];
        expect(caffeineLevelAt(doses, at(20), 8)).toBeGreaterThan(caffeineLevelAt(doses, at(20), 4));
    });

    it('guards against a non-positive half-life', () => {
        expect(caffeineLevelAt([{ mg: 100, at: at(8) }], at(12), 0)).toBe(0);
    });

    it('solves ka above ke', () => {
        const ke = Math.log(2) / HL;
        expect(solveKa(ke)).toBeGreaterThan(ke);
    });
});

describe('resolveBedtime', () => {
    it('uses today when the bedtime is still ahead', () => {
        const now = new Date(2026, 4, 1, 20, 0);
        expect(resolveBedtime('22:30', now).getDate()).toBe(1);
    });

    it('rolls to tomorrow when the bedtime has passed', () => {
        const now = new Date(2026, 4, 1, 23, 0);
        const bed = resolveBedtime('22:30', now);
        expect(bed.getDate()).toBe(2);
        expect(bed.getHours()).toBe(22);
    });
});

describe('computeForecast', () => {
    const prefs = { halfLifeHours: 5.7, bedtime: '22:30', targetMg: 40 };

    it('reports a morning coffee as cleared by bedtime', () => {
        const now = new Date(2026, 4, 1, 9, 0);
        const f = computeForecast([{ mg: 110, at: new Date(2026, 4, 1, 7, 0) }], prefs, now);
        expect(f.meetsTarget).toBe(true);
        expect(f.bedtimeMg).toBeLessThan(40);
        expect(f.peakMg).toBeGreaterThan(90);
    });

    it('flags a late afternoon coffee as still active at bedtime', () => {
        const now = new Date(2026, 4, 1, 17, 0);
        const f = computeForecast([{ mg: 170, at: new Date(2026, 4, 1, 16, 0) }], prefs, now);
        expect(f.meetsTarget).toBe(false);
        expect(f.bedtimeMg).toBeGreaterThan(40);
        expect(f.underTargetAt).not.toBeNull();
        expect(f.underTargetAt!.getTime()).toBeGreaterThan(f.bedtimeAt.getTime());
    });

    it('finds a peak that is already in the past', () => {
        const now = new Date(2026, 4, 1, 20, 0);
        const f = computeForecast([{ mg: 200, at: new Date(2026, 4, 1, 7, 0) }], prefs, now);
        expect(f.peakAt.getTime()).toBeLessThan(now.getTime());
        expect(f.alreadyUnderTarget).toBe(false);
    });

    it('marks an already-cleared day as under target', () => {
        const now = new Date(2026, 4, 1, 21, 0);
        const f = computeForecast([{ mg: 60, at: new Date(2026, 4, 1, 6, 0) }], prefs, now);
        expect(f.alreadyUnderTarget).toBe(true);
        expect(f.meetsTarget).toBe(true);
    });

    it('is all zeroes with no doses', () => {
        const f = computeForecast([], prefs, new Date(2026, 4, 1, 12, 0));
        expect(f.nowMg).toBe(0);
        expect(f.peakMg).toBe(0);
        expect(f.bedtimeMg).toBe(0);
        expect(f.meetsTarget).toBe(true);
    });

    it('produces a curve covering the whole display window', () => {
        const f = computeForecast([{ mg: 100, at: new Date(2026, 4, 1, 8, 0) }], prefs, new Date(2026, 4, 1, 12, 0));
        expect(f.curve.length).toBeGreaterThan(200);
        expect(f.curve[0].at.getHours()).toBe(0);
        expect(f.curve[0].mg).toBe(0);
    });
});

describe('doses from shots and entries', () => {
    it('maps baskets to their caffeine content', () => {
        const doses = dosesFromShots([shot('Single'), shot('Double')]);
        expect(doses.map(d => d.mg)).toEqual([55, 110]);
    });

    it('combines shots and manual intake', () => {
        const entries = [{ id: 'e1', label: 'Coke', mg: 34, timestamp: new Date() }];
        expect(allDoses([shot('Double')], entries).map(d => d.mg)).toEqual([110, 34]);
    });
});

// Parity with the reference implementation this model was ported from
// (Labnaud/Caffeine-intake). Both produce these values to 0.1 mg; the guard is
// here so a refactor of solveKa or the curve cannot drift the numbers silently.
describe('parity with the reference half-life calculator', () => {
    const HL = 5.7;
    const d = (h: number, m = 0) => new Date(2026, 4, 1, h, m);

    it('two 95mg coffees at 08:00/08:30 leave 32.2mg at 23:00', () => {
        const doses = [{ mg: 95, at: d(8) }, { mg: 95, at: d(8, 30) }];
        expect(caffeineLevelAt(doses, d(23), HL)).toBeCloseTo(32.2, 1);
    });

    it('the same coffees at 16:00/16:30 leave 75.4mg at midnight', () => {
        const doses = [{ mg: 95, at: d(16) }, { mg: 95, at: d(16, 30) }];
        expect(caffeineLevelAt(doses, new Date(2026, 4, 2, 0, 0), HL)).toBeCloseTo(75.4, 1);
    });
});

describe('resolveTimeToday', () => {
    const now = new Date(2026, 4, 12, 15, 0); // 15:00

    it('puts an earlier time on today', () => {
        const at = resolveTimeToday('08:30', now);
        expect(at.getDate()).toBe(12);
        expect(at.getHours()).toBe(8);
        expect(at.getMinutes()).toBe(30);
    });

    // A time still ahead of now cannot have happened yet today, so it was
    // yesterday. This keeps the curve continuous across midnight.
    it('puts a later time on yesterday', () => {
        const at = resolveTimeToday('22:00', now);
        expect(at.getDate()).toBe(11);
        expect(at.getHours()).toBe(22);
    });

    it('treats the current minute as today', () => {
        expect(resolveTimeToday('15:00', now).getDate()).toBe(12);
    });

    it('zeroes seconds so repeated entries are stable', () => {
        const at = resolveTimeToday('09:15', now);
        expect(at.getSeconds()).toBe(0);
        expect(at.getMilliseconds()).toBe(0);
    });

    it('falls back to now on unparseable input', () => {
        expect(resolveTimeToday('not a time', now).getTime()).toBe(now.getTime());
    });
});

describe('includedShots', () => {
    const a = shot('Double');
    const b = { ...shot('Single'), id: 'other' };

    it('returns everything when nothing is excluded', () => {
        expect(includedShots([a, b], new Set())).toHaveLength(2);
    });

    it('drops an excluded shot', () => {
        expect(includedShots([a, b], new Set([b.id])).map(s => s.id)).toEqual([a.id]);
    });

    // Excluding is not deleting: the caller keeps the original array.
    it('does not mutate the input', () => {
        const shots = [a, b];
        includedShots(shots, new Set([b.id]));
        expect(shots).toHaveLength(2);
    });

    it('removes an excluded shot from the caffeine total', () => {
        const full = computeCaffeine([a, b], []);
        const trimmed = computeCaffeine(includedShots([a, b], new Set([b.id])), []);
        expect(trimmed.todayCaffeine).toBeLessThan(full.todayCaffeine);
    });
});

// An imported logbook can carry months of history. Those doses are long gone
// pharmacologically, and scanning back to them walked the whole period in
// five-minute steps on every render.
describe('forecast ignores doses beyond the horizon', () => {
    const prefs = { halfLifeHours: 5.7, bedtime: '22:30', targetMg: 40 };
    const now = new Date(2026, 7, 20, 15, 0);

    it('a dose from months ago contributes nothing', () => {
        const ancient = computeForecast([{ mg: 110, at: new Date(2026, 0, 28, 8, 0) }], prefs, now);
        expect(ancient.nowMg).toBe(0);
        expect(ancient.peakMg).toBe(0);
    });

    it('still counts a dose from earlier today', () => {
        const today = computeForecast([{ mg: 110, at: new Date(2026, 7, 20, 8, 0) }], prefs, now);
        expect(today.nowMg).toBeGreaterThan(0);
    });

    it('stays fast with a long history', () => {
        const doses = Array.from({ length: 500 }, (_, i) => ({
            mg: 110, at: new Date(2026, 0, 28 + Math.floor(i / 3), 8, 0),
        }));
        const started = Date.now();
        computeForecast(doses, prefs, now);
        expect(Date.now() - started).toBeLessThan(1000);
    });
});

describe('caffeineForShot', () => {
    const s = (over: Partial<ShotLog>): ShotLog => ({
        id: '1', beanName: 'Ethiopia', method: 'Espresso', basket: 'Double',
        grindSize: 12, timestamp: new Date(), ...over,
    });

    it('reproduces the figures the app already used', () => {
        expect(caffeineForShot(s({ doseIn: 18 }))).toBe(110);                        // double espresso
        expect(caffeineForShot(s({ basket: 'Single', doseIn: undefined }))).toBe(55); // single, no dose logged
        expect(caffeineForShot(s({ method: 'V60', doseIn: 15 }))).toBe(170);          // V60
    });

    it('does not read a filter brew as an espresso because of its basket', () => {
        // Every V60 carries basket 'Double' -- the form has to store something.
        const v60 = s({ method: 'V60', basket: 'Double', doseIn: 15 });
        const espresso = s({ method: 'Espresso', basket: 'Double', doseIn: 15 });
        expect(caffeineForShot(v60)).toBeGreaterThan(caffeineForShot(espresso));
    });

    it('scales with the dose actually ground', () => {
        expect(caffeineForShot(s({ doseIn: 20 }))).toBeGreaterThan(caffeineForShot(s({ doseIn: 18 })));
    });

    it('falls back to the method default when no dose was logged', () => {
        expect(caffeineForShot(s({ method: 'V60', doseIn: undefined }))).toBe(170);
    });
});

describe('decaf', () => {
    const s = (over: Partial<ShotLog>): ShotLog => ({
        id: '1', beanName: 'Velours Noir', method: 'Espresso', basket: 'Double',
        grindSize: 18, doseIn: 18, timestamp: new Date(), ...over,
    });

    it('counts a decaf shot at a fraction of the same brew', () => {
        const regular = caffeineForShot(s({}), false);
        const decaf = caffeineForShot(s({}), true);
        expect(regular).toBe(110);
        expect(decaf).toBeLessThan(regular);
        expect(decaf).toBe(Math.round(110 * DECAF_RETAINED));
    });

    it('is not zero — decaf still carries a little', () => {
        expect(caffeineForShot(s({}), true)).toBeGreaterThan(0);
    });

    it('applies to filter brews too', () => {
        const v60 = s({ method: 'V60', doseIn: 15 });
        expect(caffeineForShot(v60, true)).toBeLessThan(caffeineForShot(v60, false));
    });

    it('leaves the forecast alone for regular beans', () => {
        const shots = [s({ timestamp: new Date() })];
        const none = dosesFromShots(shots);
        const flagged = dosesFromShots(shots, () => false);
        expect(flagged[0].mg).toBe(none[0].mg);
    });

    it('drops the forecast dose when the bean is flagged', () => {
        const shots = [s({ timestamp: new Date() })];
        expect(dosesFromShots(shots, () => true)[0].mg)
            .toBeLessThan(dosesFromShots(shots)[0].mg);
    });
});
