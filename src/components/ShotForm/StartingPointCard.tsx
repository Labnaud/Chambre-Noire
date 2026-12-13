import type { StartingPoint } from '../../lib/suggestions';
import Icons from '../Icons';

interface StartingPointCardProps {
    startingPoint: StartingPoint;
    freshnessNote: string | null;
    onApply: (point: StartingPoint) => void;
}

// Shown for a bean with no history on espresso, where the suggestion engine
// has nothing to learn from yet.
export default function StartingPointCard({ startingPoint, freshnessNote, onApply }: StartingPointCardProps) {
    const { doseIn, doseOut, grind, time } = startingPoint;

    return (
        <div className="starting-point">
            <div className="starting-point__head">
                <Icons.Target />
                <span>Starting point &mdash; new bean</span>
            </div>
            <dl className="starting-point__rows">
                <div><dt>Dose</dt><dd>{doseIn}g</dd></div>
                <div><dt>Yield</dt><dd>{doseOut}g</dd></div>
                <div><dt>Grind</dt><dd>{grind}</dd></div>
                <div><dt>Time</dt><dd>{time}s</dd></div>
            </dl>
            {freshnessNote && <p className="starting-point__note">{freshnessNote}</p>}
            <button
                type="button"
                className="btn-apply-suggestion"
                onClick={() => onApply(startingPoint)}
            >
                <Icons.Zap /> Apply to form
            </button>
        </div>
    );
}
