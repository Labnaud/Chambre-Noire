import { useState } from 'react';
import type { BeanProfile, BrewMethod } from '../../types';
import Icons from '../Icons';

interface MethodNotesProps {
    bean: BeanProfile | undefined;
    beanName: string;
    method: BrewMethod;
    dialedIn: boolean;
    onUpdateBean: (bean: BeanProfile) => void;
}

// How this bean tastes on this method. Only offered once the pairing is
// dialled in: before that the note would describe a bad extraction rather
// than the bean's character.
export default function MethodNotes({ bean, beanName, method, dialedIn, onUpdateBean }: MethodNotesProps) {
    const stored = bean?.methodNotes?.[method] ?? '';
    // The parent keys this component on bean and method, so switching either
    // remounts it and the draft starts from the stored value. That is cheaper
    // and less surprising than syncing state inside an effect.
    const [draft, setDraft] = useState(stored);
    const [open, setOpen] = useState(false);

    if (!beanName.trim()) return null;

    if (!bean) {
        return dialedIn ? (
            <p className="method-notes__hint">
                Add "{beanName}" to your Bean Library to record how it tastes as {method}.
            </p>
        ) : null;
    }

    // Before the pairing is dialled in there is nothing useful to write here, so
    // the field simply does not appear.
    if (!dialedIn) return null;

    const commit = () => {
        const next = draft.trim();
        if (next === stored) return;
        const methodNotes = { ...(bean.methodNotes ?? {}) };
        if (next) methodNotes[method] = next;
        else delete methodNotes[method];
        onUpdateBean({ ...bean, methodNotes });
    };

    return (
        <div className="method-notes">
            {stored && !open ? (
                <button type="button" className="method-notes__display note-line__row" onClick={() => setOpen(true)}>
                    <span className="note-line__label">As {method}</span>
                    <span className="note-line__text">{stored}</span>
                    <Icons.Edit />
                </button>
            ) : (
                <>
                    <label className="method-notes__label" htmlFor="method-notes-field">
                        How it tastes as {method}
                    </label>
                    <textarea
                        id="method-notes-field"
                        className="form-input form-input--textarea"
                        rows={2}
                        placeholder={method === 'Espresso' ? 'e.g. nutty, dense, cocoa finish' : 'e.g. fruity, jammy, bright acidity'}
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onBlur={() => { commit(); setOpen(false); }}
                    />
                </>
            )}
        </div>
    );
}
