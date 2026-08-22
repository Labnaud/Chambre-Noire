import type { BrewMethod } from '../../types';
import { profileFor } from '../../lib/brew';

interface ShotTimerControlsProps {
    manualTimerValue: string;
    setManualTimerValue: (v: string) => void;
    method: BrewMethod;
}

/**
 * The brew time, typed in. There was a stopwatch here too; every scale worth
 * brewing on has a timer built into it, so the app was offering a worse copy of
 * a tool already on the bench.
 */
export default function ShotTimerControls({
    manualTimerValue, setManualTimerValue, method,
}: ShotTimerControlsProps) {
    // A brew measured in minutes should be entered in minutes. Typing 205 into a
    // seconds box is arithmetic the app can do itself.
    const longBrew = profileFor(method).targetTimeSec[1] >= 60;
    const totalSeconds = Number(manualTimerValue) || 0;
    const mins = Math.floor(totalSeconds / 60);
    const secs = Math.round(totalSeconds % 60);

    // Derived from the single stored value, so typing 90 into seconds rolls
    // over into 1 min 30 rather than being rejected.
    const writeParts = (minutePart: string, secondPart: string) => {
        if (minutePart === '' && secondPart === '') {
            setManualTimerValue('');
            return;
        }
        const m = Math.max(0, Math.floor(Number(minutePart) || 0));
        const sec = Math.max(0, Math.floor(Number(secondPart) || 0));
        setManualTimerValue(String(m * 60 + sec));
    };

    return (
        <div className="shot-time">
            <span className="dial__label">Time</span>

            {longBrew ? (
                <div className="shot-time__fields">
                    <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="0"
                        max="20"
                        placeholder="0"
                        value={manualTimerValue === '' ? '' : String(mins)}
                        onChange={(e) => writeParts(e.target.value, manualTimerValue === '' ? '' : String(secs))}
                        className="shot-time__input"
                        aria-label="Extraction minutes"
                    />
                    <span className="shot-time__unit">min</span>
                    <input
                        type="number"
                        inputMode="numeric"
                        step="1"
                        min="0"
                        max="59"
                        placeholder="00"
                        value={manualTimerValue === '' ? '' : String(secs)}
                        onChange={(e) => writeParts(manualTimerValue === '' ? '' : String(mins), e.target.value)}
                        className="shot-time__input"
                        aria-label="Extraction seconds"
                    />
                    <span className="shot-time__unit">sec</span>
                </div>
            ) : (
                <div className="shot-time__fields">
                    <input
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        max="600"
                        placeholder="0.0"
                        value={manualTimerValue}
                        onChange={(e) => setManualTimerValue(e.target.value)}
                        className="shot-time__input"
                        aria-label="Extraction time in seconds"
                    />
                    <span className="shot-time__unit">sec</span>
                </div>
            )}
        </div>
    );
}
