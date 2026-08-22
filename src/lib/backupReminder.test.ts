import { describe, it, expect } from 'vitest';
import { backupState, shouldNudge, nudgeMessage, NUDGE_AFTER_SHOTS } from './backupReminder';
import type { ShotLog } from '../types';

const DAY = 86_400_000;
const NOW = new Date('2026-08-22T12:00:00Z');
const shot = (daysAgo: number, id: string): ShotLog => ({
    id, beanName: 'Ethiopia', method: 'Espresso', basket: 'Double', grindSize: 18,
    timestamp: new Date(NOW.getTime() - daysAgo * DAY),
});

describe('backupState', () => {
    it('counts only what was logged after the last export', () => {
        const shots = [shot(1, 'a'), shot(3, 'b'), shot(10, 'c')];
        const s = backupState(shots, new Date(NOW.getTime() - 5 * DAY).toISOString(), NOW);
        expect(s.unsaved).toBe(2);
        expect(s.daysSince).toBe(5);
    });

    it('treats everything as unsaved when there has never been an export', () => {
        const s = backupState([shot(1, 'a'), shot(2, 'b')], null, NOW);
        expect(s).toEqual({ at: null, unsaved: 2, daysSince: null });
    });

    it('treats an unparseable timestamp as never', () => {
        expect(backupState([shot(1, 'a')], 'not-a-date', NOW).at).toBeNull();
    });
});

describe('shouldNudge', () => {
    it('stays quiet when everything is backed up', () => {
        expect(shouldNudge(backupState([shot(9, 'a')], new Date(NOW.getTime() - DAY).toISOString(), NOW))).toBe(false);
    });

    it('stays quiet below the threshold', () => {
        const shots = Array.from({ length: NUDGE_AFTER_SHOTS - 1 }, (_, i) => shot(0, String(i)));
        expect(shouldNudge(backupState(shots, new Date(NOW.getTime() - DAY).toISOString(), NOW))).toBe(false);
    });

    it('speaks up once enough work is at stake', () => {
        const shots = Array.from({ length: NUDGE_AFTER_SHOTS }, (_, i) => shot(0, String(i)));
        expect(shouldNudge(backupState(shots, new Date(NOW.getTime() - DAY).toISOString(), NOW))).toBe(true);
    });

    it('speaks up when the copy is old, even with only a shot or two since', () => {
        const s = backupState([shot(1, 'a')], new Date(NOW.getTime() - 40 * DAY).toISOString(), NOW);
        expect(shouldNudge(s)).toBe(true);
        expect(nudgeMessage(s)).toMatch(/40 days ago/);
    });

    it('says one brew in the singular', () => {
        const s = backupState([shot(1, 'a')], new Date(NOW.getTime() - 40 * DAY).toISOString(), NOW);
        expect(nudgeMessage(s)).toContain('1 brew ');
    });
});
