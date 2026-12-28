'use client';

import React, { useState, useEffect, useRef } from 'react';
import Konva from 'konva';
import * as XLSX from 'xlsx';
import { zipSync } from 'fflate';
import { useEditorStore } from '@/store/useEditorStore';
import { exportCanvas } from '@/utils/exportUtils';
import BulkProgressOverlay from '../modals/BulkProgressOverlay';
import { parseCSVText, rowValue } from '@/utils/csvUtils';
import { toPosterRows } from '@/utils/posterRows';
import { applyLooks, captureVersion } from '@/utils/versions';
import {
  Download,
  Plus,
  Trash2,
  FileSpreadsheet,
  Upload,
  Loader2,
  Play,
} from 'lucide-react';

function preloadImageUrl(src: string): Promise<void> {
  return new Promise((resolve) => {
    if (!src || !/^https?:\/\//i.test(src)) {
      resolve();
      return;
    }
    const img = new window.Image();
    img.crossOrigin = 'Anonymous';
    img.onload = () => resolve();
    img.onerror = () => {
      const proxied = new window.Image();
      proxied.crossOrigin = 'Anonymous';
      proxied.onload = () => resolve();
      proxied.onerror = () => resolve();
      proxied.src = `/api/image-proxy?url=${encodeURIComponent(src)}`;
    };
    img.src = src;
  });
}

const NAME_PATTERN_KEY = 'dezigner_bulk_file_name';

/** Drops what a file name may not hold; everything else stays as typed. */
function fileSafe(text: string): string {
  return text
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[ .]+|[ .]+$/g, '')
    .slice(0, 150);
}

/** Fills "{placeholders}" in. An empty one takes its neighbouring separator with it. */
function fillPattern(pattern: string, valueOf: (key: string) => string | undefined): string {
  const filled = pattern.replace(/\{([^{}]+)\}/g, (whole, key) => {
    const value = valueOf(key);
    if (value === undefined) return whole;
    return fileSafe(value).slice(0, 60) || '\u0000';
  });
  // eslint-disable-next-line no-control-regex
  return fileSafe(filled.replace(/[ _-]*\u0000(?=[ _.-]|$)/g, '').replace(/\u0000[ _-]*/g, ''));
}

interface BulkEditorPanelProps {
  stage: Konva.Stage | null;
  onAfterDone?: () => void;
}

export default function BulkEditorPanel({ stage, onAfterDone }: BulkEditorPanelProps) {
  const {
    getTemplateVariables,
    title,
    layers,
    bulkRows,
    setBulkRows,
    bulkOverrides,
    bulkBaseLayers,
    bulkActiveIndex,
    enterBulkPreview,
    goToBulkIndex,
  } = useEditorStore();

  const templateVars = getTemplateVariables();

  const [rows, setRows] = useState<Array<Record<string, string>>>([]);

  // Result posters take one row per item: combine winner rows however they were loaded.
  useEffect(() => {
    const posterRows = toPosterRows(rows, bulkBaseLayers || layers);
    if (posterRows !== rows) setRows(posterRows);
  }, [rows, layers, bulkBaseLayers]);
  const [csvInput, setCsvInput] = useState('');
  const [mode, setMode] = useState<'table' | 'csv'>('table');
  const [format, setFormat] = useState<'png' | 'jpg' | 'pdf'>('png');
  const [isGenerating, setIsGenerating] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const cancelled = useRef(false);
  // Optional extras of a generation run
  const [loopVersions, setLoopVersions] = useState(false);
  const [randomHue, setRandomHue] = useState(false);
  const [asZip, setAsZip] = useState(false);
  // What the files are called: variables in braces mixed with any other text
  const [typedPattern, setTypedPattern] = useState<string | null>(null);
  const [savedPattern] = useState(() =>
    typeof window === 'undefined' ? null : window.localStorage.getItem(NAME_PATTERN_KEY)
  );
  const nameRef = useRef<HTMLInputElement | null>(null);
  const placeholders = ['title', 'number', ...templateVars.map((v) => v.id)];
  const defaultPattern = `{title}_{number}_{${templateVars[0]?.id}}`;
  // A name saved for another design may ask for variables this one does not have.
  const savedFits = !!savedPattern?.match(/\{[^{}]+\}/g)?.every((m) => placeholders.includes(m.slice(1, -1)));
  const pattern = typedPattern ?? (savedFits ? savedPattern! : defaultPattern);
  const setPattern = (next: string) => {
    setTypedPattern(next);
    window.localStorage.setItem(NAME_PATTERN_KEY, next);
  };
  const insertPlaceholder = (key: string) => {
    const input = nameRef.current;
    const start = input?.selectionStart ?? pattern.length;
    const end = input?.selectionEnd ?? pattern.length;
    const before = pattern.slice(0, start);
    const added = `${before && !/[ _-]$/.test(before) ? '_' : ''}{${key}}`;
    setPattern(before + added + pattern.slice(end));
    requestAnimationFrame(() => {
      input?.focus();
      input?.setSelectionRange(start + added.length, start + added.length);
    });
  };
  /** The file name of a row, without the extension. */
  const fileNameFor = (row: Record<string, string>, index: number) => {
    const name = fillPattern(pattern, (key) => {
      if (templateVars.some((v) => v.id === key)) {
        const value = rowValue(row, key) ?? '';
        // A picture's address makes no sense as a name
        return /^(data:|blob:|https?:)/i.test(value) ? '' : value;
      }
      if (key === 'number') return String(index + 1);
      if (key === 'title') return title || 'poster';
      return undefined;
    });
    return name || `${fileSafe(title || '') || 'poster'}_${index + 1}`;
  };
  const versionCount = useEditorStore((s) => s.versions.length);
  const splitCommas = useEditorStore((s) => s.bulkSplitCommas);
  const setSplitCommas = useEditorStore((s) => s.setBulkSplitCommas);
  const variableCount = useEditorStore((s) => s.colorVariables.length);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (templateVars.length > 0) {
      if (bulkRows.length > 0 && rows.length === 0) {
        setRows(bulkRows);
      } else if (rows.length === 0) {
        const initialRow: Record<string, string> = {};
        templateVars.forEach((v) => {
          initialRow[v.id] = v.value;
        });
        setRows([initialRow]);
      }
    }
  }, [templateVars, rows.length, bulkRows]);

  const handleApplyPreview = () => {
    setBulkRows(rows);
    if (rows.length > 0) {
      enterBulkPreview(bulkActiveIndex ?? 0);
    }
    onAfterDone?.();
  };

  const handleCSVTextChange = (val: string) => {
    setCsvInput(val);
    const parsedRows = parseCSVText(val);
    if (parsedRows.length > 0) {
      setRows(parsedRows);
    }
  };

  const handleSpreadsheetUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        try {
          const data = new Uint8Array(ev.target?.result as ArrayBuffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.SheetNames[0];
          if (!firstSheet) return;
          const sheet = workbook.Sheets[firstSheet];
          const jsonRows = XLSX.utils.sheet_to_json<Record<string, any>>(sheet, { defval: '' });
          const normalized = jsonRows.map((r) => {
            const out: Record<string, string> = {};
            Object.entries(r).forEach(([k, v]) => {
              out[String(k).trim()] = String(v ?? '');
            });
            return out;
          });
          if (normalized.length > 0) {
            setRows(normalized);
            setMode('table');
          } else {
            alert('No rows found in Excel sheet.');
          }
        } catch (err) {
          console.error('Excel parse error:', err);
          alert('Could not read Excel file.');
        }
      };
      reader.readAsArrayBuffer(file);
    } else {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const text = ev.target?.result as string;
        if (!text) return;
        setCsvInput(text);
        const parsedRows = parseCSVText(text);
        if (parsedRows.length > 0) {
          setRows(parsedRows);
          setMode('table');
        } else {
          alert('No valid data rows found in CSV.');
        }
      };
      reader.readAsText(file);
    }
    e.target.value = '';
  };

  const handleDownloadSampleCSV = () => {
    const headers = templateVars.map((v) => `"${v.id}"`).join(',');
    const sampleRow = templateVars.map((v) => `"${(v.value || '').replace(/"/g, '""')}"`).join(',');
    const csvContent = `${headers}\n${sampleRow}\n`;
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'template-sample.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSampleExcel = () => {
    const sampleRow: Record<string, string> = {};
    templateVars.forEach((v) => {
      sampleRow[v.id] = v.value || '';
    });
    const ws = XLSX.utils.json_to_sheet([sampleRow]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    XLSX.writeFile(wb, 'template-sample.xlsx');
  };

  const handleAddRow = () => {
    const newRow: Record<string, string> = {};
    templateVars.forEach((v) => {
      newRow[v.id] = v.value;
    });
    setRows([...rows, newRow]);
  };

  const handleUpdateCell = (rowIndex: number, key: string, val: string) => {
    setRows(rows.map((r, i) => (i === rowIndex ? { ...r, [key]: val } : r)));
  };

  const handleRemoveRow = (rowIndex: number) => {
    setRows(rows.filter((_, i) => i !== rowIndex));
  };

  const handleBulkGenerate = async () => {
    if (!stage || rows.length === 0) return;

    setIsGenerating(true);
    setBulkRows(rows);

    // Rows are drawn on the canvas one by one; everything is put back afterwards.
    const state = useEditorStore.getState();
    const before = {
      layers: state.layers,
      background: state.background,
      versions: state.versions,
      colorVariables: state.colorVariables,
      bulkBaseLayers: state.bulkBaseLayers,
      bulkActiveIndex: state.bulkActiveIndex,
      undoStack: state.undoStack,
      redoStack: state.redoStack,
    };
    const design = state.bulkBaseLayers || state.layers;
    const looks =
      loopVersions && state.versions.length > 1
        ? captureVersion(state.versions, state.activeVersion, design, state.background)
        : null;
    const count = state.bulkRows.length;
    const files: Record<string, Uint8Array> = {};
    const usedNames = new Set<string>();
    setProgress({ current: 0, total: count });

    try {
      cancelled.current = false;
      for (let i = 0; i < count; i++) {
        if (cancelled.current) break;
        setProgress({ current: i + 1, total: count });

        // Row 1 takes version 1, row 2 version 2, and round again
        const version = looks?.[i % looks.length];
        useEditorStore.setState({
          colorVariables: before.colorVariables,
          versions: before.versions,
          background: version ? version.background : before.background,
          bulkBaseLayers: version ? applyLooks(design, version.looks) : design,
          bulkActiveIndex: i,
        });
        useEditorStore.getState().goToBulkIndex(i);
        if (randomHue) useEditorStore.getState().turnVariableHues(Math.floor(Math.random() * 360));

        const imageUrls = useEditorStore
          .getState()
          .layers.flatMap((l) => (l.type === 'image' ? [l.src] : []));
        await Promise.all(imageUrls.map(preloadImageUrl));
        await new Promise((resolve) => setTimeout(resolve, 550));

        // Rows with the same name are numbered, or one would replace the other
        const wanted = fileNameFor(state.bulkRows[i], i);
        let filename = wanted;
        for (let n = 2; usedNames.has(filename.toLowerCase()); n++) filename = `${wanted}_${n}`;
        usedNames.add(filename.toLowerCase());

        await exportCanvas(stage, {
          format,
          scale: 2,
          filename,
          deliver: asZip
            ? async (blob) => {
                files[`${filename}.${format}`] = new Uint8Array(await blob.arrayBuffer());
              }
            : undefined,
        });
      }

      if (asZip && !cancelled.current) {
        // Pictures and PDFs are compressed already, so they are only stored.
        const zip = zipSync(files, { level: 0 });
        const url = URL.createObjectURL(new Blob([zip as BlobPart], { type: 'application/zip' }));
        const link = document.createElement('a');
        link.href = url;
        link.download = `${fileSafe(title || '') || 'poster'}.zip`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      }
    } finally {
      useEditorStore.setState(before);
      setIsGenerating(false);
    }
  };

  if (templateVars.length === 0) {
    return (
      <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-300 space-y-2">
        <FileSpreadsheet className="w-8 h-8 text-slate-400 mx-auto" />
        <h3 className="text-xs font-bold text-slate-800">No Template Variables Yet</h3>
        <p className="text-[11px] text-slate-500">
          Select a <strong>Text</strong> or <strong>Image</strong> layer and enable{' '}
          <span className="font-semibold text-indigo-600">&ldquo;Template Variable&rdquo;</span> in its Template tab.
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full space-y-3">
      {isGenerating && (
        <BulkProgressOverlay
          current={progress.current}
          total={progress.total}
          onCancel={() => {
            cancelled.current = true;
          }}
        />
      )}
      {/* Mode Switcher: Table vs Paste CSV */}
      <div className="flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => setMode('table')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${mode === 'table' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Table ({rows.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('csv')}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all ${mode === 'csv' ? 'bg-white text-indigo-700 shadow-xs' : 'text-slate-600'
              }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Paste CSV</span>
          </button>
        </div>

        {mode === 'table' && (
          <button
            type="button"
            onClick={handleAddRow}
            className="flex items-center gap-1 px-2.5 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-xl text-[11px] font-bold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Row</span>
          </button>
        )}
      </div>

      {/* Upload & Sample Buttons (CSV & Excel) */}
      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.xlsx,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
          className="hidden"
          onChange={handleSpreadsheetUpload}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex items-center gap-1 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-[11px] font-bold transition-colors"
          title="Upload CSV or Excel (.xlsx / .xls)"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>Upload CSV / Excel</span>
        </button>
        <button
          type="button"
          onClick={handleDownloadSampleCSV}
          className="flex items-center gap-1 px-2 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-[11px] font-semibold transition-colors"
          title="Download Sample CSV"
        >
          <Download className="w-3 h-3" />
          <span>Sample .CSV</span>
        </button>

      </div>

      {/* Editor Body */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        {mode === 'table' ? (
          <div className="border border-slate-200 rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="p-2 text-[10px] font-bold uppercase text-slate-400 w-8">#</th>
                  {templateVars.map((v) => (
                    <th key={v.id} className="p-2 text-[10px] font-bold text-slate-700 whitespace-nowrap">
                      <span className="font-mono text-indigo-700">{v.id}</span>
                      <span className="ml-1 text-[8px] uppercase px-1 py-0.5 bg-slate-200 text-slate-600 rounded">
                        {v.type}
                      </span>
                    </th>
                  ))}
                  <th className="p-2 w-8" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                  {rows.map((row, rIdx) => (
                  <tr key={rIdx} className="hover:bg-slate-50/50">
                    <td className="p-2 text-[11px] font-mono text-slate-400">{rIdx + 1}</td>
                    {templateVars.map((v, cIdx) => (
                      <td key={v.id} className="p-1.5">
                        <input
                          type="text"
                          data-bulk-cell={`${rIdx}-${cIdx}`}
                          value={rowValue(row, v.id) ?? ''}
                          onChange={(e) => handleUpdateCell(rIdx, v.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key !== 'Enter') return;
                            e.preventDefault();
                            const nextCol = cIdx + 1;
                            if (nextCol < templateVars.length) {
                              const nextEl = document.querySelector<HTMLInputElement>(
                                `input[data-bulk-cell="${rIdx}-${nextCol}"]`
                              );
                              nextEl?.focus();
                              nextEl?.select();
                            } else {
                              const nextRow = rIdx + 1;
                              if (nextRow >= rows.length) {
                                handleAddRow();
                              }
                              requestAnimationFrame(() => {
                                const nextEl = document.querySelector<HTMLInputElement>(
                                  `input[data-bulk-cell="${nextRow}-0"]`
                                );
                                nextEl?.focus();
                                nextEl?.select();
                              });
                            }
                          }}
                          placeholder={v.value}
                          className="w-full min-w-[110px] text-xs font-medium text-slate-900 px-2 py-1 bg-white border border-slate-200 rounded-lg focus:border-indigo-600 outline-none"
                        />
                      </td>
                    ))}
                    <td className="p-1.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveRow(rIdx)}
                        disabled={rows.length <= 1}
                        className="p-1 text-rose-500 hover:bg-rose-50 disabled:opacity-30 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[10px] text-slate-500">
              <span>
                Headers:{' '}
                <code className="font-mono text-indigo-700 bg-indigo-50 px-1 py-0.5 rounded">
                  {templateVars.map((v) => v.id).join(',')}
                </code>
              </span>
              <span className="font-semibold text-emerald-700">
                {parseCSVText(csvInput).length} rows
              </span>
            </div>
            <textarea
              rows={10}
              value={csvInput}
              onChange={(e) => handleCSVTextChange(e.target.value)}
              className="w-full text-xs font-mono text-slate-900 p-3 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:border-indigo-600 outline-none"
              placeholder={`${templateVars.map((v) => v.id).join(',')}\n${templateVars
                .map((v) => (v.value.startsWith('data:') ? 'https://example.com/photo.jpg' : v.value))
                .join(',')}`}
            />
          </div>
        )}
      </div>

      {/* Footer: Format + Preview + Generate */}
      <div className="pt-3 border-t border-slate-200 space-y-2.5 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold text-slate-600">Format:</span>
          <div className="flex items-center gap-1">
            {(['png', 'jpg', 'pdf'] as const).map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormat(fmt)}
                className={`px-2 py-0.5 rounded-lg text-[11px] font-bold uppercase border transition-all ${format === fmt
                  ? 'bg-purple-600 text-white border-purple-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
              >
                {fmt}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">File name:</span>
            <input
              ref={nameRef}
              type="text"
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              aria-label="File name"
              spellCheck={false}
              className="flex-1 min-w-0 text-[11px] font-mono text-slate-800 bg-white border border-slate-200 rounded-lg px-2 py-1 outline-none focus:border-purple-500"
            />
            <select
              value=""
              onChange={(e) => insertPlaceholder(e.target.value)}
              aria-label="Add a variable to the file name"
              className="w-16 text-[11px] font-bold text-purple-700 bg-purple-50 border border-purple-200 rounded-lg px-1 py-1 outline-none"
            >
              <option value="" disabled>
                + Add
              </option>
              {placeholders.map((key) => (
                <option key={key} value={key}>
                  {key}
                </option>
              ))}
            </select>
          </div>
          {rows.length > 0 && (
            <span className="block text-[10px] text-slate-400 truncate text-right">
              {fileNameFor(rows[0], 0)}.{format}
            </span>
          )}
        </div>

        <div className="space-y-1.5">
          {[
            {
              label: 'Next version for each row (loops)',
              hint: versionCount < 2 ? 'Add a second version first' : `${versionCount} versions`,
              checked: loopVersions && versionCount > 1,
              disabled: versionCount < 2,
              set: setLoopVersions,
            },
            {
              label: 'Random hue for color variables',
              hint: variableCount === 0 ? 'Add a color variable first' : 'Per file',
              checked: randomHue && variableCount > 0,
              disabled: variableCount === 0,
              set: setRandomHue,
            },
            {
              label: 'Split "A, B" into the next free layer',
              hint: '',
              checked: splitCommas,
              disabled: false,
              set: (on: boolean) => {
                setSplitCommas(on);
                // The preview on the canvas follows at once
                if (bulkActiveIndex !== null) goToBulkIndex(bulkActiveIndex);
              },
            },
            { label: 'Download all as one ZIP', hint: '', checked: asZip, disabled: false, set: setAsZip },
          ].map((option) => (
            <label
              key={option.label}
              className={`flex items-center gap-2 text-[11px] font-semibold ${option.disabled ? 'text-slate-400' : 'text-slate-700 cursor-pointer'}`}
            >
              <input
                type="checkbox"
                checked={option.checked}
                disabled={option.disabled}
                onChange={(e) => option.set(e.target.checked)}
                className="w-3.5 h-3.5 accent-purple-600"
              />
              <span>{option.label}</span>
              {option.hint && <span className="ml-auto text-[10px] font-normal text-slate-400">{option.hint}</span>}
            </label>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleApplyPreview}
            className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-xl text-xs font-bold flex items-center gap-1 transition-all"
            title="Apply rows to canvas preview"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            onClick={handleBulkGenerate}
            disabled={isGenerating || templateVars.length === 0 || rows.length === 0}
            className="flex-1 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold shadow-sm flex items-center justify-center gap-1.5 transition-all"
          >
            {isGenerating ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>
                  {progress.current} / {progress.total}
                </span>
              </>
            ) : (
              <>
                <Download className="w-3.5 h-3.5" />
                <span>Generate {rows.length} {rows.length === 1 ? 'File' : 'Files'}</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
