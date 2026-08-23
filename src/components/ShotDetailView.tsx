import type { Rating, Strength, ShotLog } from '../types';
import { RATINGS, RATING_COLORS, SCORE_MAX, STRENGTHS } from '../constants';
import { formatDateLong } from '../lib/format';
import { getRatioLabel } from '../lib/dialIn';
import { describeBrew, hotWaterGrams, yieldLabel, formatDuration } from '../lib/brew';
import Icons from './Icons';

interface ShotDetailViewProps {
    shot: ShotLog;
    use24Hour: boolean;
    isFavorite: boolean;
    ratingConfig: Record<Rating, { icon: () => React.JSX.Element; colorClass: string }>;
    onRate: (id: string, rating: Rating) => void;
    onSetStrength: (id: string, strength: Strength) => void;
    onSetScore: (id: string, score: number) => void;
}

export default function ShotDetailView({
    shot, use24Hour, isFavorite, ratingConfig, onRate, onSetStrength, onSetScore,
}: ShotDetailViewProps) {
    const config = shot.rating ? ratingConfig[shot.rating] : null;
    const ShotIcon = config?.icon;
    const ratioLabel = getRatioLabel(shot.doseIn, shot.doseOut, shot.method);

    return (
        <>
            {config && ShotIcon ? (
                <div className={`shot-detail__rating shot-detail__rating--${config.colorClass}`}>
                    <ShotIcon />
                    <span>{shot.rating}</span>
                    {isFavorite && <span className="shot-detail__fav-badge"><Icons.Star filled /> Favorite</span>}
                </div>
            ) : (
                <div className="shot-detail__rate-prompt">
                    <span className="shot-detail__label">How did it taste?</span>
                    <div className="rate-chips">
                        {RATINGS.map((r) => (
                            <button
                                key={r}
                                type="button"
                                className="rate-chip"
                                style={{ '--rating-color': RATING_COLORS[r] } as React.CSSProperties}
                                onClick={() => onRate(shot.id, r)}
                            >
                                {r}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {/* A shot logged before it was drunk is missing all three readings, not
                just the taste. Each is asked for on its own so you can answer
                what you know; the view keeps asking for whatever is still
                blank. */}
            {shot.strength === undefined && (
                <div className="shot-detail__rate-prompt">
                    <span className="shot-detail__label">How strong was it?</span>
                    <div className="rate-chips">
                        {STRENGTHS.map(({ value, label, tone }) => (
                            <button
                                key={value}
                                type="button"
                                className="rate-chip"
                                /* .rate-chip paints itself from this variable, which the
                                   taste chips set inline too. Weak and overwhelming read
                                   as the miss they are; the target reads as the target. */
                                style={{
                                    '--rating-color': tone === 'target'
                                        ? 'var(--color-balanced)'
                                        : tone === 'under'
                                            ? 'var(--color-sour)'
                                            : 'var(--color-bitter)',
                                } as React.CSSProperties}
                                onClick={() => onSetStrength(shot.id, value)}
                            >
                                {label}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {shot.score !== undefined ? (
                <div className="shot-detail__score">
                    <Icons.Star filled />
                    <span className="shot-detail__score-value">{shot.score.toFixed(1)}</span>
                    <span className="shot-detail__score-max">/ {SCORE_MAX}</span>
                </div>
            ) : (
                <div className="shot-detail__rate-prompt">
                    <span className="shot-detail__label">How good was it?</span>
                    <div className="rate-stars">
                        {Array.from({ length: SCORE_MAX }, (_, i) => i + 1).map((n) => (
                            <button
                                key={n}
                                type="button"
                                className="rate-star"
                                onClick={() => onSetScore(shot.id, n)}
                                aria-label={`Score ${n} out of ${SCORE_MAX}`}
                            >
                                <Icons.Star />
                            </button>
                        ))}
                    </div>
                </div>
            )}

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
