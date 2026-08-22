import type { BrewMethod } from '../../types';
import { getRatioLabel } from '../../lib/dialIn';
import { yieldLabel } from '../../lib/brew';

interface DoseYieldControlsProps {
    doseIn: string;
    setDoseIn: (v: string) => void;
    doseOut: string;
    setDoseOut: (v: string) => void;
    method: BrewMethod;
}

/**
 * A brew parameter you set before pulling, so it sits with grind and
 * temperature rather than with the tasting fields.
 *
 * It used to hide behind an on/off disclosure. Every brew has a dose and a
 * yield, so there was nothing to turn off -- the toggle only ever cost a row of
 * chrome and a tap before you could type.
 */
export default function DoseYieldControls({
    doseIn, setDoseIn, doseOut, setDoseOut, method,
}: DoseYieldControlsProps) {
    const ratioLabel = doseIn && doseOut
        ? getRatioLabel(parseFloat(doseIn), parseFloat(doseOut), method)
        : null;
    const showRatio = doseIn && doseOut && parseFloat(doseIn) > 0;

    return (
        <div className="dose-yield">
            <span className="dial__label">
                Dose &amp; yield
                {ratioLabel && <span className="dose-yield__style">{ratioLabel}</span>}
            </span>

            <div className="dose-yield__inputs">
                <span className="dose-yield__field">
                    <input
                        id="shot-dose-in"
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        placeholder="18.0"
                        aria-label="Dose in grams"
                        value={doseIn}
                        onChange={(e) => setDoseIn(e.target.value)}
                    />
                    <span className="dose-yield__suffix" aria-hidden="true">g</span>
                </span>
                {/* The arrow and the ratio it produces, stacked: the ratio is a
                    property of the two figures either side of it. */}
                <span className="dose-yield__joiner">
                    <span className="dose-yield__arrow" aria-hidden="true">&rarr;</span>
                    {showRatio && (
                        <span className="dose-yield__ratio">
                            1:{(parseFloat(doseOut) / parseFloat(doseIn)).toFixed(1)}
                        </span>
                    )}
                </span>
                <span className="dose-yield__field">
                    <input
                        id="shot-dose-out"
                        type="number"
                        inputMode="decimal"
                        step="0.1"
                        min="0"
                        placeholder="36.0"
                        aria-label={yieldLabel(method)}
                        value={doseOut}
                        onChange={(e) => setDoseOut(e.target.value)}
                    />
                    <span className="dose-yield__suffix" aria-hidden="true">g</span>
                </span>
            </div>
        </div>
    );
}
