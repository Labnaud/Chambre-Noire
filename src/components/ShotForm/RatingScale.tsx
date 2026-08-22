import { RATINGS, RATING_COLORS } from '../../constants';

interface RatingScaleProps {
    ratingIndex: number;
    onChange: (index: number) => void;
}

/**
 * The rating used to stack four pieces: a heading, the word centred on its own
 * line, the slider, then Sour/Bitter captions. The value now sits beside its
 * label and the captions are gone -- the track runs sour-orange to bitter-red,
 * which says which way it points without spending a line on it.
 */
export default function RatingScale({ ratingIndex, onChange }: RatingScaleProps) {
    const rating = RATINGS[ratingIndex];
    return (
        <div className="form-group">
            <div className="rating-header">
                <label className="form-label" htmlFor="shot-rating">Taste rating</label>
                <span className="rating-slider__label" style={{ color: RATING_COLORS[rating] }}>
                    {rating}
                </span>
            </div>
            <div className="rating-slider__track">
                <input
                    id="shot-rating"
                    type="range"
                    className="rating-slider__input"
                    min={0}
                    max={4}
                    step={1}
                    value={ratingIndex}
                    onChange={(e) => onChange(Number(e.target.value))}
                    aria-valuetext={rating}
                    style={{ '--rating-color': RATING_COLORS[rating] } as React.CSSProperties}
                />
            </div>
        </div>
    );
}
