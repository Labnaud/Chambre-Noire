import { useState } from 'react';
import type { ShotLog, FavoritesMap, Rating, Strength } from '../../types';
import { filterShots } from '../../lib/shots';
import { useFocusTrap } from '../../hooks';
import Icons from '../Icons';
import ShotDetailView from '../ShotDetailView';
import ShotHistoryRow from '../ShotHistoryRow';

interface HistoryModalProps {
    open: boolean;
    shots: ShotLog[];
    sortedShots: ShotLog[];
    hiddenBeans: Set<string>;
    favorites: FavoritesMap;
    isDecaf: (beanName: string) => boolean;
    beanFilter: string;
    setBeanFilter: (v: string) => void;
    notesSearch: string;
    setNotesSearch: (v: string) => void;
    use24Hour: boolean;
    ratingConfig: Record<Rating, { icon: () => React.JSX.Element; colorClass: string }>;
    compareShots: [string | null, string | null];
    onClose: () => void;
    onSelectShot: (shot: ShotLog) => void;
    onToggleFavorite: (shot: ShotLog) => void;
    onToggleCompare: (id: string) => void;
    onEditShot: (shot: ShotLog) => void;
    onDuplicateShot: (shot: ShotLog) => void;
    onDeleteShot: (id: string) => void;
    onRate: (id: string, rating: Rating) => void;
    onSetStrength: (id: string, strength: Strength) => void;
    onSetScore: (id: string, score: number) => void;
}

export default function HistoryModal({
    open,
    shots,
    sortedShots,
    hiddenBeans,
    favorites,
    isDecaf,
    beanFilter,
    setBeanFilter,
    notesSearch,
    setNotesSearch,
    use24Hour,
    ratingConfig,
    compareShots,
    onClose,
    onSelectShot,
    onToggleFavorite,
    onToggleCompare,
    onEditShot,
    onDuplicateShot,
    onDeleteShot,
    onRate,
    onSetStrength,
    onSetScore,
}: HistoryModalProps) {
    const [previewShot, setPreviewShot] = useState<ShotLog | null>(null);
    const modalRef = useFocusTrap<HTMLDivElement>();

    if (!open) return null;

    const filteredShots = filterShots(sortedShots, beanFilter, notesSearch, hiddenBeans);

    const patchPreview = (id: string, patch: Partial<ShotLog>) =>
        setPreviewShot(prev => (prev && prev.id === id ? { ...prev, ...patch } : prev));

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div
                ref={modalRef}
                className="modal modal--history"
                onClick={e => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="history-modal-title"
            >
                <div className="modal__header">
                    <h3 id="history-modal-title"><Icons.BarChart /> Shot History ({shots.length})</h3>
                    <button className="modal__close" aria-label="Close" onClick={onClose}>
                        <Icons.X />
                    </button>
                </div>
                <div className="modal__body">
                    <div className="history-modal__filters">
                        <div className="history-filter">
                            <select
                                className="history-filter__select"
                                aria-label="Filter by bean"
                                value={beanFilter}
                                onChange={(e) => setBeanFilter(e.target.value)}
                            >
                                <option value="">All Beans</option>
                                {[...new Set(shots.map(s => s.beanName))]
                                    .sort((a, b) => a.localeCompare(b))
                                    .map(bean => (
                                        <option key={bean} value={bean}>{bean}</option>
                                    ))
                                }
                            </select>
                            {beanFilter && (
                                <button
                                    className="history-filter__clear"
                                    onClick={() => setBeanFilter('')}
                                    title="Clear filter"
                                    aria-label="Clear bean filter"
                                >
                                    <span aria-hidden="true">×</span>
                                </button>
                            )}
                        </div>
                        <input
                            type="text"
                            className="history-filter__search"
                            aria-label="Search notes"
                            placeholder="Search notes..."
                            value={notesSearch}
                            onChange={(e) => setNotesSearch(e.target.value)}
                        />
                    </div>

                    <div className="history-modal__content">
                        <div className="history-modal__list">
                            {filteredShots.length > 0 ? (
                                filteredShots.map((shot) => (
                                    <ShotHistoryRow
                                        key={shot.id}
                                        shot={shot}
                                        isFavorite={favorites[shot.beanName.toLowerCase()] === shot.id}
                                        isDecaf={isDecaf(shot.beanName)}
                                        isSelected={previewShot?.id === shot.id}
                                        use24Hour={use24Hour}
                                        ratingConfig={ratingConfig}
                                        onSelect={setPreviewShot}
                                        onOpen={(s) => { onSelectShot(s); onClose(); }}
                                        onToggleFavorite={onToggleFavorite}
                                        onEdit={onEditShot}
                                        onDelete={(id) => {
                                            onDeleteShot(id);
                                            if (previewShot?.id === id) setPreviewShot(null);
                                        }}
                                    />
                                ))
                            ) : (
                                <div className="empty-state">
                                    <Icons.Clipboard />
                                    <p className="empty-state__text">
                                        {beanFilter || notesSearch ? 'No shots match your filters.' : 'No shots logged yet.'}
                                    </p>
                                </div>
                            )}
                        </div>

                        <div className="history-modal__preview">
                            {previewShot ? (
                                <>
                                    <ShotDetailView
                                        shot={previewShot}
                                        use24Hour={use24Hour}
                                        isFavorite={favorites[previewShot.beanName.toLowerCase()] === previewShot.id}
                                        /* This pane holds its own copy of the shot, so
                                           every assessment has to be mirrored into it or
                                           the prompt goes on asking a question already
                                           answered. */
                                        onRate={(id, rating) => {
                                            onRate(id, rating);
                                            patchPreview(id, { rating });
                                        }}
                                        onSetStrength={(id, strength) => {
                                            onSetStrength(id, strength);
                                            patchPreview(id, { strength });
                                        }}
                                        onSetScore={(id, score) => {
                                            onSetScore(id, score);
                                            patchPreview(id, { score });
                                        }}
                                    />

                                    <div className="history-modal__preview-actions">
                                        <button
                                            className="btn-action"
                                            onClick={() => onEditShot(previewShot)}
                                            title="Edit shot details"
                                        >
                                            <Icons.Edit /> Edit
                                        </button>
                                        <button
                                            className={`btn-action ${compareShots.includes(previewShot.id) ? 'btn-action--active' : ''}`}
                                            onClick={() => onToggleCompare(previewShot.id)}
                                        >
                                            <Icons.BarChart /> {compareShots.includes(previewShot.id) ? 'In Compare' : 'Add to Compare'}
                                        </button>
                                        <button
                                            className="btn-action btn-action--primary"
                                            onClick={() => onDuplicateShot(previewShot)}
                                            title="Copy settings to form"
                                        >
                                            <Icons.Copy /> Brew Again
                                        </button>
                                    </div>
                                </>
                            ) : (
                                <div className="history-modal__preview-empty">
                                    <Icons.Coffee />
                                    <p>Select a shot to preview details</p>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
