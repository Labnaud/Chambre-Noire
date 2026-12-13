import type { FormEvent } from 'react';
import type { ShotLog, BeanProfile, Rating } from '../../types';
import type { SuggestedSettings, StartingPoint } from '../../lib/suggestions';
import type { useShotForm } from '../../hooks/useShotForm';
import type { useBeanAutocomplete } from '../../hooks/useBeanAutocomplete';
import { profileFor } from '../../lib/brew';
import BeanInput from './BeanInput';
import BrewShapeControls from './BrewShapeControls';
import BrewSettingControls from './BrewSettingControls';
import SmartBarista from './SmartBarista';
import DrinkControls from './DrinkControls';
import DoseYieldControls from './DoseYieldControls';
import ShotTimerControls from './ShotTimerControls';
import StrengthControl from './StrengthControl';
import RatingScale from './RatingScale';
import ScoreInput from './ScoreInput';
import DialInJourney from '../DialInJourney';
import TasteBlock from './TasteBlock';
import { isDialedIn } from '../../lib/beans';
import MethodNotes from './MethodNotes';

interface ShotFormProps {
    form: ReturnType<typeof useShotForm>;
    onSubmit: (e: FormEvent) => void;
    onIncrementGrind: () => void;
    onDecrementGrind: () => void;
    beans: BeanProfile[];
    hasAnyBeans: boolean;
    autocomplete: ReturnType<typeof useBeanAutocomplete>;
    favoriteShot: ShotLog | null;
    editingShot: ShotLog | null;
    onCancelEdit: () => void;
    repeatRecipe: ShotLog | null;
    onLogAgain: (recipe: ShotLog) => void;
    shots: ShotLog[];
    lastShotForBean: ShotLog | null;
    suggestion: SuggestedSettings | null;
    shotsForBean: ShotLog[];
    ratingConfig: Record<Rating, { icon: () => React.JSX.Element; colorClass: string }>;
    ratingColors: Record<Rating, string>;
    onApplySuggestion: () => void;
    onApplyStartingPoint: (point: StartingPoint) => void;
    onUpdateBean: (bean: BeanProfile) => void;
    onFinishBag: (bean: BeanProfile) => void;
}

export default function ShotForm({
    form,
    onSubmit,
    onIncrementGrind,
    onDecrementGrind,
    beans,
    hasAnyBeans,
    autocomplete,
    favoriteShot,
    editingShot,
    onCancelEdit,
    repeatRecipe,
    onLogAgain,
    shots,
    lastShotForBean,
    suggestion,
    shotsForBean,
    ratingConfig,
    ratingColors,
    onApplySuggestion,
    onApplyStartingPoint,
    onUpdateBean,
    onFinishBag,
}: ShotFormProps) {
    // The roaster's own description of the bean in the form, matched the same
    // way Smart Barista matches it.
    const beanKey = form.beanName.trim().toLowerCase();
    const beanProfile = beanKey ? beans.find(b => b.name.toLowerCase() === beanKey) : undefined;
    const roasterNotes = beanProfile?.flavorNotes;

    return (
        <form className="shot-form" onSubmit={onSubmit}>
            <BeanInput
                beanName={form.beanName}
                setBeanName={form.setBeanName}
                autocomplete={autocomplete}
                hasAnyBeans={hasAnyBeans}
                beans={beans}
                favoriteShot={favoriteShot}
            />

            <BrewShapeControls
                method={form.method}
                setMethod={form.setMethod}
                pourPattern={form.pourPattern}
                setPourPattern={form.setPourPattern}
                iced={form.iced}
                setIced={form.setIced}
                iceGrams={form.iceGrams}
                setIceGrams={form.setIceGrams}
                basket={form.basket}
                setBasket={form.setBasket}
            />

            <SmartBarista
                onFinishBag={onFinishBag}
                beanName={form.beanName}
                method={form.method}
                beans={beans}
                shots={shots}
                lastShot={lastShotForBean}
                suggestion={suggestion}
                ratingConfig={ratingConfig}
                ratingColors={ratingColors}
                onApply={onApplySuggestion}
                onApplyStartingPoint={onApplyStartingPoint}
            repeatRecipe={repeatRecipe}
                onLogAgain={() => repeatRecipe && onLogAgain(repeatRecipe)}
                />

            <BrewSettingControls
                method={form.method}
                grindSize={form.grindSize}
                setGrindSize={form.setGrindSize}
                waterTempC={form.waterTempC}
                setWaterTempC={form.setWaterTempC}
                onIncrementGrind={onIncrementGrind}
                onDecrementGrind={onDecrementGrind}
            />

            {/* Dose, yield and time are the three numbers you read off the scale
                in one go, so they share a row. */}
            <div className="brew-numbers">
                <DoseYieldControls
                    doseIn={form.doseIn}
                    setDoseIn={form.setDoseIn}
                    doseOut={form.doseOut}
                    setDoseOut={form.setDoseOut}
                    method={form.method}
                />

                <ShotTimerControls
                    manualTimerValue={form.manualTimerValue}
                    setManualTimerValue={form.setManualTimerValue}
                    method={form.method}
                />
            </div>

            <DrinkControls
                show={form.showDrink}
                setShow={form.setShowDrink}
                drink={form.drink}
                setDrink={form.setDrink}
                milkType={form.milkType}
                setMilkType={form.setMilkType}
                milkMl={form.milkMl}
                setMilkMl={form.setMilkMl}
                milkTempC={form.milkTempC}
                setMilkTempC={form.setMilkTempC}
                waterMl={form.waterMl}
                setWaterMl={form.setWaterMl}
                supported={profileFor(form.method).supportsDrink}
            />

            <TasteBlock rated={form.rated} setRated={form.setRated}>
                <StrengthControl
                    strength={form.strength}
                    setStrength={form.setStrength}
                />

                <RatingScale
                    ratingIndex={form.ratingIndex}
                    onChange={form.setRatingIndex}
                />

                <ScoreInput
                    score={form.score}
                    setScore={form.setScore}
                />
                <div className="form-group">
                    {/* What the roaster claims sits on the heading's own line,
                        directly above where you record what you actually got.
                        These used to be about one and a half phone screens
                        apart, which made comparing them a memory exercise. Kept
                        visibly theirs, never prefilled into the field, so their
                        words cannot become yours by default. */}
                    <div className="notes-head">
                        <label className="form-label" htmlFor="shot-notes">Notes</label>
                        {roasterNotes && (
                            <details className="note-line">
                                <summary>
                                    <span className="note-line__label">Roaster</span>
                                    <span className="note-line__text">{roasterNotes}</span>
                                </summary>
                                <p className="note-line__full">{roasterNotes}</p>
                            </details>
                        )}
                    </div>

                    {/* How the bean tastes on this method, and the reason not to
                        write one yet if the pairing is not dialled in. It belongs
                        beside the other two notes rather than in Smart Barista,
                        which answers what to brew next. */}
                    <MethodNotes
                        key={`${beanProfile?.id ?? 'none'}:${form.method}`}
                        bean={beanProfile}
                        beanName={form.beanName}
                        method={form.method}
                        dialedIn={isDialedIn(form.beanName, shots, form.method)}
                        onUpdateBean={onUpdateBean}
                    />
                    <textarea
                        id="shot-notes"
                        className="form-input form-input--textarea"
                        rows={2}
                        placeholder="e.g. Blackcurrant, syrupy, long finish"
                        value={form.notes}
                        onChange={(e) => form.setNotes(e.target.value)}
                    />
                </div>
            </TasteBlock>

            <div className="form-actions">
                <button type="submit" className={editingShot ? 'btn-submit btn-submit--edit' : 'btn-submit'}>
                    {editingShot ? 'Update Shot' : 'Log Shot'}
                </button>
                {editingShot ? (
                    <button
                        type="button"
                        className="btn-cancel"
                        onClick={onCancelEdit}
                    >
                        Cancel Edit
                    </button>
                ) : null}
            </div>

            <DialInJourney
                shotsForBean={shotsForBean}
                ratingConfig={ratingConfig}
                ratingColors={ratingColors}
            />
        </form>
    );
}
