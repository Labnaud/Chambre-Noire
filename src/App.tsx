import { useState, useRef, useEffect, lazy, Suspense } from 'react';
import type { FormEvent } from 'react';
import type { ShotLog, Rating, Strength, BeanProfile, FavoritesMap, MaintenanceEvent, CaffeineEntry } from './types';
import { generateId } from './lib/format';
import { LAST_BACKUP_KEY, backupState, shouldNudge, nudgeMessage } from './lib/backupReminder';
import { getLogMessage } from './lib/milestones';
import { getSuggestedSettings } from './lib/suggestions';
import type { StartingPoint } from './lib/suggestions';
import { getMaintenanceAlerts } from './lib/maintenance';
import { RATINGS, RATING_COLORS, BALANCED_RATING_INDEX, GRIND_MIN, GRIND_MAX, STRENGTHS } from './constants';
import { useToast, useConfirm, useShots, useBeans, useFavorites, useTheme, useShotForm, useKeyboardShortcuts, useBeanAutocomplete, useMaintenance, useScrollLock, useIntake, useCaffeinePrefs, useCaffeineExclusions } from './hooks';
import Icons from './components/Icons';
import Header from './components/Header';
import ShotForm from './components/ShotForm/ShotForm';
import ConfirmDialog from './components/modals/ConfirmDialog';
import ShotDetailModal from './components/modals/ShotDetailModal';
import TastingNotesModal from './components/modals/TastingNotesModal';
import FinishBagModal from './components/modals/FinishBagModal';
import { finishBag, gramsLeftInBag } from './lib/inventory';
import { buildJSONBackup, buildCSV, downloadFile, parseImportFile } from './lib/dataIO';
import type { ImportResult } from './lib/dataIO';
import Toast from './components/Toast';
import ShotHistory from './components/ShotHistory';
import ShotComparison from './components/ShotComparison';
import { RATING_COLOR_CLASS } from './lib/ratings';
import { saveStorageValue } from './lib/storage';
import { getRecentShotsForBean } from './lib/shots';
import { activeShots, inactiveBeanNames, decafLookup, sweetSpotPrompt } from './lib/beans';
import { profileFor } from './lib/brew';
import type { BrewMethod } from './types';

const BeanLibraryModal = lazy(() => import('./components/modals/BeanLibraryModal'));
const BrewGuideModal = lazy(() => import('./components/modals/BrewGuideModal'));
const StatsModal = lazy(() => import('./components/modals/StatsModal'));
const CaffeineModal = lazy(() => import('./components/modals/CaffeineModal'));
const HistoryModal = lazy(() => import('./components/modals/HistoryModal'));
const SettingsModal = lazy(() => import('./components/modals/SettingsModal'));

const RATING_CONFIG: Record<Rating, { icon: () => React.JSX.Element; colorClass: string }> = {
  'Very Sour': { icon: Icons.DoubleChevronLeft, colorClass: RATING_COLOR_CLASS['Very Sour'] },
  'Sour': { icon: Icons.Citrus, colorClass: RATING_COLOR_CLASS.Sour },
  'Balanced': { icon: Icons.Sparkles, colorClass: RATING_COLOR_CLASS.Balanced },
  'Bitter': { icon: Icons.Flame, colorClass: RATING_COLOR_CLASS.Bitter },
  'Very Bitter': { icon: Icons.DoubleChevronRight, colorClass: RATING_COLOR_CLASS['Very Bitter'] },
};

function App() {
  const form = useShotForm();

  const [selectedShot, setSelectedShot] = useState<ShotLog | null>(null);
  const [editingShot, setEditingShot] = useState<ShotLog | null>(null);
  const [showBeanLibrary, setShowBeanLibrary] = useState(false);
  const [showStats, setShowStats] = useState(false);
  const [showBrewGuide, setShowBrewGuide] = useState(false);
  const [importStatus, setImportStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [importBackup, setImportBackup] = useState<{
    shots: ShotLog[];
    beans: BeanProfile[];
    favorites: FavoritesMap;
    maintenance: MaintenanceEvent[];
    intake: CaffeineEntry[];
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showCaffeine, setShowCaffeine] = useState(false);
  const [sweetSpot, setSweetSpot] = useState<{
    bean: BeanProfile | undefined; beanName: string; method: BrewMethod;
    askNotes: boolean; askRepurchase: boolean;
  } | null>(null);
  const [beanFilter, setBeanFilter] = useState<string>('');
  const [notesSearch, setNotesSearch] = useState<string>('');
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [compareShots, setCompareShots] = useState<[string | null, string | null]>([null, null]);

  const { confirmDialog, showConfirm, closeConfirm } = useConfirm();
  const [finishingBean, setFinishingBean] = useState<BeanProfile | null>(null);
  const { toast, showToast, hideToast } = useToast(3000);
  const { shots, addShot, updateShot, deleteShot, replaceAll: setShots } = useShots();
  const { beans, addBean, updateBean, deleteBean, toggleActive, replaceAll: setBeans } = useBeans();
  const { favorites, toggleFavorite, replaceAll: setFavorites } = useFavorites();
  const { theme, setTheme, use24Hour, setUse24Hour, cycleTheme } = useTheme();
  const { events: maintenanceEvents, recordCleaning, recordDescaling, lastEventFor: lastMaintenanceFor, replaceAll: setMaintenance } = useMaintenance();
  const { entries: intake, addEntry: addIntake, updateEntry: updateIntake, deleteEntry: deleteIntake, replaceAll: setIntake } = useIntake();
  const { prefs: caffeinePrefs, setPref: setCaffeinePref } = useCaffeinePrefs();
  const { excluded: excludedShots, exclude: excludeShot, restore: restoreShot, replaceAll: setExcludedShots } = useCaffeineExclusions();

  const autocomplete = useBeanAutocomplete(beans, shots);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [justLoggedId, setJustLoggedId] = useState<string | null>(null);

  useEffect(() => {
    if (!justLoggedId) return;
    const t = setTimeout(() => setJustLoggedId(null), 1600);
    return () => clearTimeout(t);
  }, [justLoggedId]);

  const [showShortcuts, setShowShortcuts] = useState(() => {
    const stored = localStorage.getItem('chambre-noire-show-shortcuts');
    return stored === null ? false : stored === 'true';
  });

  useEffect(() => {
    const onStorageError = () =>
      showToast('Storage full. Your latest change was not saved. Export a backup.', 'error');
    window.addEventListener('chambre-noire:storage-error', onStorageError);
    return () => window.removeEventListener('chambre-noire:storage-error', onStorageError);
  }, [showToast]);

  const rating = RATINGS[form.ratingIndex];

  const anyModalOpen =
    showBrewGuide || showBeanLibrary || showStats || showCaffeine
    || showSettings || showHistoryModal || selectedShot !== null
    || confirmDialog !== null || sweetSpot !== null || finishingBean !== null;
  useScrollLock(anyModalOpen);

  useKeyboardShortcuts({
    canSubmit: () =>
      !showBrewGuide && !showBeanLibrary && !showStats && !showCaffeine
      && !showSettings && !selectedShot
      && form.beanName.trim() !== '',
    onSubmit: () => {
      const f = document.querySelector('.shot-form') as HTMLFormElement | null;
      f?.requestSubmit();
    },
    onCycleTheme: cycleTheme,
    onToggleBeanLibrary: () => setShowBeanLibrary(prev => !prev),
    onEscape: () => {
      if (sweetSpot) setSweetSpot(null);
      else if (finishingBean) setFinishingBean(null);
      else if (confirmDialog) closeConfirm();
      else if (selectedShot) setSelectedShot(null);
      else if (showHistoryModal) setShowHistoryModal(false);
      else if (showBeanLibrary) setShowBeanLibrary(false);
      else if (showBrewGuide) setShowBrewGuide(false);
      else if (showStats) setShowStats(false);
      else if (showCaffeine) setShowCaffeine(false);
      else if (showSettings) setShowSettings(false);
    },
  });

  const currentBeanKey = form.beanName.trim().toLowerCase();
  const favoriteId = favorites[currentBeanKey];
  const favoriteShot = favoriteId ? shots.find(s => s.id === favoriteId) : null;

  // Scoped to the selected method so V60 advice never comes from espresso history.
  const shotsForBean = getRecentShotsForBean(shots, form.beanName, 5, form.method);
  const lastShotForBean = shotsForBean[0] ?? null;

  const suggestedSettings = getSuggestedSettings(lastShotForBean);

  /**
   * The recipe a one-tap repeat copies. Keyed on the bean *and* method being
   * dialled in rather than on the last shot being a sweet spot: logging an
   * untasted repeat makes that shot the latest one, which would otherwise
   * withdraw the button immediately after its first use.
   *
   * A starred shot only counts for the method it was pulled on -- favourites
   * are keyed by bean name alone, so the espresso favourite must not be
   * offered as a V60 recipe.
   */
  const repeatRecipe: ShotLog | null = (() => {
    const key = form.beanName.trim().toLowerCase();
    if (!key) return null;
    if (favoriteShot && favoriteShot.method === form.method) return favoriteShot;
    // Sorted rather than taking the first match: the array is newest-first only
    // for shots this app appended, and an imported backup arrives in whatever
    // order the export had, which would otherwise pick an older sweet spot.
    const balanced = shots.filter(s =>
      s.beanName.trim().toLowerCase() === key
      && s.method === form.method
      && s.rating === 'Balanced');
    if (balanced.length === 0) return null;
    return balanced.reduce((latest, s) =>
      s.timestamp.getTime() > latest.timestamp.getTime() ? s : latest);
  })();

  // The standard starting point for a bean with no history yet. The time is
  // part of the recipe, so it loads with the rest of it.
  const applyStartingPoint = ({ doseIn, doseOut, grind, time }: StartingPoint) => {
    form.setGrindSize(grind);
    form.setDoseIn(String(doseIn));
    form.setDoseOut(String(doseOut));
    form.setManualTimerValue(String(time));
    showToast('Starting point loaded', 'success');
  };

  /**
   * Loads the recipe to brew next. With a suggestion that is the last shot plus
   * the proposed change; without one the last shot already landed in the sweet
   * spot, so the recipe to load is that shot unchanged. Previously this bailed
   * out when there was no suggestion, which made the sweet spot the one case
   * where its own settings could not be loaded.
   */
  const applySuggestedSettings = () => {
    if (!lastShotForBean) return;
    form.applyFromShot(lastShotForBean, { carryNote: false });
    if (suggestedSettings) {
      form.setGrindSize(suggestedSettings.grindSize);
      form.setWaterTempC(suggestedSettings.waterTempC);
      if (suggestedSettings.doseOut !== undefined) {
        form.setDoseOut(String(suggestedSettings.doseOut));
      }
    }
    // The time belongs to the recipe, so it loads with the rest of it.
    form.setManualTimerValue(lastShotForBean.extractionTime?.toString() ?? '');
    form.setRatingIndex(BALANCED_RATING_INDEX);
    form.setRated(true);
  };

  /**
   * Auto-load on a deliberate selection. Keyed on bean and method so it runs
   * once per choice: editing the dials afterwards cannot retrigger it, so it
   * can never overwrite a value just typed.
   */
  const autoAppliedFor = useRef<string | null>(null);
  useEffect(() => {
    if (editingShot) return;
    const key = `${form.beanName.trim().toLowerCase()}::${form.method}`;
    if (autoAppliedFor.current === key) return;
    autoAppliedFor.current = key;
    if (!lastShotForBean) return;
    applySuggestedSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.beanName, form.method, lastShotForBean, editingShot]);

  const toggleCompareShot = (id: string) => {
    setCompareShots(prev => {
      if (prev[0] === id) return [null, prev[1]];
      if (prev[1] === id) return [prev[0], null];
      if (prev[0] === null) return [id, prev[1]];
      if (prev[1] === null) return [prev[0], id];
      return [prev[1], id]; // replace oldest
    });
  };

  const shot1 = compareShots[0] ? shots.find(s => s.id === compareShots[0]) : null;
  const shot2 = compareShots[1] ? shots.find(s => s.id === compareShots[1]) : null;

  const confirmDeleteShot = (id: string) => {
    const shot = shots.find(s => s.id === id);
    if (!shot) return;

    showConfirm(
      'Delete Shot',
      `Are you sure you want to delete this shot for "${shot.beanName}"?`,
      () => {
        const beanKey = shot.beanName.toLowerCase();
        if (favorites[beanKey] === id) {
          const updated = { ...favorites };
          delete updated[beanKey];
          setFavorites(updated);
        }
        deleteShot(id);
        showToast('Shot deleted', 'info');
      }
    );
  };

  const duplicateShot = (shot: ShotLog) => {
    form.applyFromShot(shot);
    form.setRatingIndex(BALANCED_RATING_INDEX);
    form.setRated(true);
  };

  const applyBestDialIn = (shot: ShotLog) => {
    form.applyFromShot(shot, { carryNote: false });
    form.setRatingIndex(BALANCED_RATING_INDEX);
    form.setRated(true);
    setShowBeanLibrary(false);
    showToast(`Loaded best dial-in for ${shot.beanName}`, 'success');
  };

  /**
   * Logs a repeat of the bean's target recipe in one tap, for a brew that is
   * already dialled in and is being drunk rather than worked on.
   *
   * It copies the recipe's settings -- method, pour pattern, basket, grind,
   * temperature, dose, yield and time. Time counts as part of the recipe here
   * rather than as a measurement: a filter brew is poured to a schedule and its
   * drawdown is a target you brew towards, and a repeat of a dialled-in
   * espresso lands on the same time by construction. Correct it on the shot if
   * a particular brew ran long.
   *
   * It also carries the verdict: rating and strength. A repeat of a dialled-in
   * recipe is the same brew by intent, and leaving them off did real damage --
   * the new shot became the latest one for that bean, which ended the sweet-spot
   * state and made Smart Barista ask you to rate a cup you had not meant to
   * assess.
   *
   * Score and notes stay empty. Those describe how good a particular cup was
   * and what it tasted of, which is the part that genuinely varies between two
   * brews of the same recipe.
   */
  const logAgainFromRecipe = (recipe: ShotLog) => {
    addShot({
      id: generateId(),
      beanName: recipe.beanName,
      method: recipe.method,
      pourPattern: recipe.pourPattern,
      iced: recipe.iced,
      iceGrams: recipe.iceGrams,
      basket: recipe.basket,
      grindSize: recipe.grindSize,
      waterTempC: recipe.waterTempC,
      doseIn: recipe.doseIn,
      doseOut: recipe.doseOut,
      extractionTime: recipe.extractionTime,
      rating: recipe.rating,
      strength: recipe.strength,
      score: recipe.score,
      drink: recipe.drink,
      milkType: recipe.milkType,
      milkMl: recipe.milkMl,
      milkTempC: recipe.milkTempC,
      waterMl: recipe.waterMl,
      timestamp: new Date(),
    });
    showToast(`Logged ${recipe.beanName} from your target recipe`, 'success');
  };

  /**
   * Fills in part of the assessment on a shot logged before it was drunk. Taste,
   * strength and score are asked for separately here rather than as one form:
   * you are standing over a cup answering what you can, and the detail view goes
   * on asking for whatever is still missing.
   */
  const assessShot = (shotId: string, patch: Partial<Pick<ShotLog, 'rating' | 'strength' | 'score'>>, note: string) => {
    const shot = shots.find(s => s.id === shotId);
    if (!shot) return;
    updateShot({ ...shot, ...patch });
    setSelectedShot(prev => (prev && prev.id === shotId ? { ...prev, ...patch } : prev));
    showToast(note, 'success');
  };

  /**
   * A brew landed on Balanced: ask for the method's tasting note if it has
   * none, and whether to buy the bean again if that is still open. Called from
   * logging and from rating in the history alike, since a shot logged before it
   * was drunk reaches its sweet spot only when it is rated later.
   */
  const promptSweetSpot = (beanName: string, method: BrewMethod) => {
    const key = beanName.toLowerCase();
    const bean = beans.find(b => b.name.toLowerCase() === key);
    const ask = sweetSpotPrompt(bean, method);
    // The bean does not need to be in the library yet: typing a name into
    // the form is the normal flow, and saving the answers creates the bean.
    if (ask) setSweetSpot({ bean, beanName, method, ...ask });
  };

  const rateShot = (shotId: string, rating: Rating) => {
    const shot = shots.find(s => s.id === shotId);
    assessShot(shotId, { rating }, `Rated ${rating}`);
    if (shot && rating === 'Balanced' && shot.rating !== 'Balanced') {
      promptSweetSpot(shot.beanName, shot.method);
    }
  };

  const setShotStrength = (shotId: string, strength: Strength) =>
    assessShot(shotId, { strength }, `Strength: ${STRENGTHS.find(s => s.value === strength)?.label ?? strength}`);

  const setShotScore = (shotId: string, score: number) =>
    assessShot(shotId, { score }, `Scored ${score}`);

  // Shared by logging and editing, so an edit cannot silently keep the old time.
  const readExtractionTime = (): number | undefined => {
    const parsed = parseFloat(form.manualTimerValue);
    return parsed > 0 ? Math.round(parsed * 10) / 10 : undefined;
  };

  const openEditShot = (shot: ShotLog) => {
    form.applyFromShot(shot);
    const ratingIdx = shot.rating ? RATINGS.indexOf(shot.rating) : -1;
    form.setRated(ratingIdx >= 0);
    form.setRatingIndex(ratingIdx >= 0 ? ratingIdx : BALANCED_RATING_INDEX);
    form.setDoseIn(shot.doseIn?.toString() ?? '');
    form.setDoseOut(shot.doseOut?.toString() ?? '');
    form.setManualTimerValue(shot.extractionTime?.toString() ?? '');
    setEditingShot(shot);
    setShowHistoryModal(false);
    showToast('Editing shot - make changes and click Update Shot', 'info');
  };

  const submitShotEdits = () => {
    if (!editingShot || !form.beanName.trim()) return;

    const updated: ShotLog = {
      ...editingShot,
      beanName: form.beanName.trim(),
      method: form.method,
      pourPattern: profileFor(form.method).hasPourPattern ? form.pourPattern : undefined,
      iced: form.iced || undefined,
      iceGrams: form.iced && form.iceGrams ? parseFloat(form.iceGrams) : undefined,
      basket: form.basket,
      grindSize: form.grindSize,
      waterTempC: form.waterTempC,
      strength: form.rated ? form.strength : undefined,
      rating: form.rated ? rating : undefined,
      score: form.rated ? form.score : undefined,
      drink: form.showDrink ? form.drink : undefined,
      milkType: form.showDrink ? form.milkType : undefined,
      milkMl: form.showDrink && form.milkMl ? parseFloat(form.milkMl) : undefined,
      milkTempC: form.showDrink && form.milkTempC ? parseFloat(form.milkTempC) : undefined,
      waterMl: form.showDrink && form.waterMl ? parseFloat(form.waterMl) : undefined,
      notes: form.notes.trim() || undefined,
      doseIn: form.doseIn ? parseFloat(form.doseIn) : undefined,
      doseOut: form.doseOut ? parseFloat(form.doseOut) : undefined,
      extractionTime: readExtractionTime(),
    };

    updateShot(updated);

    const oldBeanKey = editingShot.beanName.toLowerCase();
    const newBeanKey = form.beanName.trim().toLowerCase();
    if (oldBeanKey !== newBeanKey && favorites[oldBeanKey] === editingShot.id) {
      const updatedFavorites = { ...favorites };
      delete updatedFavorites[oldBeanKey];
      updatedFavorites[newBeanKey] = editingShot.id;
      setFavorites(updatedFavorites);
    }

    setEditingShot(null);
    showToast('Shot updated', 'success');
  };

  const confirmDeleteBean = (id: string) => {
    const bean = beans.find(b => b.id === id);
    if (!bean) return;

    showConfirm(
      'Delete Bean',
      `Are you sure you want to delete "${bean.name}"?`,
      () => {
        deleteBean(id);
        showToast('Bean deleted', 'info');
      }
    );
  };

  const exportData = () => {
    const json = buildJSONBackup(shots, beans, favorites, maintenanceEvents, intake);
    const now = new Date();
    downloadFile(`chambre-noire-backup-${now.toISOString().slice(0, 10)}.json`, json, 'application/json');
    // Stamped only on a real export, so the reminder counts from the last copy
    // that actually exists somewhere.
    saveStorageValue(LAST_BACKUP_KEY, now.toISOString());
    setLastBackupAt(now.toISOString());
    showToast('Backup exported', 'success');
  };

  const [lastBackupAt, setLastBackupAt] = useState<string | null>(
    () => localStorage.getItem(LAST_BACKUP_KEY),
  );
  const isDecaf = decafLookup(beans);
  const backup = backupState(shots, lastBackupAt);
  const backupNudge = shouldNudge(backup) ? nudgeMessage(backup) : null;

  const exportToCSV = () => {
    if (shots.length === 0) {
      showToast('No shots to export', 'error');
      return;
    }
    const csv = buildCSV(shots);
    const date = new Date().toISOString().slice(0, 10);
    downloadFile(`chambre-noire-shots-${date}.csv`, csv, 'text/csv;charset=utf-8;');
    showToast(`Exported ${shots.length} shots to CSV`, 'success');
  };

  const applyResult = (data: ImportResult) => {
    setShots(data.shots);
    setBeans(data.beans);
    setFavorites(data.favorites);
    setMaintenance(data.maintenance);
    setIntake(data.intake);
  };

  const handleImport = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const previous = { shots, beans, favorites, maintenance: maintenanceEvents, intake };
      const data = await parseImportFile(file);
      applyResult(data);
      setImportBackup(previous); // enables one-click Undo import
      const skipped = data.skipped.shots + data.skipped.beans + data.skipped.maintenance + data.skipped.intake;
      let message = `Imported ${data.shots.length} shots and ${data.beans.length} beans`;
      if (skipped > 0) message += `; skipped ${skipped} unreadable ${skipped === 1 ? 'entry' : 'entries'}`;
      setImportStatus({ type: 'success', message });
    } catch (err) {
      setImportStatus({ type: 'error', message: err instanceof Error ? err.message : 'Failed to import file' });
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = ''; // allow re-selecting same file
    }
  };

  const undoImport = () => {
    if (!importBackup) return;
    setShots(importBackup.shots);
    setBeans(importBackup.beans);
    setFavorites(importBackup.favorites);
    setMaintenance(importBackup.maintenance);
    setIntake(importBackup.intake);
    setImportBackup(null);
    setImportStatus({ type: 'success', message: 'Import reverted' });
    showToast('Import reverted', 'info');
  };

  const decrementGrind = () => form.setGrindSize(Math.max(GRIND_MIN, form.grindSize - 1));
  const incrementGrind = () => form.setGrindSize(Math.min(GRIND_MAX, form.grindSize + 1));

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.beanName.trim()) return;

    if (editingShot) {
      submitShotEdits();
      form.reset();
      autocomplete.closeSuggestions();
      return;
    }

    const newShot: ShotLog = {
      id: generateId(),
      beanName: form.beanName.trim(),
      method: form.method,
      pourPattern: profileFor(form.method).hasPourPattern ? form.pourPattern : undefined,
      iced: form.iced || undefined,
      iceGrams: form.iced && form.iceGrams ? parseFloat(form.iceGrams) : undefined,
      basket: form.basket,
      grindSize: form.grindSize,
      waterTempC: form.waterTempC,
      strength: form.rated ? form.strength : undefined,
      rating: form.rated ? rating : undefined,
      score: form.rated ? form.score : undefined,
      drink: form.showDrink ? form.drink : undefined,
      milkType: form.showDrink ? form.milkType : undefined,
      milkMl: form.showDrink && form.milkMl ? parseFloat(form.milkMl) : undefined,
      milkTempC: form.showDrink && form.milkTempC ? parseFloat(form.milkTempC) : undefined,
      waterMl: form.showDrink && form.waterMl ? parseFloat(form.waterMl) : undefined,
      notes: form.notes.trim() || undefined,
      extractionTime: readExtractionTime(),
      doseIn: form.doseIn ? parseFloat(form.doseIn) : undefined,
      doseOut: form.doseOut ? parseFloat(form.doseOut) : undefined,
      timestamp: new Date(),
    };

    addShot(newShot);
    setJustLoggedId(newShot.id);

    if (newShot.rating === 'Balanced') promptSweetSpot(newShot.beanName, newShot.method);
    const beanShots = shots.filter(s => s.beanName.toLowerCase() === newShot.beanName.toLowerCase()).length + 1;
    form.reset();
    autocomplete.closeSuggestions();
    showToast(getLogMessage(shots.length + 1, beanShots, newShot.beanName), 'success');
  };

  // Shots from a bean switched off in the library drop out of the browsing
  // list and out of the caffeine curve; filtering or searching still finds them.
  const hiddenBeans = inactiveBeanNames(beans);
  const countedShots = activeShots(shots, beans);

  const sortedShots = [...shots].sort((a, b) => {
    const aIsFav = favorites[a.beanName.toLowerCase()] === a.id;
    const bIsFav = favorites[b.beanName.toLowerCase()] === b.id;
    if (aIsFav && !bIsFav) return -1;
    if (bIsFav && !aIsFav) return 1;
    return b.timestamp.getTime() - a.timestamp.getTime();
  });

  const openModal = (setter: (v: boolean) => void) => () => {
    setter(true);
    setMobileMenuOpen(false);
  };

  return (
    <main className="dashboard">
      <Header
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
        onCloseMobileMenu={() => setMobileMenuOpen(false)}
        onOpenBeanLibrary={openModal(setShowBeanLibrary)}
        onOpenRecipes={openModal(setShowBrewGuide)}
        onOpenStats={openModal(setShowStats)}
        onOpenCaffeine={openModal(setShowCaffeine)}
        onOpenSettings={openModal(setShowSettings)}
      />

      <div className="dashboard__grid">
        <div className="card">
          {/* No standing title: the bean field is the first thing you touch, so it
              starts at the top of the card. Editing still announces itself --
              the submit button reads Update Shot and a Cancel Edit sits beside
              it -- but a banner says so before you reach them. */}
          {editingShot && (
            <p className="editing-banner">
              <Icons.Edit /> Editing a logged shot
            </p>
          )}

          <ShotForm
            form={form}
            onSubmit={handleSubmit}
            onIncrementGrind={incrementGrind}
            onDecrementGrind={decrementGrind}
            beans={beans}
            hasAnyBeans={shots.length > 0 || beans.length > 0}
            autocomplete={autocomplete}
            favoriteShot={favoriteShot ?? null}
            editingShot={editingShot}
            onCancelEdit={() => {
              setEditingShot(null);
              form.setBeanName('');
              form.setNotes('');
              form.setDoseIn('');
              form.setDoseOut('');
              showToast('Edit cancelled', 'info');
            }}
            shots={shots}
            lastShotForBean={lastShotForBean ?? null}
            suggestion={suggestedSettings}
            shotsForBean={shotsForBean}
            ratingConfig={RATING_CONFIG}
            ratingColors={RATING_COLORS}
            onApplySuggestion={applySuggestedSettings}
            onApplyStartingPoint={applyStartingPoint}
            onUpdateBean={updateBean}
            onFinishBag={setFinishingBean}
          onLogAgain={logAgainFromRecipe}
            repeatRecipe={repeatRecipe}
            />
        </div>

        <div className="side-panel">
          {getMaintenanceAlerts(maintenanceEvents, shots.length).length > 0 && (
            <div className="card">
              <h2 className="card__title">
                <Icons.Settings /> Machine
              </h2>
              {getMaintenanceAlerts(maintenanceEvents, shots.length).map(alert => (
                <div key={alert.task} className={`maintenance-alert maintenance-alert--${alert.variant}`}>
                  <span className="maintenance-alert__badge">{alert.label}</span>
                  <span className="maintenance-alert__text">{alert.text}</span>
                  <button
                    className="maintenance-alert__action"
                    onClick={() => {
                      if (alert.task === 'cleaning') {
                        recordCleaning(shots.length);
                        showToast('Cleaning logged', 'success');
                      } else {
                        recordDescaling(shots.length);
                        showToast('Descale logged', 'success');
                      }
                    }}
                  >
                    Mark done
                  </button>
                </div>
              ))}
            </div>
          )}

          <ShotHistory
            shots={shots}
            sortedShots={sortedShots}
            hiddenBeans={hiddenBeans}
            favorites={favorites}
            isDecaf={isDecaf}
            justLoggedId={justLoggedId}
            use24Hour={use24Hour}
            beanFilter={beanFilter}
            setBeanFilter={setBeanFilter}
            notesSearch={notesSearch}
            setNotesSearch={setNotesSearch}
            ratingConfig={RATING_CONFIG}
            onSelectShot={setSelectedShot}
            onToggleFavorite={toggleFavorite}
            onEditShot={openEditShot}
            onDeleteShot={confirmDeleteShot}
            onOpenHistoryModal={() => setShowHistoryModal(true)}
          />
        </div>
      </div>

      <ShotDetailModal
        shot={selectedShot}
        use24Hour={use24Hour}
        isFavorite={!!selectedShot && favorites[selectedShot.beanName.toLowerCase()] === selectedShot.id}
        isCompared={!!selectedShot && compareShots.includes(selectedShot.id)}
        onClose={() => setSelectedShot(null)}
        onEdit={openEditShot}
        onDelete={confirmDeleteShot}
        onDuplicate={duplicateShot}
        onRate={rateShot}
        onToggleCompare={(id) => {
          const wasCompared = compareShots.includes(id);
          toggleCompareShot(id);
          showToast(wasCompared ? 'Removed from comparison' : 'Added to comparison', 'info');
        }}
      onSetStrength={setShotStrength}
            onSetScore={setShotScore}
            />

      <Suspense fallback={null}>
        {showBeanLibrary && (
          <BeanLibraryModal
            open={true}
            beans={beans}
            shots={shots}
            method={form.method}
            onAdd={addBean}
            onUpdate={updateBean}
            onDelete={confirmDeleteBean}
            onToggleActive={toggleActive}
            onFinishBag={setFinishingBean}
            onApplyDialIn={applyBestDialIn}
            onClose={() => setShowBeanLibrary(false)}
          />
        )}

        {showBrewGuide && (
          <BrewGuideModal
            open={true}
            bean={beans.find(b => b.name.toLowerCase() === form.beanName.trim().toLowerCase())}
            doseIn={parseFloat(form.doseIn) || 15}
            onApply={(dose, grind) => {
              form.setDoseIn(String(dose));
              form.setGrindSize(grind);
              showToast(`Loaded ${dose}g at grind ${grind}`, 'success');
            }}
            onClose={() => setShowBrewGuide(false)}
          />
        )}

        {showStats && (
          <StatsModal
            open={true}
            shots={shots}
            beans={beans}
            intake={intake}
            onClose={() => setShowStats(false)}
          />
        )}

        {showCaffeine && (
          <CaffeineModal
            open={true}
            shots={countedShots}
            intake={intake}
            prefs={caffeinePrefs}
            setPref={setCaffeinePref}
            onAddIntake={addIntake}
            onDeleteIntake={deleteIntake}
            onUpdateIntake={updateIntake}
            excludedShots={excludedShots}
            onExcludeShot={excludeShot}
            onRestoreShot={restoreShot}
            onClose={() => setShowCaffeine(false)}
          isDecaf={isDecaf}
            />
        )}

        {showHistoryModal && (
          <HistoryModal
            open={true}
            shots={shots}
            sortedShots={sortedShots}
            hiddenBeans={hiddenBeans}
            favorites={favorites}
            isDecaf={isDecaf}
            beanFilter={beanFilter}
            setBeanFilter={setBeanFilter}
            notesSearch={notesSearch}
            setNotesSearch={setNotesSearch}
            use24Hour={use24Hour}
            ratingConfig={RATING_CONFIG}
            compareShots={compareShots}
            onClose={() => setShowHistoryModal(false)}
            onSelectShot={(shot) => setSelectedShot(shot)}
            onToggleFavorite={toggleFavorite}
            onToggleCompare={(id) => {
              const wasCompared = compareShots.includes(id);
              toggleCompareShot(id);
              showToast(wasCompared ? 'Removed from comparison' : 'Added to comparison', 'info');
            }}
            onEditShot={openEditShot}
            onDuplicateShot={duplicateShot}
            onDeleteShot={confirmDeleteShot}
            onRate={rateShot}
          onSetStrength={setShotStrength}
            onSetScore={setShotScore}
            />
        )}

        {showSettings && (
          <SettingsModal
            open={true}
            theme={theme}
            setTheme={setTheme}
            use24Hour={use24Hour}
            setUse24Hour={setUse24Hour}
            shotsCount={shots.length}
            beansCount={beans.length}
            importStatus={importStatus}
            canUndoImport={importBackup !== null}
            onUndoImport={undoImport}
            fileInputRef={fileInputRef}
            backupNudge={backupNudge}
            onExportJSON={exportData}
            onExportCSV={exportToCSV}
            onImport={handleImport}
            onClearAll={() => {
              showConfirm(
                'Clear All Data',
                `Are you sure you want to delete ALL data? This will permanently remove ${shots.length} shots, and ${beans.length} beans. This action cannot be undone.`,
                () => {
                  setShots([]);
                  setBeans([]);
                  setFavorites({});
                  setMaintenance([]);
                  setIntake([]);
                  setExcludedShots([]);
                  setImportBackup(null);
                  showToast('All data cleared', 'success');
                  setShowSettings(false);
                }
              );
            }}
            onClose={() => { setShowSettings(false); setImportStatus(null); }}
            lastCleaning={lastMaintenanceFor('cleaning')}
            lastDescaling={lastMaintenanceFor('descaling')}
            onRecordCleaning={() => {
              recordCleaning(shots.length);
              showToast('Cleaning logged', 'success');
            }}
            onRecordDescaling={() => {
              recordDescaling(shots.length);
              showToast('Descale logged', 'success');
            }}
          />
        )}
      </Suspense>

      <ShotComparison
        shot1={shot1}
        shot2={shot2}
        onClear={() => setCompareShots([null, null])}
        onRemoveAt={(idx) => setCompareShots(prev => idx === 0 ? [null, prev[1]] : [prev[0], null])}
      />
      {/* After the shot detail, which a rating from the history leaves open:
          the prompt has to sit on top of it. */}
      {sweetSpot && (
        <TastingNotesModal
          bean={sweetSpot.bean}
          beanName={sweetSpot.beanName}
          method={sweetSpot.method}
          askNotes={sweetSpot.askNotes}
          askRepurchase={sweetSpot.askRepurchase}
          onSkip={() => setSweetSpot(null)}
          onSave={({ notes, repurchase }) => {
            // Re-read the bean: the library may have changed while the prompt was open.
            const existing = sweetSpot.bean && beans.find(b => b.id === sweetSpot.bean?.id);
            const methodNotes = { ...(existing?.methodNotes ?? {}) };
            if (notes) methodNotes[sweetSpot.method] = notes;
            const answers = {
              ...(Object.keys(methodNotes).length > 0 ? { methodNotes } : {}),
              ...(repurchase ? { repurchase } : {}),
            };
            if (existing) {
              updateBean({ ...existing, ...answers });
            } else {
              addBean({
                id: generateId(),
                name: sweetSpot.beanName,
                ...answers,
                isActive: true,
                createdAt: new Date(),
              });
            }
            setSweetSpot(null);
            showToast(
              !existing
                ? `Added ${sweetSpot.beanName} to your Bean Library`
                : notes
                  ? `Saved how ${sweetSpot.beanName} tastes as ${sweetSpot.method}`
                  : `Saved for ${sweetSpot.beanName}`,
              'success',
            );
          }}
        />
      )}

      {finishingBean && (
        <FinishBagModal
          bean={finishingBean}
          gramsLeft={gramsLeftInBag(finishingBean, shots)}
          onCancel={() => setFinishingBean(null)}
          onConfirm={(grams) => {
            updateBean(finishBag(finishingBean, grams));
            setFinishingBean(null);
            showToast(
              grams > 0
                ? `${finishingBean.name} finished: ${grams}g counted, bean set inactive`
                : `${finishingBean.name} set inactive`,
              'success',
            );
          }}
        />
      )}

      <ConfirmDialog
        dialog={confirmDialog}
        onConfirm={() => {
          confirmDialog?.onConfirm();
          closeConfirm();
        }}
        onClose={closeConfirm}
      />

      <div className={`shortcuts-panel ${showShortcuts ? 'shortcuts-panel--open' : ''}`}>
        {showShortcuts ? (
          <>
            <div className="shortcuts-panel__header">
              <span className="shortcuts-panel__title"><Icons.Keyboard /> Shortcuts</span>
              <button
                className="shortcuts-panel__close"
                onClick={() => {
                  setShowShortcuts(false);
                  saveStorageValue('chambre-noire-show-shortcuts', 'false');
                }}
                title="Hide shortcuts"
              >
                <Icons.X />
              </button>
            </div>
            <div className="shortcuts-panel__list">
              <div className="shortcuts-panel__item">
                <kbd>Ctrl</kbd>+<kbd>Enter</kbd>
                <span>Log Shot</span>
              </div>
              <div className="shortcuts-panel__item">
                <kbd>Ctrl</kbd>+<kbd>B</kbd>
                <span>Bean Library</span>
              </div>
              <div className="shortcuts-panel__item">
                <kbd>Ctrl</kbd>+<kbd>D</kbd>
                <span>Cycle Theme</span>
              </div>
              <div className="shortcuts-panel__item">
                <kbd>Esc</kbd>
                <span>Close Modal</span>
              </div>
            </div>
          </>
        ) : (
          <button
            className="shortcuts-panel__toggle"
            onClick={() => {
              setShowShortcuts(true);
              saveStorageValue('chambre-noire-show-shortcuts', 'true');
            }}
            title="Show keyboard shortcuts"
            aria-label="Show keyboard shortcuts"
          >
            <Icons.Keyboard />
          </button>
        )}
      </div>

      <Toast toast={toast} onDismiss={hideToast} shortcutsOpen={showShortcuts} />
    </main>
  );
}

export default App;
