'use client';

import React, { useEffect, useRef, useState } from 'react';
import Konva from 'konva';
import EditorHeader from './EditorHeader';
import EditorSidebar from './EditorSidebar';
import CanvasWorkspace from './workspace/CanvasWorkspace';
import VersionsStrip from './workspace/VersionsStrip';
import PropertiesPanel from './properties/PropertiesPanel';
import ExportModal from './modals/ExportModal';
import PreviewModal from './modals/PreviewModal';
import ErpDocsModal from './modals/ErpDocsModal';
import CreateNewModal from './modals/CreateNewModal';
import KeyboardShortcutsModal from './modals/KeyboardShortcutsModal';
import BulkGenerateModal from './modals/BulkGenerateModal';
import GenerativeStudio from '@/modules/generative-background/components/GenerativeStudio';
import MobileBottomNav from './mobile/MobileBottomNav';
import MobileSecondRail from './mobile/MobileSecondRail';
import MobileThirdLayerSheet from './mobile/MobileThirdLayerSheet';
import MobileDrawerSheet from './mobile/MobileDrawerSheet';
import { useEditorStore } from '@/store/useEditorStore';
import { parseERPConfig } from '@/utils/urlConfigParser';
import { exportCanvas } from '@/utils/exportUtils';
import { loadProjectFromCache, saveProjectToCache } from '@/utils/projectCache';
import { parseCSVText, resolveTextParam } from '@/utils/csvUtils';
import { exportRows, ExportFormat } from '@/utils/bulkExport';
import { ShieldCheck, X } from 'lucide-react';

/** `?render=1`: another site loads the editor out of sight to draw one poster. */
const isRenderMode = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('render');

/** `?from=fezt`: Fezt opens a tab and sends it a design with the event's rows. */
const isOpenedByFezt = () =>
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('from') === 'fezt';

export default function PosterEditor() {
  const [stageInstance, setStageInstance] = useState<Konva.Stage | null>(null);
  const [showInjectedBanner, setShowInjectedBanner] = useState(false);
  const stageRef = useRef<Konva.Stage | null>(null);
  // Set once the cached project is restored, which would replace an injected one.
  const startedUp = useRef(false);
  const {
    loadFromConfig,
    resetZoomPan,
    erpMeta,
    applyTemplateValues,
    loadWorkFile,
    setBulkRows,
    enterBulkPreview,
  } = useEditorStore();

  // 1. Initial responsive zoom calculation
  useEffect(() => {
    resetZoomPan();
    const timer = setTimeout(() => {
      resetZoomPan();
    }, 100);

    const handleResize = () => {
      resetZoomPan();
    };
    window.addEventListener('resize', handleResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', handleResize);
    };
  }, [resetZoomPan]);

  // 2. Check for URL parameters (?config=..., ?project=..., ?csv=...) or restore cached project
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const search = window.location.search;
    const params = new URLSearchParams(search);

    const projectParam =
      params.get('project') ||
      params.get('projectUrl') ||
      params.get('workfile') ||
      params.get('projectData');
    const csvParam =
      params.get('csv') ||
      params.get('csvUrl') ||
      params.get('csvData');

    const init = async () => {
      if (isRenderMode() || isOpenedByFezt()) return;

      let loadedExternal = false;

      // A. Load Project Work File from URL parameter
      if (projectParam) {
        const text = await resolveTextParam(projectParam);
        if (text) {
          try {
            const parsed = JSON.parse(text);
            if (parsed && Array.isArray(parsed.layers)) {
              loadWorkFile(parsed);
              loadedExternal = true;
            }
          } catch (e) {
            console.error('Invalid project JSON in URL parameter:', e);
          }
        }
      }

      // B. Load ERP ?config= or ?institution=
      if (!loadedExternal && search) {
        const parsedConfig = parseERPConfig(search);
        if (parsedConfig) {
          loadFromConfig(parsedConfig);
          setShowInjectedBanner(true);
          loadedExternal = true;
        }
      }

      // C. Restore from browser cache if nothing external (and no PWA launchQueue file) loaded
      let restoredFromCache = false;
      if (!loadedExternal && !(window as any).__dezignerLaunchedWithFile) {
        const cached = await loadProjectFromCache();
        if (
          !(window as any).__dezignerLaunchedWithFile &&
          cached &&
          Array.isArray(cached.layers)
        ) {
          loadWorkFile(cached);
          restoredFromCache = true;
        }
      }

      // Fresh load default size: A4 Landscape on desktop, Square on mobile/tablet
      if (!loadedExternal && !restoredFromCache && !(window as any).__dezignerLaunchedWithFile) {
        const isDesktop = window.innerWidth >= 1024;
        if (isDesktop) {
          useEditorStore.getState().setCanvasSize(3508, 2480, 'A4 Landscape');
        } else {
          useEditorStore.getState().setCanvasSize(1080, 1080, 'Instagram Square');
        }
      }

      // D. Load CSV bulk data from URL parameter (if provided)
      if (csvParam) {
        const csvText = await resolveTextParam(csvParam);
        if (csvText) {
          const parsedRows = parseCSVText(csvText);
          if (parsedRows.length > 0) {
            setBulkRows(parsedRows);
            enterBulkPreview(0);
          }
        }
      }
    };

    init().finally(() => {
      startedUp.current = true;
    });
  }, [loadFromConfig, loadWorkFile, setBulkRows, enterBulkPreview]);

  // 3. Setup PostMessage listener & Flutter WebView JS Bridge (window.DezignerBridge)
  useEffect(() => {
    stageRef.current = stageInstance;
    if (typeof window !== 'undefined') {
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
      const parseJson = (value: string | object) =>
        typeof value === 'string' ? JSON.parse(value) : value;

      (window as any).DezignerBridge = {
        // Renders every CSV row and posts each file to the app; no screen needed.
        exportProject: async (project: string | object, csvText: string, format: ExportFormat) => {
          const post = (message: object) =>
            (window as any).EduzeeExportBridge?.postMessage(JSON.stringify(message));
          try {
            while (!startedUp.current || !stageRef.current) await wait(100);
            const file = parseJson(project);
            const rows = parseCSVText(csvText);
            if (!Array.isArray(file?.layers)) throw new Error('This design file cannot be read.');
            if (rows.length === 0) throw new Error('There are no rows to export.');
            loadWorkFile(file);
            await wait(100);
            await exportRows(stageRef.current, rows, format, async (blob, index) => {
              const data = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(String(reader.result));
                reader.onerror = () => reject(reader.error);
                reader.readAsDataURL(blob);
              });
              post({ type: 'file', index, data });
            });
            post({ type: 'done', count: useEditorStore.getState().bulkRows.length });
          } catch (error) {
            post({ type: 'error', message: error instanceof Error ? error.message : 'Export failed.' });
          }
        },
        // Names the app has used for these since before this bridge.
        loadWorkFile: (project: string | object) => (window as any).DezignerBridge.loadProject(project),
        loadCsvData: (csvText: string) => (window as any).DezignerBridge.loadCsv(csvText),
        loadComponent: (component: string | object) =>
          useEditorStore.getState().importComponentFile(parseJson(component)),
        loadProject: (jsonOrObj: string | object) => {
          const parsed = typeof jsonOrObj === 'string' ? JSON.parse(jsonOrObj) : jsonOrObj;
          if (parsed && Array.isArray(parsed.layers)) {
            loadWorkFile(parsed);
          }
        },
        loadCsv: (csvText: string) => {
          const parsedRows = parseCSVText(csvText);
          if (parsedRows.length > 0) {
            setBulkRows(parsedRows);
            enterBulkPreview(0);
          }
        },
        loadProjectAndCsv: async (projectJsonOrObj: string | object, csvText?: string) => {
          while (!startedUp.current) await wait(100);
          const parsed = typeof projectJsonOrObj === 'string' ? JSON.parse(projectJsonOrObj) : projectJsonOrObj;
          if (parsed && Array.isArray(parsed.layers)) {
            loadWorkFile(parsed);
          }
          if (csvText) {
            const parsedRows = parseCSVText(csvText);
            if (parsedRows.length > 0) {
              setBulkRows(parsedRows);
              enterBulkPreview(0);
            }
          }
        },
      };
    }

    const handleMessage = async (event: MessageEvent) => {
      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'INJECT_CONFIG' && data.payload) {
        loadFromConfig(data.payload);
        setShowInjectedBanner(true);
      } else if (data.type === 'INJECT_TEMPLATE_VALUES' && data.payload) {
        applyTemplateValues(data.payload);
      } else if (data.type === 'LOAD_WORK_FILE' && data.payload) {
        const parsed = typeof data.payload === 'string' ? JSON.parse(data.payload) : data.payload;
        if (parsed && Array.isArray(parsed.layers)) loadWorkFile(parsed);
      } else if (data.type === 'LOAD_CSV_DATA' && typeof data.payload === 'string') {
        const parsedRows = parseCSVText(data.payload);
        if (parsedRows.length > 0) {
          setBulkRows(parsedRows);
          enterBulkPreview(0);
        }
      } else if (data.type === 'LOAD_PROJECT_AND_CSV' && data.payload) {
        const { project, csv } = data.payload;
        if (project) {
          const parsed = typeof project === 'string' ? JSON.parse(project) : project;
          if (parsed && Array.isArray(parsed.layers)) loadWorkFile(parsed);
        }
        if (csv) {
          const parsedRows = parseCSVText(csv);
          if (parsedRows.length > 0) {
            setBulkRows(parsedRows);
            enterBulkPreview(0);
          }
        }
      } else if (data.type === 'RENDER_POSTER' && stageInstance && isRenderMode() && event.source === window.parent) {
        const reply = (message: object) =>
          window.parent.postMessage({ requestId: data.requestId, ...message }, event.origin);
        try {
          const { project, rows, version, hueTurn } = data.payload || {};
          if (!Array.isArray(project?.layers)) throw new Error('This design file cannot be read.');
          if (!Array.isArray(rows) || rows.length === 0) throw new Error('There are no rows to draw.');
          loadWorkFile(project);
          if (Number.isInteger(version)) useEditorStore.getState().selectVersion(version);
          if (Number.isFinite(hueTurn)) useEditorStore.getState().turnVariableHues(hueTurn);
          await new Promise((resolve) => setTimeout(resolve, 100));
          await exportRows(stageInstance, rows, 'png', async (blob, index) => {
            if (index === 0) reply({ type: 'POSTER_RENDERED', blob });
          });
        } catch (error) {
          reply({ type: 'POSTER_ERROR', message: error instanceof Error ? error.message : 'Render failed.' });
        }
      } else if (data.type === 'TRIGGER_EXPORT' && stageInstance) {
        const format = data.payload?.format || 'png';
        const scale = data.payload?.scale || 2;
        try {
          const dataUrl = await exportCanvas(stageInstance, {
            format,
            scale,
            filename: 'erp-poster-export',
          });

          // Post back to parent ERP window
          if (window.parent && window.parent !== window) {
            window.parent.postMessage(
              {
                type: 'POSTER_EXPORT_COMPLETE',
                payload: {
                  dataUrl,
                  format,
                  timestamp: Date.now(),
                },
              },
              '*'
            );
          }
        } catch (err) {
          console.error('Failed to export via postMessage:', err);
        }
      }
    };

    window.addEventListener('message', handleMessage);
    if (stageInstance && isRenderMode() && window.parent !== window) {
      window.parent.postMessage({ type: 'DEZIGNER_READY' }, '*');
    }
    if (stageInstance && isOpenedByFezt()) {
      window.opener?.postMessage({ type: 'DEZIGNER_READY' }, '*');
    }
    return () => window.removeEventListener('message', handleMessage);
  }, [stageInstance, loadFromConfig, loadWorkFile, applyTemplateValues, setBulkRows, enterBulkPreview]);

  // Auto-save to browser cache every 1 minute (60,000 ms)
  useEffect(() => {
    if (isRenderMode() || isOpenedByFezt()) return;
    const interval = setInterval(() => {
      const state = useEditorStore.getState();
      if (state.bulkActiveIndex !== null) return;
      saveProjectToCache(state.getWorkFile());
    }, 60000);
    // Also save when the tab is hidden or closed, so the last minute of work
    // is never lost.
    const saveNow = () => {
      const state = useEditorStore.getState();
      if (state.bulkActiveIndex !== null) return;
      saveProjectToCache(state.getWorkFile());
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') saveNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', saveNow);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', saveNow);
    };
  }, []);

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-white select-none">
      {/* External ERP Injected Alert Banner */}
      {showInjectedBanner && erpMeta?.tenantName && (
        <div className="bg-gradient-to-r from-purple-700 via-indigo-600 to-purple-800 text-white px-3 md:px-4 py-1.5 flex items-center justify-between text-[11px] md:text-xs font-semibold shadow-md shrink-0 z-40 animate-in slide-in-from-top duration-300">
          <div className="flex items-center gap-1.5 truncate">
            <ShieldCheck className="w-4 h-4 text-emerald-300 shrink-0" />
            <span className="truncate">
              ERP Active: <strong>{erpMeta.tenantName}</strong> branding loaded.
            </span>
          </div>
          <button
            onClick={() => setShowInjectedBanner(false)}
            className="p-1 hover:bg-white/20 rounded-full transition-colors text-white/80 hover:text-white shrink-0 ml-2"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Header */}
      <EditorHeader />

      {/* Main Studio Workspace Area */}
      <div className="flex flex-1 h-[calc(100vh-3.5rem)] md:h-[calc(100vh-4rem)] pb-16 md:pb-0 overflow-hidden relative">
        {/* Left Sidebar (Desktop only) */}
        <EditorSidebar />

        {/* Central Canvas Viewport */}
        <div className="relative flex flex-1 min-w-0 h-full flex-col">
          <CanvasWorkspace onStageReady={setStageInstance} />
          <VersionsStrip stage={stageInstance} />
        </div>

        {/* Right Properties Panel (Desktop only) */}
        <div className="hidden md:flex h-full">
          <PropertiesPanel stage={stageInstance} />
        </div>
      </div>

      {/* Mobile Second Rail (Properties & Text Templates) */}
      <MobileSecondRail />

      {/* Mobile Third Layer Contextual Sheet (Triggered by Second Rail Icons) */}
      <MobileThirdLayerSheet />

      {/* Mobile Bottom Navigation Bar (1st Layer) */}
      <MobileBottomNav />

      {/* Mobile Slide-up Drawer Sheet (for Elements, Uploads, Background, etc.) */}
      <MobileDrawerSheet />

      {/* Modals */}
      <ExportModal stage={stageInstance} />
      <PreviewModal stage={stageInstance} />
      <ErpDocsModal />
      <CreateNewModal />
      <KeyboardShortcutsModal />
      <BulkGenerateModal stage={stageInstance} />
      <GenerativeStudio />
    </div>
  );
}
