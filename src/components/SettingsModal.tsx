import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CustomExercise, UserSettings, WorkoutSet } from '../types/workout';
import { playRestCompleteChime, unlockAudioContext } from '../utils/audio';
import {
  ParsedImportResult,
  exportBackupJSON,
  exportSetsCSV,
  parseBackupFile,
  triggerFileDownload,
} from '../utils/storage';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  sets: WorkoutSet[];
  customExercises: CustomExercise[];
  settings: UserSettings;
  onUpdateSettings: (next: UserSettings) => void;
  onImportBackup: (result: ParsedImportResult, mode: 'merge' | 'replace') => void;
  onClearSampleData: () => void;
  onResetAllData: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  sets,
  customExercises,
  settings,
  onUpdateSettings,
  onImportBackup,
  onClearSampleData,
  onResetAllData,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<ParsedImportResult | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  if (!isOpen) return null;

  const sampleCount = sets.filter((s) => s.isSample).length;

  const showNotice = (msg: string) => {
    setStatusMessage(msg);
    setTimeout(() => setStatusMessage(null), 3200);
  };

  const handleExportJSON = () => {
    const json = exportBackupJSON(sets, customExercises);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(json, `soleus-backup-${stamp}.json`, 'application/json');
    showNotice(`Exported ${sets.length} sets as JSON.`);
  };

  const handleExportCSV = () => {
    const csv = exportSetsCSV(sets);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerFileDownload(csv, `soleus-sets-${stamp}.csv`, 'text/csv;charset=utf-8;');
    showNotice(`Exported ${sets.length} sets as CSV.`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setImportError(null);
    setPendingImport(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      try {
        const text = String(reader.result ?? '');
        const parsed = parseBackupFile(text, file.name);
        setPendingImport(parsed);
      } catch (err) {
        setImportError(err instanceof Error ? err.message : 'Could not parse backup file.');
      }
    };
    reader.onerror = () => {
      setImportError('Failed to read the selected file.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const applyImport = (mode: 'merge' | 'replace') => {
    if (!pendingImport) return;
    onImportBackup(pendingImport, mode);
    showNotice(
      mode === 'merge'
        ? `Merged ${pendingImport.sets.length} sets into your log.`
        : `Replaced log with ${pendingImport.sets.length} imported sets.`
    );
    setPendingImport(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm animate-fade-fast"
      role="dialog"
      aria-modal="true"
      aria-label="Settings and Backup"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#15181E] border-t sm:border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-8 sm:pb-6 space-y-5 animate-sheet-up">
        <div className="w-10 h-1.5 rounded-full bg-white/15 mx-auto sm:hidden" />

        {/* Header */}
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F7FA]">
              Settings & Backup
            </h2>
            <p className="text-xs text-[#949CA9]">
              100% local storage · kg locked · zero cloud accounts
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="min-h-[48px] min-w-[48px] rounded-xl bg-[#1D222B] hover:bg-[#242A35] flex items-center justify-center text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Toast Inside Modal */}
        {statusMessage && (
          <div className="rounded-2xl bg-[#C8FF2E]/15 border border-[#C8FF2E]/40 px-4 py-3 text-xs font-semibold text-[#C8FF2E] flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {/* Section 0: Install on Phone (PWA) */}
        <PWAInstallButton variant="settings" />

        {/* Section 1: Rest Timer & Audio Preferences */}
        <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-sm font-semibold text-[#F5F7FA]">Default Rest Timer</div>
              <div className="text-xs text-[#949CA9]">Auto-starts after logging any set</div>
            </div>
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#15181E] border border-white/[0.06]">
              {([60, 90, 120] as const).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, defaultRestSeconds: sec })}
                  className={`min-h-[40px] px-2.5 rounded-lg font-mono text-xs font-semibold cursor-pointer ${
                    settings.defaultRestSeconds === sec
                      ? 'bg-[#C8FF2E] text-[#0B0D10]'
                      : 'text-[#949CA9] hover:text-[#F5F7FA]'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-white/[0.06]" />

          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#F5F7FA]">Rest Complete Chime</div>
              <div className="text-xs text-[#949CA9]">Plays a crisp chime at 0:00</div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  playRestCompleteChime();
                }}
                className="min-h-[44px] px-3 rounded-xl bg-[#1D222B] hover:bg-[#242A35] text-xs font-semibold text-[#949CA9] hover:text-[#F5F7FA] cursor-pointer"
              >
                Test
              </button>
              <button
                type="button"
                onClick={() => {
                  unlockAudioContext();
                  onUpdateSettings({
                    ...settings,
                    restAudioEnabled: !settings.restAudioEnabled,
                  });
                }}
                aria-pressed={settings.restAudioEnabled}
                className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                  settings.restAudioEnabled
                    ? 'bg-[#C8FF2E] text-[#0B0D10]'
                    : 'bg-[#1D222B] text-[#949CA9]'
                }`}
              >
                {settings.restAudioEnabled ? (
                  <>
                    <Volume2 className="w-4 h-4" />
                    <span>On</span>
                  </>
                ) : (
                  <>
                    <VolumeX className="w-4 h-4" />
                    <span>Muted</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: Export / Import Backup */}
        <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 space-y-3.5">
          <div>
            <div className="text-sm font-semibold text-[#F5F7FA]">Export / Import Backup</div>
            <div className="text-xs text-[#949CA9]">
              Save your workout log locally or restore from a JSON or CSV file
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportJSON}
              disabled={sets.length === 0}
              className="min-h-[48px] px-3 rounded-xl bg-[#1D222B] hover:bg-[#242A35] disabled:opacity-40 text-xs font-semibold text-[#F5F7FA] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C8FF2E]" />
              <span>Export JSON</span>
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              disabled={sets.length === 0}
              className="min-h-[48px] px-3 rounded-xl bg-[#1D222B] hover:bg-[#242A35] disabled:opacity-40 text-xs font-semibold text-[#F5F7FA] flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4 text-[#C8FF2E]" />
              <span>Export CSV</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.csv,application/json,text/csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#15181E] hover:bg-[#1D222B] border border-dashed border-white/20 text-xs font-semibold text-[#F5F7FA] flex items-center justify-center gap-2 cursor-pointer"
          >
            <Upload className="w-4 h-4 text-[#C8FF2E]" />
            <span>Import Backup (JSON or CSV)</span>
          </button>

          {importError && (
            <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3 text-xs text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{importError}</span>
            </div>
          )}

          {pendingImport && (
            <div className="rounded-xl bg-[#15181E] border border-[#C8FF2E]/40 p-3.5 space-y-3">
              <div className="text-xs text-[#F5F7FA]">
                Ready to import{' '}
                <span className="font-mono font-bold text-[#C8FF2E]">
                  {pendingImport.sets.length}
                </span>{' '}
                sets ({pendingImport.format.toUpperCase()}). Choose how to apply:
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => applyImport('merge')}
                  className="min-h-[48px] rounded-xl bg-[#C8FF2E] text-[#0B0D10] text-xs font-bold cursor-pointer"
                >
                  Merge Sets
                </button>
                <button
                  type="button"
                  onClick={() => applyImport('replace')}
                  className="min-h-[48px] rounded-xl bg-[#1D222B] text-[#F5F7FA] text-xs font-semibold cursor-pointer"
                >
                  Replace All
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Section 3: Sample Data & Cleanup */}
        <div className="rounded-2xl bg-[#0B0D10] border border-white/[0.07] p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold text-[#F5F7FA]">Sample Data</div>
              <div className="text-xs text-[#949CA9]">
                {sampleCount > 0
                  ? `${sampleCount} seeded demo sets currently in your log`
                  : 'All sample data cleared — only your real workouts remain'}
              </div>
            </div>
          </div>

          <button
            type="button"
            disabled={sampleCount === 0}
            onClick={() => {
              onClearSampleData();
              showNotice('Sample data cleared. Ready for your own sets.');
            }}
            className="w-full min-h-[48px] px-4 rounded-xl bg-[#1D222B] hover:bg-[#242A35] disabled:opacity-40 text-xs font-semibold text-[#F5F7FA] flex items-center justify-center gap-2 cursor-pointer"
          >
            {sampleCount === 0 ? (
              <>
                <Check className="w-4 h-4 text-[#C8FF2E]" />
                <span>Sample Data Cleared</span>
              </>
            ) : (
              <>
                <Trash2 className="w-4 h-4 text-amber-400" />
                <span>Clear Sample Data ({sampleCount} sets)</span>
              </>
            )}
          </button>

          {sets.length > 0 && (
            <div className="pt-1">
              {confirmResetAll ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#1D222B] text-xs font-semibold text-[#949CA9] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetAllData();
                      setConfirmResetAll(false);
                      showNotice('All workout history deleted.');
                    }}
                    className="flex-1 min-h-[48px] rounded-xl bg-rose-500/20 border border-rose-500/50 text-xs font-bold text-rose-300 cursor-pointer"
                  >
                    Confirm Wipe All
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetAll(true)}
                  className="w-full min-h-[44px] rounded-xl text-xs font-medium text-[#656D7B] hover:text-rose-400 transition-colors cursor-pointer"
                >
                  Wipe All Stored Workouts ({sets.length})
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
