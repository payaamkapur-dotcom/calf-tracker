import { useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Dumbbell, Settings, Trophy } from 'lucide-react';
import { EditSetSheet } from './components/EditSetSheet';
import { HistoryTab } from './components/HistoryTab';
import { LogTab } from './components/LogTab';
import { PRToast } from './components/PRToast';
import { PRsTab } from './components/PRsTab';
import { PWAInstallButton } from './components/PWAInstallButton';
import { RestTimerPill } from './components/RestTimerPill';
import { SettingsModal } from './components/SettingsModal';
import {
  AppTab,
  CustomExercise,
  PRNotification,
  UserSettings,
  WorkoutSet,
} from './types/workout';
import { unlockAudioContext } from './utils/audio';
import { detectNewPRs, evaluateHistoricalPRs } from './utils/prEngine';
import {
  ParsedImportResult,
  loadCustomExercises,
  loadSettings,
  loadWorkoutSets,
  saveCustomExercises,
  saveSettings,
  saveWorkoutSets,
} from './utils/storage';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('log');
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [sets, setSets] = useState<WorkoutSet[]>(() => loadWorkoutSets(loadSettings()));
  const [customExercises, setCustomExercises] = useState<CustomExercise[]>(() =>
    loadCustomExercises()
  );

  const [editingSet, setEditingSet] = useState<WorkoutSet | null>(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [prToast, setPrToast] = useState<PRNotification | null>(null);
  const [restTriggerCount, setRestTriggerCount] = useState(0);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveWorkoutSets(sets);
  }, [sets]);

  useEffect(() => {
    saveCustomExercises(customExercises);
  }, [customExercises]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const prMap = useMemo(() => evaluateHistoricalPRs(sets), [sets]);

  const showPRNotification = (notice: PRNotification) => {
    setPrToast(notice);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setPrToast(null);
    }, 4800);
  };

  const handleLogSets = (newSets: WorkoutSet[], options?: { skipRestTimer?: boolean }) => {
    unlockAudioContext();
    const prNotice = detectNewPRs(sets, newSets);
    setSets((prev) =>
      [...newSets, ...prev].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      )
    );
    // Auto-start floating Rest Timer for live sets only (not post-workout backfill)
    if (!options?.skipRestTimer) {
      setRestTriggerCount((c) => c + 1);
    }
    if (prNotice) {
      showPRNotification(prNotice);
    }
  };

  const handleAddCustomExercise = (exercise: CustomExercise) => {
    setCustomExercises((prev) => {
      if (prev.some((e) => e.name.toLowerCase() === exercise.name.toLowerCase())) {
        return prev;
      }
      return [...prev, exercise];
    });
  };

  const handleSaveEditedSet = (updated: WorkoutSet) => {
    setSets((prev) =>
      prev
        .map((s) => (s.id === updated.id ? updated : s))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    );
  };

  const handleDeleteSet = (id: string) => {
    setSets((prev) => prev.filter((s) => s.id !== id));
  };

  const handleClearSampleData = () => {
    setSets((prev) => prev.filter((s) => !s.isSample));
    setSettings((prev) => ({ ...prev, hasClearedSamples: true }));
  };

  const handleResetAllData = () => {
    setSets([]);
    setCustomExercises([]);
    setSettings((prev) => ({ ...prev, hasClearedSamples: true }));
  };

  const handleImportBackup = (result: ParsedImportResult, mode: 'merge' | 'replace') => {
    if (mode === 'replace') {
      const sorted = [...result.sets].sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
      setSets(sorted);
      if (result.customExercises.length > 0) {
        setCustomExercises(result.customExercises);
      }
      setSettings((prev) => ({ ...prev, hasClearedSamples: true }));
      return;
    }

    // Merge deduplicating by id
    setSets((prev) => {
      const byId = new Map<string, WorkoutSet>();
      prev.forEach((s) => byId.set(s.id, s));
      result.sets.forEach((s) => byId.set(s.id, s));
      return Array.from(byId.values()).sort(
        (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
      );
    });

    if (result.customExercises.length > 0) {
      setCustomExercises((prev) => {
        const names = new Set(prev.map((e) => e.name.toLowerCase()));
        const additions = result.customExercises.filter(
          (e) => !names.has(e.name.toLowerCase())
        );
        return [...prev, ...additions];
      });
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0D10] text-[#F5F7FA] flex flex-col">
      {/* Instant PR Toast */}
      <PRToast notification={prToast} onDismiss={() => setPrToast(null)} />

      {/* Top Navigation Bar (Compact 52px on mobile, 3-zone bar on desktop) */}
      <header className="sticky top-0 z-30 h-14 bg-[#0B0D10]/90 backdrop-blur-md border-b border-white/[0.06]">
        <div className="max-w-6xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('log')}
            className="font-display text-lg font-bold tracking-tight text-[#F5F7FA] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Soleus
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav
            className="hidden lg:flex items-center gap-8 text-sm font-medium"
            aria-label="Primary navigation"
          >
            {(
              [
                { id: 'log', label: 'Log' },
                { id: 'prs', label: 'PRs & Progress' },
                { id: 'history', label: 'History' },
              ] as const
            ).map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isActive
                      ? 'text-[#C8FF2E] border-[#C8FF2E] font-semibold'
                      : 'text-[#949CA9] border-transparent hover:text-[#F5F7FA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Contextual Primary Action (Install + Settings/Backup) */}
          <div className="flex items-center gap-1.5 shrink-0">
            <PWAInstallButton variant="header" />
            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Settings and Backup"
              className="min-h-[48px] min-w-[48px] -mr-2 rounded-xl text-[#949CA9] hover:text-[#F5F7FA] hover:bg-white/[0.05] flex items-center justify-center transition-colors cursor-pointer"
            >
              <Settings className="w-5 h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Canvas */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-36 lg:pb-14">
        {activeTab === 'log' && (
          <LogTab
            sets={sets}
            prMap={prMap}
            customExercises={customExercises}
            onLogSets={handleLogSets}
            onAddCustomExercise={handleAddCustomExercise}
            onEditSet={(s) => setEditingSet(s)}
            pacerAudioEnabled={settings.pacerAudioEnabled}
            onTogglePacerAudio={() =>
              setSettings((prev) => ({
                ...prev,
                pacerAudioEnabled: !prev.pacerAudioEnabled,
              }))
            }
          />
        )}

        {activeTab === 'prs' && <PRsTab sets={sets} />}

        {activeTab === 'history' && (
          <HistoryTab
            sets={sets}
            prMap={prMap}
            onEditSet={(s) => setEditingSet(s)}
          />
        )}
      </main>

      {/* Compact Floating Rest Timer Pill (Auto-Starts After Logging a Set) */}
      <RestTimerPill
        defaultSeconds={settings.defaultRestSeconds}
        audioEnabled={settings.restAudioEnabled}
        onChangeDefaultSeconds={(sec) =>
          setSettings((prev) => ({ ...prev, defaultRestSeconds: sec }))
        }
        onToggleAudio={() =>
          setSettings((prev) => ({
            ...prev,
            restAudioEnabled: !prev.restAudioEnabled,
          }))
        }
        triggerCount={restTriggerCount}
      />

      {/* Mobile Thumb-Zone Fixed 3-Tab Bottom Bar */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-[#0B0D10]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-3 h-16 max-w-lg mx-auto">
          {(
            [
              { id: 'log', label: 'Log', icon: Dumbbell },
              { id: 'prs', label: 'PRs', icon: Trophy },
              { id: 'history', label: 'History', icon: Clock },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[48px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isActive ? 'text-[#C8FF2E]' : 'text-[#949CA9] hover:text-[#F5F7FA]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.25]' : 'stroke-[1.75]'}`} />
                <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Edit / Delete Set Bottom Sheet */}
      <EditSetSheet
        setItem={editingSet}
        onClose={() => setEditingSet(null)}
        onSave={handleSaveEditedSet}
        onDelete={handleDeleteSet}
      />

      {/* Settings & Backup Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        sets={sets}
        customExercises={customExercises}
        settings={settings}
        onUpdateSettings={setSettings}
        onImportBackup={handleImportBackup}
        onClearSampleData={handleClearSampleData}
        onResetAllData={handleResetAllData}
      />
    </div>
  );
}
