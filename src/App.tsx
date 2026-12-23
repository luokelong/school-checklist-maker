import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Lock } from 'lucide-react';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import { SchoolChecklistCanvas, THEME_OPTIONS } from './components/SchoolChecklistCanvas';
import type {
  ChecklistItem,
  HostContext,
  HostTier,
  LayoutMode,
  PaperSize,
  RowCountOption,
  ThemeId,
  ToastNotice,
} from './types/print';
import {
  DEFAULT_HOST_CONTEXT,
  EXPORT_FALLBACK_TIMEOUT_MS,
  PAPER_CONFIGS,
  createExportRequestId,
  exportSvgStream,
  formatBytes,
  hasReceivedHostInit,
  isStandaloneWindow,
  subscribeExportComplete,
  subscribeHostInit,
} from './utils/printBridge';
import { buildStorageKey, usePersistedFormState } from './utils/formStorage';

interface ChecklistFormState extends Record<string, unknown> {
  bannerTitle: string;
  studentName: string;
  studentClass: string;
  taskColumnLabel: string;
  layoutMode: LayoutMode;
  rowCount: RowCountOption;
  showQtyColumn: boolean;
  showCutGuides: boolean;
  itemsText: string;
  paperSize: PaperSize;
  themeId: ThemeId;
}

const TOOL_SLUG = 'school-checklist-maker';
const FORM_STORAGE_KEY = buildStorageKey(TOOL_SLUG, 1);
const SHEET_PAGE_COUNT = 1;

const DEFAULT_FORM_STATE: ChecklistFormState = {
  bannerTitle: 'Back to School!',
  studentName: '',
  studentClass: '',
  taskColumnLabel: 'To-Do & Supplies',
  layoutMode: 'two-up',
  rowCount: 24,
  showQtyColumn: true,
  showCutGuides: true,
  itemsText: '',
  paperSize: 'letter',
  themeId: 'ink-saver',
};

interface ChecklistPreset {
  id: 'blank' | 'supplies' | 'daily-pack' | 'homework';
  label: string;
  taskColumnLabel: string;
  itemsText: string;
}

const CHECKLIST_PRESETS: ChecklistPreset[] = [
  {
    id: 'blank',
    label: 'Blank',
    taskColumnLabel: 'To-Do & Supplies',
    itemsText: '',
  },
  {
    id: 'supplies',
    label: 'School Supplies',
    taskColumnLabel: 'School Supplies',
    itemsText: [
      '2 | Composition notebooks',
      '12 | #2 sharpened pencils',
      '1 | Zippered pencil pouch',
      '2 | Two-pocket folders',
      '1 | Colored pencils (24-ct)',
      '2 | Washable glue sticks',
      '1 | Safety scissors',
      '1 | Pink bevel eraser',
      '1 | 12-inch ruler',
      '2 | Highlighters',
      '1 | Box of facial tissues',
      '1 | Hand sanitizer',
      '1 | Reusable water bottle',
      '1 | Backpack & lunch box',
    ].join('\n'),
  },
  {
    id: 'daily-pack',
    label: 'Daily Pack',
    taskColumnLabel: 'Daily Pack List',
    itemsText: [
      '1 | Take-home folder',
      '1 | Library / reading book',
      '1 | Lunch box & snack',
      '1 | Filled water bottle',
      '1 | Pencil case',
      '1 | Signed permission slips',
      '1 | PE sneakers',
      '1 | Light jacket or raincoat',
      '1 | Charged tablet & cable',
      '1 | Student ID / bus pass',
    ].join('\n'),
  },
  {
    id: 'homework',
    label: 'Homework',
    taskColumnLabel: 'Homework & Tasks',
    itemsText: [
      '1 | Finish math worksheet',
      '20m | Daily reading log',
      '1 | Practice spelling words',
      '1 | Review science notes',
      '1 | Get planner signed',
      '1 | Return library book',
      '1 | Study for Friday quiz',
      '1 | Pack backpack tonight',
    ].join('\n'),
  },
];

const ROW_COUNT_OPTIONS: RowCountOption[] = [16, 20, 24];
const VALID_THEME_IDS = new Set<ThemeId>(THEME_OPTIONS.map((option) => option.id));
const VALID_ROW_COUNTS = new Set<RowCountOption>(ROW_COUNT_OPTIONS);

function parseChecklistItems(rawText: string): ChecklistItem[] {
  if (!rawText.trim()) {
    return [];
  }
  return rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const pipeIndex = line.indexOf('|');
      if (pipeIndex !== -1) {
        const qty = line.slice(0, pipeIndex).trim().slice(0, 8);
        const text = line.slice(pipeIndex + 1).trim().slice(0, 72);
        return { qty, text };
      }
      return { qty: '', text: line.slice(0, 72) };
    });
}

function sanitizeFormState(
  raw: Record<string, unknown>,
  defaults: ChecklistFormState
): ChecklistFormState {
  const bannerTitle =
    typeof raw.bannerTitle === 'string'
      ? raw.bannerTitle.slice(0, 36)
      : defaults.bannerTitle;
  const studentName =
    typeof raw.studentName === 'string'
      ? raw.studentName.slice(0, 32)
      : defaults.studentName;
  const studentClass =
    typeof raw.studentClass === 'string'
      ? raw.studentClass.slice(0, 24)
      : defaults.studentClass;
  const taskColumnLabel =
    typeof raw.taskColumnLabel === 'string'
      ? raw.taskColumnLabel.slice(0, 28)
      : defaults.taskColumnLabel;
  const layoutMode: LayoutMode =
    raw.layoutMode === 'two-up' || raw.layoutMode === 'one-up'
      ? raw.layoutMode
      : defaults.layoutMode;
  const rowCount: RowCountOption =
    typeof raw.rowCount === 'number' &&
    VALID_ROW_COUNTS.has(raw.rowCount as RowCountOption)
      ? (raw.rowCount as RowCountOption)
      : defaults.rowCount;
  const showQtyColumn =
    typeof raw.showQtyColumn === 'boolean' ? raw.showQtyColumn : defaults.showQtyColumn;
  const showCutGuides =
    typeof raw.showCutGuides === 'boolean' ? raw.showCutGuides : defaults.showCutGuides;
  const itemsText =
    typeof raw.itemsText === 'string'
      ? raw.itemsText.slice(0, 1800)
      : defaults.itemsText;
  const paperSize: PaperSize =
    raw.paperSize === 'letter' || raw.paperSize === 'a4'
      ? raw.paperSize
      : defaults.paperSize;
  const themeId: ThemeId =
    typeof raw.themeId === 'string' && VALID_THEME_IDS.has(raw.themeId as ThemeId)
      ? (raw.themeId as ThemeId)
      : defaults.themeId;

  return {
    bannerTitle,
    studentName,
    studentClass,
    taskColumnLabel,
    layoutMode,
    rowCount,
    showQtyColumn,
    showCutGuides,
    itemsText,
    paperSize,
    themeId,
  };
}

function toSafeFilename(rawTitle: string): string {
  const slug = rawTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `${slug || TOOL_SLUG}.pdf`;
}

export default function App() {
  const [formState, setFormState] = usePersistedFormState(
    FORM_STORAGE_KEY,
    DEFAULT_FORM_STATE,
    sanitizeFormState
  );
  const {
    bannerTitle,
    studentName,
    studentClass,
    taskColumnLabel,
    layoutMode,
    rowCount,
    showQtyColumn,
    showCutGuides,
    itemsText,
    paperSize,
    themeId,
  } = formState;
  const pageCount = SHEET_PAGE_COUNT;

  const updateFormField = useCallback(
    <K extends keyof ChecklistFormState>(field: K, value: ChecklistFormState[K]) => {
      setFormState((prev) =>
        prev[field] === value ? prev : { ...prev, [field]: value }
      );
    },
    [setFormState]
  );

  const parsedItems = useMemo(() => parseChecklistItems(itemsText), [itemsText]);

  const [hostContext, setHostContext] = useState<HostContext>(DEFAULT_HOST_CONTEXT);
  const showDevTierToggle = useMemo(
    () => import.meta.env.DEV && isStandaloneWindow(),
    []
  );
  const [devTierOverride, setDevTierOverride] = useState<HostTier | null>(null);
  const [toast, setToast] = useState<ToastNotice | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const svgRefs = useRef<(SVGSVGElement | null)[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const isExportingRef = useRef(false);
  const activeExportRef = useRef<{
    requestId: string;
    filename: string;
    pageCount: number;
    paperLabel: string;
  } | null>(null);
  const exportTimerRef = useRef<number | null>(null);
  const exportRafRef = useRef<number | null>(null);
  const afterPrintCleanupRef = useRef<(() => void) | null>(null);

  const clearExportPending = useCallback(() => {
    if (exportTimerRef.current !== null) {
      window.clearTimeout(exportTimerRef.current);
      exportTimerRef.current = null;
    }
    if (exportRafRef.current !== null) {
      window.cancelAnimationFrame(exportRafRef.current);
      exportRafRef.current = null;
    }
    if (afterPrintCleanupRef.current) {
      afterPrintCleanupRef.current();
      afterPrintCleanupRef.current = null;
    }
  }, []);

  useEffect(() => {
    return subscribeHostInit((incoming) => {
      setHostContext(incoming);
    });
  }, []);

  useEffect(() => {
    svgRefs.current.length = pageCount;
  }, [pageCount]);

  useEffect(() => {
    return () => {
      clearExportPending();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [clearExportPending]);

  const showToast = useCallback((notice: Omit<ToastNotice, 'id'>) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now(), ...notice });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 5500);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const finishExport = useCallback(
    (notice?: Omit<ToastNotice, 'id'>) => {
      clearExportPending();
      activeExportRef.current = null;
      isExportingRef.current = false;
      setIsExporting(false);
      if (notice) {
        showToast(notice);
      }
    },
    [clearExportPending, showToast]
  );

  useEffect(() => {
    return subscribeExportComplete((event) => {
      if (!isExportingRef.current) {
        return;
      }
      const active = activeExportRef.current;
      if (event.requestId && active?.requestId && event.requestId !== active.requestId) {
        return;
      }

      if (event.status === 'error') {
        finishExport({
          tone: 'error',
          title: 'PDF export failed',
          detail:
            event.message ?? 'Unable to generate your vector PDF. Please try again.',
        });
        return;
      }

      if (event.status === 'cancelled') {
        finishExport(
          event.message
            ? {
                tone: 'info',
                title: 'Export cancelled',
                detail: event.message,
              }
            : undefined
        );
        return;
      }

      const pageWord = active?.pageCount === 1 ? 'page' : 'pages';
      finishExport({
        tone: 'success',
        title: 'Vector PDF downloaded',
        detail:
          event.message ??
          (active
            ? `${active.filename} · ${active.pageCount} ${pageWord} · ${active.paperLabel}`
            : 'Your vector PDF is ready.'),
      });
    });
  }, [finishExport]);

  const handleRegisterSvg = useCallback((pageIndex: number, el: SVGSVGElement | null) => {
    svgRefs.current[pageIndex] = el;
  }, []);

  const handleReset = useCallback(() => {
    setFormState(DEFAULT_FORM_STATE);
    showToast({
      tone: 'info',
      title: 'Workspace reset',
      detail: 'Restored blank 2-up checklist, US Letter paper size, and Ink Saver theme.',
    });
  }, [setFormState, showToast]);

  const handleApplyPreset = useCallback(
    (preset: ChecklistPreset) => {
      setFormState((prev) => ({
        ...prev,
        taskColumnLabel: preset.taskColumnLabel,
        itemsText: preset.itemsText,
      }));
    },
    [setFormState]
  );

  const paper = PAPER_CONFIGS[paperSize];
  const activeTheme =
    THEME_OPTIONS.find((option) => option.id === themeId) ?? THEME_OPTIONS[0];
  const effectiveTier: HostTier =
    showDevTierToggle && devTierOverride !== null ? devTierOverride : hostContext.tier;
  const showProLock = activeTheme.isPro && effectiveTier === 'free';

  const handleExport = () => {
    if (isExportingRef.current) {
      return;
    }

    const requestId = createExportRequestId();
    const filename = toSafeFilename(bannerTitle);
    const activePaper = paper;
    const isProTheme = activeTheme.isPro;

    isExportingRef.current = true;
    setIsExporting(true);
    activeExportRef.current = {
      requestId,
      filename,
      pageCount,
      paperLabel: activePaper.shortLabel,
    };

    exportRafRef.current = window.requestAnimationFrame(() => {
      exportRafRef.current = window.requestAnimationFrame(() => {
        exportRafRef.current = null;
        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        let result;
        try {
          const activeRefs = svgRefs.current.slice(0, pageCount);
          result = exportSvgStream(activeRefs, {
            pageSize: activePaper.id,
            widthPt: activePaper.widthPt,
            heightPt: activePaper.heightPt,
            filename,
            isProTheme,
            requestId,
          });
        } catch {
          finishExport({
            tone: 'error',
            title: 'PDF export failed',
            detail: 'Unable to serialize vector sheets for export. Please try again.',
          });
          return;
        }

        if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
          return;
        }

        if (result.pageCount === 0) {
          finishExport({
            tone: 'error',
            title: 'No printable vector sheets found',
            detail: 'Unable to serialize SVG stream from the preview stage.',
          });
          return;
        }

        const sizeLabel = formatBytes(result.totalBytes);
        const proFlag = isProTheme ? 'Pro theme' : 'Free theme';
        const pageWord = result.pageCount === 1 ? 'page' : 'pages';

        const shouldUseDevPdfDownload =
          import.meta.env.DEV &&
          (result.mode === 'standalone' ||
            (result.mode === 'iframe' && !hasReceivedHostInit()));

        if (import.meta.env.DEV && shouldUseDevPdfDownload) {
          void (async () => {
            try {
              const { exportDevVectorPdf } = await import('./utils/devPdfExport');
              const pdfResult = await exportDevVectorPdf(result.payload);
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'success',
                title: 'Vector PDF downloaded',
                detail: `${pdfResult.filename} · ${pdfResult.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${formatBytes(pdfResult.pdfBytes)}`,
              });
            } catch {
              if (!isExportingRef.current || activeExportRef.current?.requestId !== requestId) {
                return;
              }
              finishExport({
                tone: 'error',
                title: 'PDF export failed',
                detail: 'Unable to compile your vector PDF in dev mode. Please try again.',
              });
            }
          })();
          return;
        }

        if (result.mode === 'standalone') {
          const completeStandalone = () => {
            finishExport({
              tone: 'success',
              title: 'Vector SVG stream generated',
              detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${proFlag} · ${sizeLabel}`,
            });
          };

          const handleAfterPrint = () => {
            completeStandalone();
          };
          window.addEventListener('afterprint', handleAfterPrint, { once: true });
          afterPrintCleanupRef.current = () => {
            window.removeEventListener('afterprint', handleAfterPrint);
          };

          if (typeof window.print === 'function') {
            window.print();
          }

          exportTimerRef.current = window.setTimeout(() => {
            completeStandalone();
          }, 500);
          return;
        }

        const bridgeTitle =
          result.mode === 'iframe'
            ? 'Sent to PrintReady host'
            : result.mode === 'android'
              ? 'Sent to Android print bridge'
              : 'Sent to iOS print bridge';

        exportTimerRef.current = window.setTimeout(() => {
          finishExport({
            tone: 'info',
            title: bridgeTitle,
            detail: `${result.pageCount} ${pageWord} · ${activePaper.shortLabel} · ${sizeLabel}`,
          });
        }, EXPORT_FALLBACK_TIMEOUT_MS);
      });
    });
  };

  const headerActions = (
    <>
      <span className="text-xs font-medium text-slate-500 sm:hidden">Paper Size</span>

      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
        {showDevTierToggle ? (
          <div
            role="group"
            aria-label="Simulate host tier"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
          >
            {(['free', 'pro'] as const).map((tierValue) => {
              const active = effectiveTier === tierValue;
              return (
                <button
                  key={tierValue}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setDevTierOverride(tierValue)}
                  className={`min-h-[28px] sm:min-h-[30px] px-2.5 py-1 rounded-lg text-xs font-medium capitalize transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    active
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tierValue}
                </button>
              );
            })}
          </div>
        ) : null}

        {/* Paper Size Selector (top bar across desktop & mobile) */}
        <div
          role="group"
          aria-label="Paper size"
          className="inline-flex items-center gap-0.5 p-1 bg-slate-200/70 sm:bg-slate-100 border border-slate-200/90 sm:border-slate-200/80 rounded-xl shrink-0"
        >
          {(['letter', 'a4'] as PaperSize[]).map((sizeKey) => {
            const cfg = PAPER_CONFIGS[sizeKey];
            const isSelected = paperSize === sizeKey;
            return (
              <button
                key={sizeKey}
                type="button"
                aria-pressed={isSelected}
                onClick={() => updateFormField('paperSize', sizeKey)}
                className={`min-h-[28px] sm:min-h-[30px] px-2.5 sm:px-3 py-1 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cfg.shortLabel}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const primaryAction = (
    <button
      type="button"
      onClick={handleExport}
      disabled={isExporting}
      aria-busy={isExporting}
      className="w-full lg:w-auto lg:min-w-[204px] min-h-[42px] lg:min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 active:bg-slate-950 disabled:bg-slate-900/75 disabled:text-white/90 disabled:hover:bg-slate-900/75 disabled:cursor-not-allowed shadow-xs transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap touch-manipulation cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900"
    >
      {isExporting ? (
        <Loader2 className="w-4 h-4 text-slate-200 shrink-0 animate-spin" aria-hidden="true" />
      ) : showProLock ? (
        <Lock className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4 text-slate-200 shrink-0" aria-hidden="true" />
      )}
      <span className="truncate">
        {isExporting ? 'Generating PDF...' : 'Download Vector PDF'}
      </span>
    </button>
  );

  const visibleFilledCount = Math.min(parsedItems.length, rowCount);
  const overflowCount = Math.max(0, parsedItems.length - rowCount);

  const controls = (
    <>
      {/* 1. Header & Layout */}
      <section aria-labelledby="section-layout" className="space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-layout" className="text-xs font-semibold text-slate-900">
            1. Header &amp; Layout
          </h2>
          <button
            type="button"
            onClick={handleReset}
            className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 rounded px-1 py-0.5"
          >
            Reset
          </button>
        </div>

        {/* Sheet Layout Segmented Selector */}
        <div className="space-y-1.5">
          <span className="block text-xs font-medium text-slate-700">Sheet Layout</span>
          <div
            role="group"
            aria-label="Sheet layout mode"
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
          >
            {(
              [
                { id: 'two-up', label: '2-Up Slips' },
                { id: 'one-up', label: '1-Up Full Page' },
              ] as const
            ).map((option) => {
              const isSelected = layoutMode === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => updateFormField('layoutMode', option.id)}
                  className={`min-h-[34px] px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Banner Title */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="banner-title" className="text-xs font-medium text-slate-700">
              Banner Title
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {bannerTitle.length}/36
            </span>
          </div>
          <input
            id="banner-title"
            type="text"
            value={bannerTitle}
            maxLength={36}
            onChange={(e) => updateFormField('bannerTitle', e.target.value)}
            placeholder="Back to School!"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        {/* Optional Pre-Fill Name & Class */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="space-y-1.5">
            <label htmlFor="student-name" className="block text-xs font-medium text-slate-700">
              Name (Optional)
            </label>
            <input
              id="student-name"
              type="text"
              value={studentName}
              maxLength={32}
              onChange={(e) => updateFormField('studentName', e.target.value)}
              placeholder="Blank line"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="student-class" className="block text-xs font-medium text-slate-700">
              Class (Optional)
            </label>
            <input
              id="student-class"
              type="text"
              value={studentClass}
              maxLength={24}
              onChange={(e) => updateFormField('studentClass', e.target.value)}
              placeholder="Blank line"
              className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
            />
          </div>
        </div>

        {/* Column Heading */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="task-column-label" className="text-xs font-medium text-slate-700">
              List Column Heading
            </label>
            <span className="text-[11px] text-slate-400 font-mono font-tabular">
              {taskColumnLabel.length}/28
            </span>
          </div>
          <input
            id="task-column-label"
            type="text"
            value={taskColumnLabel}
            maxLength={28}
            onChange={(e) => updateFormField('taskColumnLabel', e.target.value)}
            placeholder="To-Do & Supplies"
            className="w-full min-h-[40px] px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors"
          />
        </div>

        {/* Row Count & Inline Column Toggles */}
        <div className="space-y-2.5 pt-0.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">Checklist Rows</span>
            <div
              role="group"
              aria-label="Checklist row count"
              className="inline-flex items-center gap-0.5 p-1 bg-slate-100 border border-slate-200/80 rounded-xl"
            >
              {ROW_COUNT_OPTIONS.map((count) => {
                const isSelected = rowCount === count;
                return (
                  <button
                    key={count}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => updateFormField('rowCount', count)}
                    className={`min-h-[28px] px-2.5 py-1 rounded-lg text-xs font-medium font-tabular whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.08)]'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {count}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-0.5">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showQtyColumn}
                onChange={(e) => updateFormField('showQtyColumn', e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
              />
              <span>Show Qty column</span>
            </label>

            {layoutMode === 'two-up' ? (
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showCutGuides}
                  onChange={(e) => updateFormField('showCutGuides', e.target.checked)}
                  className="w-4 h-4 rounded border-slate-300 accent-slate-900 cursor-pointer"
                />
                <span>Center cut line</span>
              </label>
            ) : null}
          </div>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 2. Checklist Items & Starter Presets */}
      <section aria-labelledby="section-items" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-items" className="text-xs font-semibold text-slate-900">
            2. Checklist Items
          </h2>
          <span className="text-[11px] text-slate-400 font-mono font-tabular">
            {visibleFilledCount}/{rowCount} rows
          </span>
        </div>

        {/* Starter Preset Buttons */}
        <div
          role="group"
          aria-label="Starter checklist presets"
          className="grid grid-cols-2 gap-1.5"
        >
          {CHECKLIST_PRESETS.map((preset) => {
            const isActive =
              itemsText.trim() === preset.itemsText.trim() &&
              taskColumnLabel === preset.taskColumnLabel;
            return (
              <button
                key={preset.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleApplyPreset(preset)}
                className={`min-h-[34px] px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isActive
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Multi-Line Pre-Fill Input */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="checklist-items" className="text-xs font-medium text-slate-700">
              Pre-Fill Lines (Optional)
            </label>
            {itemsText.trim().length > 0 ? (
              <button
                type="button"
                onClick={() => updateFormField('itemsText', '')}
                className="text-xs font-medium text-slate-400 hover:text-slate-900 transition-colors cursor-pointer rounded px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-slate-900"
              >
                Clear
              </button>
            ) : null}
          </div>
          <textarea
            id="checklist-items"
            rows={5}
            value={itemsText}
            maxLength={1800}
            onChange={(e) => updateFormField('itemsText', e.target.value)}
            placeholder={'Leave blank for writable lines, or enter one per line:\n2 | Composition notebooks\n12 | #2 sharpened pencils\nReusable water bottle'}
            className="w-full px-3 py-2 text-base lg:text-sm text-slate-900 bg-slate-50/70 border border-slate-300 rounded-xl placeholder:text-slate-400 hover:border-slate-400 focus:bg-white focus:border-slate-900 focus:ring-2 focus:ring-slate-900/10 focus:outline-none transition-colors resize-y leading-relaxed"
          />
          <p className="text-[11px] text-slate-500 leading-snug">
            Use <span className="font-mono text-slate-700">Qty | Item</span> or plain text per
            line. Unused rows stay blank for handwriting.
            {overflowCount > 0 ? (
              <span className="text-amber-700 font-medium">
                {' '}
                ({overflowCount} extra {overflowCount === 1 ? 'line' : 'lines'} hidden—increase
                row count to show.)
              </span>
            ) : null}
          </p>
        </div>
      </section>

      <div className="border-t border-slate-100" />

      {/* 3. Print Themes */}
      <section aria-labelledby="section-theme" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="section-theme" className="text-xs font-semibold text-slate-900">
            3. Print Themes
          </h2>
          <span className="text-[11px] text-slate-500 whitespace-nowrap">
            Live preview
          </span>
        </div>

        <div role="radiogroup" aria-label="Print theme" className="space-y-2.5">
          {THEME_OPTIONS.map((option) => {
            const isSelected = themeId === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => updateFormField('themeId', option.id)}
                className={`w-full p-3 rounded-xl border-2 text-left transition-colors flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-slate-900 ${
                  isSelected
                    ? 'border-slate-900 bg-slate-50/90 shadow-[0_1px_2px_rgba(15,23,42,0.06)]'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50'
                }`}
              >
                {/* Left Swatch Preview Tile */}
                <div
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center shrink-0"
                  aria-hidden="true"
                >
                  <div className="flex items-center gap-1">
                    {option.swatchClasses.map((bgClass, idx) => (
                      <span
                        key={idx}
                        className={`w-2 h-5 rounded-xs border border-slate-900/10 block ${bgClass}`}
                      />
                    ))}
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="font-semibold text-slate-900 whitespace-nowrap">
                      {option.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span
                      className={`text-[11px] font-medium whitespace-nowrap ${
                        option.isPro ? 'text-slate-700' : 'text-slate-500'
                      }`}
                    >
                      {option.isPro ? 'Pro' : 'Free'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </>
  );

  const proNotice = showProLock ? (
    <div className="bg-amber-50/90 border-b border-amber-200/90 px-4 sm:px-6 py-2 flex items-center gap-2 text-xs text-amber-950">
      <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
      <p className="leading-snug min-w-0">
        <span className="font-semibold">Pro Theme</span>
        <span aria-hidden="true" className="mx-1.5 text-amber-400">
          ·
        </span>
        <span>Free to preview, Pro required to download.</span>
      </p>
    </div>
  ) : undefined;

  const printGuide = (
    <section
      aria-labelledby="print-guide-heading"
      className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 text-xs text-slate-600"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-100">
        <h2 id="print-guide-heading" className="text-sm font-semibold text-slate-900">
          Print &amp; Paper Guide
        </h2>
        <span className="text-[11px] text-slate-500 font-tabular">
          Recommended · 24–65 lb (90–176 gsm) paper or cardstock
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 leading-relaxed">
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            1. Print at 100% / Actual Size
          </strong>
          Disable &ldquo;Fit to Page&rdquo; or &ldquo;Shrink to Fit&rdquo; in your PDF viewer so
          checkboxes, writing rules, and 36 pt safe margins stay exact.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            2. Trim Along Center Cut Line
          </strong>
          In 2-Up Slips mode, slice down the vertical dashed line with scissors or a paper trimmer
          to get two neat half-sheet checklists per printed page.
        </div>
        <div>
          <strong className="text-slate-900 font-semibold block mb-0.5">
            3. Make It Reusable
          </strong>
          Print on light cardstock and slide into a dry-erase pocket or laminate for a wipe-clean
          daily backpack or homework checklist.
        </div>
      </div>
    </section>
  );

  return (
    <WorkspaceLayout
      toolTitle="School Checklist Maker"
      toolSubtitle="Customize headers, layout, checklist items & print themes"
      paper={paper}
      pageCount={pageCount}
      controls={controls}
      headerActions={headerActions}
      primaryAction={primaryAction}
      proNotice={proNotice}
      printGuide={printGuide}
      toast={toast}
      onDismissToast={dismissToast}
      renderPreview={(sheetWidthClass) => (
        <SchoolChecklistCanvas
          bannerTitle={bannerTitle}
          studentName={studentName}
          studentClass={studentClass}
          taskColumnLabel={taskColumnLabel}
          layoutMode={layoutMode}
          rowCount={rowCount}
          showQtyColumn={showQtyColumn}
          showCutGuides={showCutGuides}
          items={parsedItems}
          paper={paper}
          themeId={themeId}
          hostTier={effectiveTier}
          sheetWidthClass={sheetWidthClass}
          onRegisterSvg={handleRegisterSvg}
        />
      )}
    />
  );
}
