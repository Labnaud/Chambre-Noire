import { useState } from 'react';
import type { BeanProfile, BrewMethod, Repurchase } from '../../types';
import { repurchaseLabel } from '../../lib/beans';
import { useFocusTrap } from '../../hooks';
import Icons from '../Icons';

interface TastingNotesModalProps {
    /** Undefined when the bean is not in the library yet; saving creates it. */
    bean: BeanProfile | undefined;
    beanName: string;
    method: BrewMethod;
    askNotes: boolean;
    askRepurchase: boolean;
    onSave: (answers: { notes?: string; repurchase?: Repurchase }) => void;
    onSkip: () => void;
}

// Yes and No settle the question for good; Maybe asks it again next time.
const REPURCHASE_CHOICES: Repurchase[] = ['Yes', 'Mixed', 'No'];

// Shown when a brew lands on Balanced. That is when the profile is established
// and a flavour note finally means something, and when there is enough of the
// bean known to say whether it is worth buying again. The roaster's notes seed
// the note field, since they are usually close and easier to edit than to
// retype.
export default function TastingNotesModal({
    bean, beanName, method, askNotes, askRepurchase, onSave, onSkip,
}: TastingNotesModalProps) {
    const modalRef = useFocusTrap<HTMLDivElement>();
    const [notes, setNotes] = useState(bean?.flavorNotes ?? '');
    const [repurchase, setRepurchase] = useState<Repurchase | null>(null);

    const hasNotes = askNotes && notes.trim() !== '';
    const canSave = hasNotes || repurchase !== null;

    return (
        <div className="modal-overlay" onClick={onSkip}>
            <div
                ref={modalRef}
                className="modal modal--confirm"
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="tasting-notes-title"
            >
                <div className="modal__header">
                    <h2 id="tasting-notes-title">
                        <Icons.Sparkles /> Sweet spot
                    </h2>
                    <button className="modal__close" aria-label="Close" onClick={onSkip}>
                        <Icons.X />
                    </button>
                </div>

                <div className="modal__body">
                    <p className="modal__desc">
                        You just dialled in <strong>{beanName}</strong> as {method}.
                        {askNotes ? ' How does it taste?' : ''}
                    </p>

                    {askNotes && bean?.flavorNotes && (
                        <p className="tasting-prompt__roaster">
                            <span className="tasting-prompt__roaster-label">Roaster&apos;s notes</span>
                            {bean.flavorNotes}
                        </p>
                    )}

                    {askNotes && (
                        <div className="form-group">
                            <label className="form-label" htmlFor="tasting-notes-field">
                                {beanName} as {method}
                            </label>
                            <textarea
                                id="tasting-notes-field"
                                className="form-input form-input--textarea"
                                rows={3}
                                autoFocus
                                placeholder={method === 'Espresso'
                                    ? 'e.g. nutty, dense, cocoa finish'
                                    : 'e.g. fruity, jammy, bright acidity'}
                                value={notes}
                                onChange={(e) => setNotes(e.target.value)}
                            />
                            <p className="tasting-prompt__hint">
                                {bean?.flavorNotes
                                    ? 'Prefilled from the bag. Edit it to what you actually taste.'
                                    : bean
                                        ? 'Saved against this bean for this method only.'
                                        : `Saving adds "${beanName}" to your Bean Library.`}
                            </p>
                        </div>
                    )}

                    {askRepurchase && (
                        <div className="form-group">
                            <span className="form-label" id="repurchase-label">Buy again?</span>
                            <div className="repurchase-choice" role="radiogroup" aria-labelledby="repurchase-label">
                                {REPURCHASE_CHOICES.map(choice => (
                                    <button
                                        key={choice}
                                        type="button"
                                        role="radio"
                                        aria-checked={repurchase === choice}
                                        className={`repurchase-choice__btn repurchase-choice__btn--${choice.toLowerCase()}${repurchase === choice ? ' repurchase-choice__btn--on' : ''}`}
                                        onClick={() => setRepurchase(repurchase === choice ? null : choice)}
                                    >
                                        {repurchaseLabel(choice)}
                                    </button>
                                ))}
                            </div>
                            <p className="tasting-prompt__hint">
                                {repurchase === 'Mixed'
                                    ? "Undecided: you'll be asked again at the next sweet spot."
                                    : bean?.repurchase === 'Mixed'
                                        ? 'Last time you said maybe.'
                                        : 'Yes or No is kept, and not asked again.'}
                            </p>
                        </div>
                    )}
                </div>

                <div className="modal__footer modal__footer--confirm">
                    <button className="btn btn--secondary" onClick={onSkip}>
                        Not now
                    </button>
                    <button
                        className="btn-submit"
                        onClick={() => onSave({
                            notes: hasNotes ? notes.trim() : undefined,
                            repurchase: repurchase ?? undefined,
                        })}
                        disabled={!canSave}
                    >
                        Save
                    </button>
                </div>
            </div>
        </div>
    );
}
