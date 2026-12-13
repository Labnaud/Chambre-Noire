import { useState } from 'react';
import type { BeanProfile } from '../../types';
import { useFocusTrap } from '../../hooks';
import Icons from '../Icons';

interface FinishBagModalProps {
    bean: BeanProfile;
    /** What the app thinks is left; null when the bean has no bag size. */
    gramsLeft: number | null;
    onConfirm: (grams: number) => void;
    onCancel: () => void;
}

// For a bag drunk outside the app. The grams are editable rather than assumed:
// the bag maths only knows the logged doses, and when there is no bag size it
// knows nothing at all, so the person holding the empty bag has the last word.
export default function FinishBagModal({ bean, gramsLeft, onConfirm, onCancel }: FinishBagModalProps) {
    const modalRef = useFocusTrap<HTMLDivElement>();
    const [grams, setGrams] = useState(gramsLeft !== null ? String(gramsLeft) : '');
    const parsed = grams.trim() === '' ? 0 : parseFloat(grams);
    const valid = Number.isFinite(parsed) && parsed >= 0;

    return (
        <div className="modal-overlay" onClick={onCancel}>
            <div
                ref={modalRef}
                className="modal modal--confirm"
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="finish-bag-title"
            >
                <div className="modal__header">
                    <h2 id="finish-bag-title"><Icons.Scale /> Bag finished</h2>
                    <button className="modal__close" aria-label="Close" onClick={onCancel}>
                        <Icons.X />
                    </button>
                </div>
                <div className="modal__body">
                    <p className="modal__desc">
                        <strong>{bean.name}</strong> will be marked inactive, and the
                        coffee left in the bag will count as drunk without logging, so
                        it shows in your statistics.
                    </p>
                    <div className="form-group">
                        <label className="form-label" htmlFor="finish-bag-grams">
                            Coffee used outside the app (g)
                        </label>
                        <input
                            id="finish-bag-grams"
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="1"
                            className="form-input"
                            placeholder="e.g. 120"
                            value={grams}
                            onChange={(e) => setGrams(e.target.value)}
                        />
                        <p className="form-hint">
                            {gramsLeft !== null
                                ? 'What the app thinks was left, from the bag size and your logged doses.'
                                : 'No bag size for this bean, so enter roughly how much you used.'}
                        </p>
                    </div>
                </div>
                <div className="modal__footer modal__footer--confirm">
                    <button className="btn btn--secondary" onClick={onCancel}>
                        Cancel
                    </button>
                    <button
                        className="btn-submit"
                        onClick={() => onConfirm(parsed)}
                        disabled={!valid}
                    >
                        Finish bag
                    </button>
                </div>
            </div>
        </div>
    );
}
