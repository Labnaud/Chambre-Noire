import type { ShotLog } from '../types';

export const LAST_BACKUP_KEY = 'chambre-noire-last-backup';

export interface BackupState {
    /** ISO date of the last export, or null if there has never been one. */
    at: string | null;
    /** Shots logged since then. */
    unsaved: number;
    /** Days since the last export, or null if there has never been one. */
    daysSince: number | null;
}

/** Shots logged since the last export before it is worth saying anything. */
export const NUDGE_AFTER_SHOTS = 10;
/** Or this many days, whichever comes first. */
export const NUDGE_AFTER_DAYS = 30;

/**
 * Backing up is manual and nothing in the app depends on it, which is exactly
 * why it gets forgotten: the cost of forgetting only shows up once the browser
 * has already cleared the data.
 *
 * Counted from the export timestamp rather than a "dirty" flag so that editing
 * or deleting shots does not nag -- what matters is how much work would be lost,
 * and that is the shots recorded since the last copy was taken.
 */
export function backupState(shots: ShotLog[], lastBackupAt: string | null, now = new Date()): BackupState {
    if (!lastBackupAt) {
        return { at: null, unsaved: shots.length, daysSince: null };
    }
    const at = new Date(lastBackupAt);
    if (Number.isNaN(at.getTime())) {
        return { at: null, unsaved: shots.length, daysSince: null };
    }
    const unsaved = shots.filter(s => new Date(s.timestamp).getTime() > at.getTime()).length;
    const daysSince = Math.floor((now.getTime() - at.getTime()) / 86_400_000);
    return { at: lastBackupAt, unsaved, daysSince };
}

/** Whether there is enough at stake to say something. */
export function shouldNudge(state: BackupState): boolean {
    if (state.unsaved === 0) return false;
    if (state.at === null) return state.unsaved >= NUDGE_AFTER_SHOTS;
    return state.unsaved >= NUDGE_AFTER_SHOTS || (state.daysSince ?? 0) >= NUDGE_AFTER_DAYS;
}

export function nudgeMessage(state: BackupState): string {
    const shots = `${state.unsaved} ${state.unsaved === 1 ? 'brew' : 'brews'}`;
    if (state.at === null) return `${shots} logged and never backed up.`;
    const days = state.daysSince ?? 0;
    if (days >= NUDGE_AFTER_DAYS && state.unsaved < NUDGE_AFTER_SHOTS) {
        return `Last backup was ${days} days ago, with ${shots} since.`;
    }
    return `${shots} logged since your last backup.`;
}
