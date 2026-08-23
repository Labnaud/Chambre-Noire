import type { Rating, Strength, ShotLog } from '../types';
import { RATINGS, RATING_COLORS, SCORE_MAX, SCORE_STEP, STRENGTHS } from '../constants';
import { formatDateLong } from '../lib/format';
import { getRatioLabel } from '../lib/dialIn';
import { describeBrew, hotWaterGrams, yieldLabel, formatDuration } from '../lib/brew';
import Icons from './Icons';

interface ShotDetailViewProps {
    shot: ShotLog;
    use24Hour: boolean;
    isFavorite: boolean;
    onRate: (id: string, rating: Rating) => void;
    onSetStrength: (id: string, strength: Strength) => void;
    onSetScore: (id: string, score: number) => void;
}

export default function ShotDetailView({
    shot, use24Hour, isFavorite, onRate, onSetStrength, onSetScore,
}: ShotDetailViewProps) {
    const ratioLabel = getRatioLabel(shot.doseIn, shot.doseOut, shot.method);

    return (
        <>
            {/* Strength, then taste, then score: the order the cup gives them up.
                Each stays editable after it is answered -- these are filled in
                from memory, and a mis-tap should not be permanent. */}
            <div className="shot-detail__assess">
                <div className="shot-detail__assess-row">
                    <span className="shot-detail__label">How strong was it?</span>
                    <div className="rate-chips">
                        {STRENGTHS.map(({ value, label, tone }) => (
                            <button
                                key={value}
                                type="button"
                                className={`rate-chip ${shot.strength === value ? 'rate-chip--on' : ''}`}
                                style={{
                                    '--rating-color': tone === 'target'
                                        ? 'var(--color-balanced)'
                                        : tone === 'under'
                                            ? 'var(--color-sour)'
                                            : 'var(--color-bitter)',
                                } as React.CSSProperties}
                                aria-pressed={shot.strength === value}
                                onClick={() => onSetStrength(shot.id, value)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="shot-detail__assess-row">
                    <span className="shot-detail__label">
                        How did it taste?
                        {isFavorite && <span className="shot-detail__fav-badge"><Icons.Star filled /> Favorite</span>}
                    </span>
                    <div className="rate-chips">
                        {RATINGS.map((r) => (
                            <button
                                key={r}
                                type="button"
                                className={`rate-chip ${shot.rating === r ? 'rate-chip--on' : ''}`}
                                style={{ '--rating-color': RATING_COLORS[r] } as React.CSSProperties}
                                aria-pressed={shot.rating === r}
                                onClick={() => onRate(shot.id, r)}
                            >
                                {r}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="shot-detail__assess-row">
                    <span className="shot-detail__label">
                        How good was it?
                        {shot.score !== undefined && (
                            <span className="shot-detail__score-inline">{shot.score.toFixed(1)} / {SCORE_MAX}</span>
                        )}
                    </span>
                    {/* Each star is two targets: its left half sets the half step,
                        its right half the whole one. */}
                    <div className="rate-stars">
                        {Array.from({ length: SCORE_MAX }, (_, i) => i + 1).map((n) => {
                            const value = shot.score ?? 0;
                            const state = value >= n ? 'full' : value >= n - SCORE_STEP ? 'half' : 'empty';
                            return (
                                <span key={n} className={`rate-star rate-star--${state}`}>
                                    <button
                                        type="button"
                                        className="rate-star__half rate-star__half--left"
                                        aria-label={`Score ${n - SCORE_STEP} out of ${SCORE_MAX}`}
                                        onClick={() => onSetScore(shot.id, n - SCORE_STEP)}
                                    />
                                    <button
                                        type="button"
                                        className="rate-star__half rate-star__half--right"
                                        aria-label={`Score ${n} out of ${SCORE_MAX}`}
                                        onClick={() => onSetScore(shot.id, n)}
                                    />
                                    <Icons.Star filled={state !== 'empty'} />
                                </span>
                            );
                        })}
                    </div>
                </div>
            </div>

            <div className="shot-detail__timestamp">
                {formatDateLong(shot.timestamp, use24Hour)}
            </div>

            <div className="shot-detail__grid">
                <div className="shot-detail__item">
                    <span className="shot-detail__label">Brew</span>
                    <span className="shot-detail__value">{describeBrew(shot)}</span>
                </div>
                <div className="shot-detail__item">
                    <span className="shot-detail__label">Grind Size</span>
                    <span className="shot-detail__value">{shot.grindSize}</span>
                </div>
                {shot.waterTempC !== undefined && (
                    <div className="shot-detail__item">
                        <span className="shot-detail__label">Water Temperature</span>
                        <span className="shot-detail__value">{shot.waterTempC} &deg;C</span>
                    </div>
                )}
                {shot.method === 'Espresso' && (
                    <div className="shot-detail__item">
                        <span className="shot-detail__label">Basket</span>
                        <span className="shot-detail__value">{shot.basket}</span>
                    </div>
                )}
                {shot.iced && (
                    <div className="shot-detail__item">
                        <span className="shot-detail__label">Ice / Hot Water</span>
                        <span className="shot-detail__value">
                            {shot.iceGrams ?? 0}g ice &rarr; {hotWaterGrams(shot) ?? '-'}g hot
                        </span>
                    </div>
                )}
                <div className="shot-detail__item">
                    <span className="shot-detail__label">Strength</span>
                    <span className="shot-detail__value">{shot.strength ?? '\u2014'}</span>
                </div>
                {shot.drink && (
                    <div className="shot-detail__item">
                        <span className="shot-detail__label">Drink</span>
                        <span className="shot-detail__value">
                            {shot.drink}
                            {shot.milkType ? ` · ${shot.milkType}` : ''}
                            {shot.milkMl !== undefined ? ` · ${shot.milkMl} mL` : ''}
                            {shot.milkTempC !== undefined ? ` · ${shot.milkTempC} °C` : ''}
                            {shot.waterMl !== undefined ? ` · ${shot.waterMl} mL water` : ''}
                        </span>
                    </div>
                )}
                {shot.extractionTime && (
                    <div className="shot-detail__item">
                        <span className="shot-detail__label">Extraction Time</span>
                        <span className="shot-detail__value">{formatDuration(shot.extractionTime)}</span>
                    </div>
                )}
                {shot.doseIn && shot.doseOut && (
                    <div className="shot-detail__item">
                        <span className="shot-detail__label">Dose / {yieldLabel(shot.method)}</span>
                        <span className="shot-detail__value">
                            {shot.doseIn}g → {shot.doseOut}g (1:{(shot.doseOut / shot.doseIn).toFixed(1)})
                            {ratioLabel && <span className="ratio-label">{ratioLabel}</span>}
                        </span>
                    </div>
                )}
            </div>

            {shot.notes && (
                <div className="shot-detail__notes">
                    <span className="shot-detail__label">Tasting Notes</span>
                    <p>{shot.notes}</p>
                </div>
            )}
        </>
    );
}
