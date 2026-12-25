import { create } from 'zustand';
import type { FileInspectionSummary } from '@/domain/import/fileParser';
import type {
  BatchCounts,
  ExportFilterSpec,
  ValidationMode,
} from '@/domain/types';

export type ThemeChoice = 'system' | 'dark' | 'light';

interface ProcessingSnapshot {
  active: boolean;
  requestId: string | null;
  stage: 'ingesting' | 'validating' | 'indexing_duplicates' | 'persisting' | 'completed' | 'cancelled' | 'error';
  processedRows: number;
  totalRows: number;
  percent: number;
  etaSeconds: number | null;
  counts: BatchCounts;
  errorMessage: string | null;
}

interface PendingImportState {
  file: File | null;
  inspection: FileInspectionSummary | null;
  selectedSheet: string;
  selectedColumn: number;
  hasHeader: boolean;
  blankRowPolicy: 'preserve' | 'skip';
}

interface UiState {
  theme: ThemeChoice;
  validationMode: ValidationMode;
  pasteDraft: string;
  pendingImport: PendingImportState;
  processing: ProcessingSnapshot;
  filterSpec: ExportFilterSpec;
  inspectorRowIndex: number | null;
  explorerSeed: string;

  setTheme: (theme: ThemeChoice) => void;
  setValidationMode: (mode: ValidationMode) => void;
  setPasteDraft: (text: string) => void;
  setPendingImport: (partial: Partial<PendingImportState>) => void;
  resetPendingImport: () => void;
  setProcessing: (partial: Partial<ProcessingSnapshot>) => void;
  resetProcessing: () => void;
  setFilterSpec: (partial: Partial<ExportFilterSpec>) => void;
  resetFilterSpec: () => void;
  setInspectorRowIndex: (idx: number | null) => void;
  setExplorerSeed: (value: string) => void;
}

const initialTheme = (): ThemeChoice => {
  if (typeof window === 'undefined') return 'system';
  const stored = window.localStorage.getItem('cin-validator-theme');
  if (stored === 'dark' || stored === 'light' || stored === 'system') return stored;
  return 'system';
};

const emptyCounts: BatchCounts = {
  valid: 0,
  invalid: 0,
  incomplete: 0,
  unrecognised: 0,
  withWarnings: 0,
  duplicates: 0,
};

export const useUiStore = create<UiState>((set) => ({
  theme: initialTheme(),
  validationMode: 'strict',
  pasteDraft: '',
  pendingImport: {
    file: null,
    inspection: null,
    selectedSheet: '',
    selectedColumn: 0,
    hasHeader: true,
    blankRowPolicy: 'preserve',
  },
  processing: {
    active: false,
    requestId: null,
    stage: 'ingesting',
    processedRows: 0,
    totalRows: 0,
    percent: 0,
    etaSeconds: null,
    counts: emptyCounts,
    errorMessage: null,
  },
  filterSpec: {
    search: '',
    categories: [],
    identifierTypes: [],
    onlyDuplicates: false,
    onlyWarnings: false,
    nicStatuses: [],
    sortBy: 'rowIndex',
    sortDir: 'asc',
  },
  inspectorRowIndex: null,
  explorerSeed: 'U74999AN1988SGC000028',

  setTheme: (theme) => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('cin-validator-theme', theme);
    }
    set({ theme });
  },
  setValidationMode: (validationMode) => set({ validationMode }),
  setPasteDraft: (pasteDraft) => set({ pasteDraft }),
  setPendingImport: (partial) =>
    set((s) => ({ pendingImport: { ...s.pendingImport, ...partial } })),
  resetPendingImport: () =>
    set({
      pendingImport: {
        file: null,
        inspection: null,
        selectedSheet: '',
        selectedColumn: 0,
        hasHeader: true,
        blankRowPolicy: 'preserve',
      },
    }),
  setProcessing: (partial) =>
    set((s) => ({ processing: { ...s.processing, ...partial } })),
  resetProcessing: () =>
    set({
      processing: {
        active: false,
        requestId: null,
        stage: 'ingesting',
        processedRows: 0,
        totalRows: 0,
        percent: 0,
        etaSeconds: null,
        counts: emptyCounts,
        errorMessage: null,
      },
    }),
  setFilterSpec: (partial) =>
    set((s) => ({ filterSpec: { ...s.filterSpec, ...partial } })),
  resetFilterSpec: () =>
    set({
      filterSpec: {
        search: '',
        categories: [],
        identifierTypes: [],
        onlyDuplicates: false,
        onlyWarnings: false,
        nicStatuses: [],
        sortBy: 'rowIndex',
        sortDir: 'asc',
      },
    }),
  setInspectorRowIndex: (inspectorRowIndex) => set({ inspectorRowIndex }),
  setExplorerSeed: (explorerSeed) => set({ explorerSeed }),
}));
