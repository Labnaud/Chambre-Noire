import { useState } from 'react';
import type { BeanProfile, BrewMethod, ProcessMethod, RoastLevel, Repurchase, ShotLog } from '../../types';
import { PROCESS_METHODS, ROAST_LEVELS, REPURCHASE_OPTIONS } from '../../constants';
import { generateId } from '../../lib/format';
import { getDaysSinceRoast, getFreshnessStatus, repurchaseLabel } from '../../lib/beans';
import { getBeanInventory } from '../../lib/inventory';
import { getBestDialIn, getDialInProgression } from '../../lib/dialIn';
import { useFocusTrap } from '../../hooks';
import DialInSparkline from '../DialInSparkline';
import Icons from '../Icons';
import DecafBadge from '../DecafBadge';

interface BeanLibraryModalProps {
    open: boolean;
    beans: BeanProfile[];
    shots: ShotLog[];
    /** The method selected in the shot form; dial-in figures are shown for it. */
    method: BrewMethod;
    onAdd: (bean: BeanProfile) => void;
    onUpdate: (bean: BeanProfile) => void;
    onDelete: (id: string) => void;
    onToggleActive: (id: string) => void;
    onFinishBag: (bean: BeanProfile) => void;
    onApplyDialIn: (shot: ShotLog) => void;
    onClose: () => void;
}

export default function BeanLibraryModal({
    open,
    beans,
    shots,
    method,
    onAdd,
    onUpdate,
    onDelete,
    onToggleActive,
    onFinishBag,
    onApplyDialIn,
    onClose,
}: BeanLibraryModalProps) {
    const [name, setName] = useState('');
    const [roaster, setRoaster] = useState('');
    const [origin, setOrigin] = useState('');
    const [variety, setVariety] = useState('');
    const [repurchase, setRepurchase] = useState<Repurchase | ''>('');
    const [roastLevel, setRoastLevel] = useState<RoastLevel>('Medium');
    const [process, setProcess] = useState<ProcessMethod>('Washed');
    const [roastDate, setRoastDate] = useState('');
    const [flavorNotes, setFlavorNotes] = useState('');
    const [bagSize, setBagSize] = useState('');
    const [unloggedGrams, setUnloggedGrams] = useState('');
    const [isDecaf, setIsDecaf] = useState(false);
    const [pricePaid, setPricePaid] = useState('');
    const [editing, setEditing] = useState<BeanProfile | null>(null);
    // The list and the form are two screens, not two columns: on a phone the
    // side-by-side layout stacked into one long scroll with the form on top, so
    // browsing your beans meant scrolling past an empty form every time.
    const [view, setView] = useState<'list' | 'form'>('list');
    const modalRef = useFocusTrap<HTMLDivElement>();

    if (!open) return null;

    // Beans in rotation first, then most recently added, so what you are
    // drinking sits at the top and old bags fall to the bottom.
    const sortedBeans = [...beans].sort((a, b) => {
        if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
        return b.createdAt.getTime() - a.createdAt.getTime();
    });

    const reset = () => {
        setName('');
        setRoaster('');
        setOrigin('');
        setVariety('');
        setRepurchase('');
        setRoastLevel('Medium');
        setProcess('Washed');
        setRoastDate('');
        setFlavorNotes('');
        setBagSize('');
        setUnloggedGrams('');
        setIsDecaf(false);
        setPricePaid('');
        setEditing(null);
        setView('list');
    };

    const startAdd = () => {
        reset();
        setView('form');
    };

    const startEdit = (bean: BeanProfile) => {
        setView('form');
        setEditing(bean);
        setName(bean.name);
        setRoaster(bean.roaster ?? '');
        setOrigin(bean.origin ?? '');
        setVariety(bean.variety ?? '');
        setRepurchase(bean.repurchase ?? '');
        setRoastLevel(bean.roastLevel ?? 'Medium');
        setProcess(bean.processMethod ?? 'Washed');
        setRoastDate(bean.roastDate ?? '');
        setFlavorNotes(bean.flavorNotes ?? '');
        setBagSize(bean.bagSizeGrams?.toString() ?? '');
        setUnloggedGrams(bean.unloggedGrams?.toString() ?? '');
        setIsDecaf(bean.isDecaf === true);
        setPricePaid(bean.pricePaid?.toString() ?? '');
    };

    const save = () => {
        if (!name.trim()) return;
        const inventory = {
            bagSizeGrams: bagSize ? parseFloat(bagSize) : undefined,
            unloggedGrams: unloggedGrams ? parseFloat(unloggedGrams) : undefined,
            isDecaf: isDecaf || undefined,
            pricePaid: pricePaid ? parseFloat(pricePaid) : undefined,
        };
        if (editing) {
            onUpdate({
                ...editing,
                name: name.trim(),
                roaster: roaster.trim() || undefined,
                origin: origin.trim() || undefined,
                variety: variety.trim() || undefined,
                repurchase: repurchase || undefined,
                roastLevel,
                processMethod: process,
                roastDate: roastDate || undefined,
                flavorNotes: flavorNotes.trim() || undefined,
                ...inventory,
            });
        } else {
            onAdd({
                id: generateId(),
                name: name.trim(),
                roaster: roaster.trim() || undefined,
                origin: origin.trim() || undefined,
                variety: variety.trim() || undefined,
                repurchase: repurchase || undefined,
                roastLevel,
                processMethod: process,
                roastDate: roastDate || undefined,
                flavorNotes: flavorNotes.trim() || undefined,
                ...inventory,
                isActive: true,
                createdAt: new Date(),
            });
        }
        reset();
    };

    const handleDelete = (id: string) => {
        onDelete(id);
        if (editing?.id === id) reset();
    };

    const handleClose = () => {
        reset();
        onClose();
    };

    return (
        <div className="modal-overlay" onClick={handleClose}>
            <div
                ref={modalRef}
                className="modal modal--large"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="bean-library-title"
            >
                <div className="modal__header">
                    <h3 id="bean-library-title">
                        <Icons.Bean /> {view === 'list' ? 'Bean Library' : editing ? 'Edit Bean' : 'Add New Bean'}
                    </h3>
                    <button className="modal__close" aria-label="Close" onClick={handleClose}>
                        <Icons.X />
                    </button>
                </div>
                <div className="modal__body">
                    {view === 'form' ? (
                        <div className="bean-form">
                            <div className="form-group">
                                <label className="form-label" htmlFor="bean-name">Bean Name *</label>
                                <input
                                    id="bean-name"
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. Ethiopian Yirgacheffe"
                                    value={name}
                                    onChange={(e) => setName(e.target.value)}
                                />
                                {/* Directly under the name, because that is what it
                                    qualifies. */}
                                <label className="bean-form__check" htmlFor="bean-decaf">
                                    <input
                                        id="bean-decaf"
                                        type="checkbox"
                                        checked={isDecaf}
                                        onChange={(e) => setIsDecaf(e.target.checked)}
                                    />
                                    <span>Decaffeinated</span>
                                </label>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-roaster">Roaster</label>
                                    <input
                                        id="bean-roaster"
                                        type="text"
                                        className="form-input"
                                        placeholder="e.g. Counter Culture"
                                        value={roaster}
                                        onChange={(e) => setRoaster(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-origin">Origin</label>
                                    <input
                                        id="bean-origin"
                                        type="text"
                                        className="form-input"
                                        placeholder="e.g. Ethiopia"
                                        value={origin}
                                        onChange={(e) => setOrigin(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-roast-level">Roast Level</label>
                                    <div className="select-wrap">
                                        <select
                                            id="bean-roast-level"
                                            className="form-select"
                                            value={roastLevel}
                                            onChange={(e) => setRoastLevel(e.target.value as RoastLevel)}
                                        >
                                            {ROAST_LEVELS.map((level) => (
                                                <option key={level} value={level}>{level}</option>
                                            ))}
                                        </select>
                                        <Icons.ChevronDown />
                                    </div>
                                </div>
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-process">Process</label>
                                    <div className="select-wrap">
                                        <select
                                            id="bean-process"
                                            className="form-select"
                                            value={process}
                                            onChange={(e) => setProcess(e.target.value as ProcessMethod)}
                                        >
                                            {PROCESS_METHODS.map((method) => (
                                                <option key={method} value={method}>{method}</option>
                                            ))}
                                        </select>
                                        <Icons.ChevronDown />
                                    </div>
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-variety">Variety</label>
                                    <input
                                        id="bean-variety"
                                        type="text"
                                        className="form-input"
                                        placeholder="e.g. Caturra, Bourbon"
                                        value={variety}
                                        onChange={(e) => setVariety(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-repurchase">Buy again?</label>
                                    <div className="select-wrap">
                                        <select
                                            id="bean-repurchase"
                                            className="form-select"
                                            value={repurchase}
                                            onChange={(e) => setRepurchase(e.target.value as Repurchase | '')}
                                        >
                                            <option value="">Not decided</option>
                                            {REPURCHASE_OPTIONS.map((r) => (
                                                <option key={r} value={r}>{repurchaseLabel(r)}</option>
                                            ))}
                                        </select>
                                        <Icons.ChevronDown />
                                    </div>
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label" htmlFor="bean-roast-date">Roast Date</label>
                                <input
                                    id="bean-roast-date"
                                    type="date"
                                    className="form-input"
                                    value={roastDate}
                                    onChange={(e) => setRoastDate(e.target.value)}
                                />
                            </div>
                            <div className="form-group">
                                <label className="form-label" htmlFor="bean-flavor-notes">Roaster&apos;s Notes</label>
                                <input
                                    id="bean-flavor-notes"
                                    type="text"
                                    className="form-input"
                                    placeholder="e.g. Blueberry, Chocolate, Citrus"
                                    value={flavorNotes}
                                    onChange={(e) => setFlavorNotes(e.target.value)}
                                />
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-bag-size">Bag Size (g)</label>
                                    <input
                                        id="bean-bag-size"
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="1"
                                        className="form-input"
                                        placeholder="e.g. 250"
                                        value={bagSize}
                                        onChange={(e) => setBagSize(e.target.value)}
                                    />
                                </div>
                                <div className="form-group">
                                    <label className="form-label" htmlFor="bean-price">Price Paid</label>
                                    <input
                                        id="bean-price"
                                        type="number"
                                        inputMode="decimal"
                                        min="0"
                                        step="0.01"
                                        className="form-input"
                                        placeholder="e.g. 18.00"
                                        value={pricePaid}
                                        onChange={(e) => setPricePaid(e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="form-group">
                                <label className="form-label" htmlFor="bean-unlogged">Drunk without logging (g)</label>
                                <input
                                    id="bean-unlogged"
                                    type="number"
                                    inputMode="decimal"
                                    min="0"
                                    step="1"
                                    className="form-input"
                                    placeholder="e.g. 210"
                                    value={unloggedGrams}
                                    onChange={(e) => setUnloggedGrams(e.target.value)}
                                />
                                <p className="form-hint">
                                    The rest of the bag, once it was dialled in and there was
                                    nothing left to learn from logging each brew. Counts toward
                                    the bag and your totals without inventing brews.
                                </p>
                            </div>
                            <div className="bean-form__actions">
                                <button className="btn-cancel" onClick={reset}>Cancel</button>
                                <button
                                    className="btn-submit"
                                    onClick={save}
                                    disabled={!name.trim()}
                                >
                                    {editing ? 'Update Bean' : 'Add Bean'}
                                </button>
                            </div>
                        </div>

                    ) : (
                        <div className="bean-list">
                            <div className="bean-list__head">
                                <h4>Your Beans ({beans.length})</h4>
                                <button type="button" className="bean-list__add" onClick={startAdd}>
                                    <Icons.Plus /> Add bean
                                </button>
                            </div>
                            {beans.length > 0 ? (
                                <div className="bean-list__items">
                                    {sortedBeans.map((bean) => {
                                        const days = getDaysSinceRoast(bean.roastDate);
                                        const freshness = getFreshnessStatus(days);
                                        const inventory = getBeanInventory(bean, shots);
                                        const bestDialIn = getBestDialIn(bean.name, shots, method);
                                        const progression = getDialInProgression(bean.name, shots, 12, method);
                                        return (
                                            <div
                                                key={bean.id}
                                                className={`bean-card ${!bean.isActive ? 'bean-card--inactive' : ''}`}
                                            >
                                                <div className="bean-card__main">
                                                    <div className="bean-card__name">{bean.name}{bean.isDecaf && <> <DecafBadge /></>}</div>
                                                    <div className="bean-card__meta">
                                                        {bean.roaster && <span>{bean.roaster}</span>}
                                                        {bean.origin && <span>{bean.origin}</span>}
                                                        {bean.roastLevel && <span>{bean.roastLevel}</span>}
                                                        {bean.processMethod && <span>{bean.processMethod}</span>}
                                                    </div>
                                                    {bean.variety && (
                                                        <div className="bean-card__meta bean-card__meta--variety">
                                                            {bean.variety}
                                                        </div>
                                                    )}
                                                    {bean.repurchase && (
                                                        <span className={`bean-card__repurchase bean-card__repurchase--${bean.repurchase.toLowerCase()}`}>
                                                            {bean.repurchase === 'Yes' ? 'Buy again' : bean.repurchase === 'No' ? "Won't rebuy" : 'Maybe rebuy'}
                                                        </span>
                                                    )}
                                                    {bean.flavorNotes && (
                                                        <div className="bean-card__notes">
                                                            <span className="bean-card__notes-label">Roaster</span>
                                                            {bean.flavorNotes}
                                                        </div>
                                                    )}
                                                    {bean.methodNotes?.[method] && (
                                                        <div className="bean-card__notes">
                                                            <span className="bean-card__notes-label">As {method}</span>
                                                            {bean.methodNotes[method]}
                                                        </div>
                                                    )}
                                                    {bean.roastDate && (
                                                        <div
                                                            className="bean-card__freshness"
                                                            style={{ color: freshness.color }}
                                                        >
                                                            <Icons.Calendar />
                                                            {days} days • {freshness.label}
                                                        </div>
                                                    )}
                                                    {inventory && (
                                                        <div className={`bean-card__inventory ${inventory.isEmpty ? 'bean-card__inventory--empty' : inventory.isLow ? 'bean-card__inventory--low' : ''}`}>
                                                            <Icons.Scale />
                                                            {inventory.isEmpty
                                                                ? 'Bag empty'
                                                                : `${inventory.gramsLeft}g left • ~${inventory.shotsLeft} shots`}
                                                            {inventory.costPerShot != null && ` • ${inventory.costPerShot.toFixed(2)}/shot`}
                                                        </div>
                                                    )}
                                                    {(bestDialIn || progression.length > 1) && (
                                                        <div className="bean-card__dialin">
                                                            {progression.length > 1 && <DialInSparkline points={progression} />}
                                                            {bestDialIn && (
                                                                <div className="bean-card__best">
                                                                    <div className="bean-card__best-info">
                                                                        <span className="bean-card__best-label">Best {method} dial-in</span>
                                                                        <span className="bean-card__best-settings">
                                                                            Grind {bestDialIn.grindSize}
                                                                            {bestDialIn.method === 'Espresso' ? ` • ${bestDialIn.basket}` : ''}
                                                                            {bestDialIn.pourPattern ? ` • ${bestDialIn.pourPattern}` : ''}
                                                                            {bestDialIn.waterTempC !== undefined ? ` • ${bestDialIn.waterTempC} °C` : ''}
                                                                        </span>
                                                                    </div>
                                                                    <button
                                                                        type="button"
                                                                        className="bean-card__best-use"
                                                                        onClick={() => onApplyDialIn(bestDialIn)}
                                                                        title="Load this dial-in into the shot form"
                                                                    >
                                                                        Use
                                                                    </button>
                                                                </div>
                                                            )}
                                                        </div>
                                                    )}
                                                </div>
                                                <div className="bean-card__actions">
                                                    <button
                                                        className="bean-card__edit"
                                                        onClick={() => startEdit(bean)}
                                                        title={`Edit ${bean.name}`}
                                                        aria-label={`Edit ${bean.name}`}
                                                    >
                                                        <Icons.Edit />
                                                    </button>
                                                    <button
                                                        className={`bean-card__toggle ${bean.isActive ? 'bean-card__toggle--active' : ''}`}
                                                        onClick={() => onToggleActive(bean.id)}
                                                        title={bean.isActive ? 'In rotation. Click to set inactive.' : 'Inactive. Click to set active.'}
                                                        aria-label={bean.isActive ? 'Mark as inactive' : 'Mark as active'}
                                                        aria-pressed={bean.isActive}
                                                    >
                                                        {bean.isActive ? <><Icons.Check /> Active</> : 'Inactive'}
                                                    </button>
                                                    {bean.isActive && (
                                                        <button
                                                            className="bean-card__finish"
                                                            onClick={() => onFinishBag(bean)}
                                                            title="Bag finished: count what was left and mark the bean inactive"
                                                        >
                                                            Bag finished
                                                        </button>
                                                    )}
                                                    <button
                                                        className="bean-card__delete"
                                                        onClick={() => handleDelete(bean.id)}
                                                        title="Delete bean"
                                                        aria-label="Delete bean"
                                                    >
                                                        <Icons.Trash />
                                                    </button>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="empty-state empty-state--small">
                                    <Icons.Bean />
                                    <p>No beans yet. Tap <strong>Add bean</strong> to add your first.</p>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
