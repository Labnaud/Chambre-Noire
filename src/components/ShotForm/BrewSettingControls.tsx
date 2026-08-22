import { useState } from 'react';
import type { BrewMethod } from '../../types';
import { GRIND_MIN, GRIND_MAX } from '../../constants';
import { profileFor } from '../../lib/brew';
import Icons from '../Icons';

interface BrewSettingControlsProps {
    method: BrewMethod;
    grindSize: number;
    setGrindSize: (g: number) => void;
    waterTempC: number;
    setWaterTempC: (t: number) => void;
    onIncrementGrind: () => void;
    onDecrementGrind: () => void;
}

interface DialProps {
    label: string;
    value: number;
    suffix?: string;
    range: string;
    min: number;
    max: number;
    onStep: (direction: 1 | -1) => void;
    onType: (n: number) => void;
    ariaLabel: string;
}

/**
 * A number you nudge or type. These were sliders, which cost two full rows each
 * and were never the way the value got set: a grind moves a step at a time and
 * a brew temperature is a figure you know, not one you drag to.
 *
 * The range stays as a caption, because knowing the scale runs 1 to 80 is the
 * one thing the slider was genuinely good for.
 */
function Dial({ label, value, suffix, range, min, max, onStep, onType, ariaLabel }: DialProps) {
    const [editing, setEditing] = useState(false);
    const [draft, setDraft] = useState('');

    const commit = () => {
        const n = Math.round(Number(draft));
        if (draft.trim() !== '' && Number.isFinite(n)) onType(Math.min(max, Math.max(min, n)));
        setEditing(false);
    };

    return (
        <div className="dial">
            <span className="dial__label">
                {label}
                <span className="dial__range">{range}</span>
            </span>
            <div className="dial__stepper">
                <button
                    type="button"
                    className="dial__btn"
                    onClick={() => onStep(-1)}
                    disabled={value <= min}
                    aria-label={`Decrease ${label.toLowerCase()}`}
                >
                    <Icons.Minus />
                </button>

                {editing ? (
                    <input
                        type="number"
                        inputMode="numeric"
                        className="dial__value dial__value--input"
                        min={min}
                        max={max}
                        value={draft}
                        autoFocus
                        aria-label={ariaLabel}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={commit}
                        onKeyDown={(e) => {
                            if (e.key === 'Enter') { e.preventDefault(); commit(); }
                            else if (e.key === 'Escape') setEditing(false);
                        }}
                    />
                ) : (
                    <button
                        type="button"
                        className="dial__value"
                        onClick={() => { setDraft(String(value)); setEditing(true); }}
                        aria-label={`${ariaLabel} ${value}, tap to type a value`}
                    >
                        {value}{suffix}
                    </button>
                )}

                <button
                    type="button"
                    className="dial__btn"
                    onClick={() => onStep(1)}
                    disabled={value >= max}
                    aria-label={`Increase ${label.toLowerCase()}`}
                >
                    <Icons.Plus />
                </button>
            </div>
        </div>
    );
}

// The dials you actually turn. These sit after Smart Barista so its
// suggestion is visible while you set them.
export default function BrewSettingControls({
    method,
    grindSize, setGrindSize,
    waterTempC, setWaterTempC,
    onIncrementGrind, onDecrementGrind,
}: BrewSettingControlsProps) {
    const profile = profileFor(method);
    const [tempMin, tempMax] = profile.tempRangeC;

    return (
        <div className="dial-row">
            <Dial
                label="Grind"
                value={grindSize}
                range={`${GRIND_MIN} fine – ${GRIND_MAX} coarse`}
                min={GRIND_MIN}
                max={GRIND_MAX}
                onStep={(d) => (d === 1 ? onIncrementGrind() : onDecrementGrind())}
                onType={setGrindSize}
                ariaLabel="Grind size"
            />

            {profile.hasWaterTemp && (
                <Dial
                    label="Temp"
                    value={waterTempC}
                    suffix="°"
                    range={`${tempMin}–${tempMax} °C`}
                    min={tempMin}
                    max={tempMax}
                    onStep={(d) => setWaterTempC(Math.min(tempMax, Math.max(tempMin, waterTempC + d * profile.tempStepC)))}
                    onType={setWaterTempC}
                    ariaLabel="Water temperature"
                />
            )}
        </div>
    );
}
