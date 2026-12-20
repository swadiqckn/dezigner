'use client';

import React, { useState, useEffect, useRef } from 'react';
import Konva from 'konva';
import * as XLSX from 'xlsx';
import { useEditorStore } from '@/store/useEditorStore';
import { exportCanvas } from '@/utils/exportUtils';
import BulkProgressOverlay from '../modals/BulkProgressOverlay';
import { parseCSVText, rowValue } from '@/utils/csvUtils';
import { toPosterRows } from '@/utils/posterRows';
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
    setProgress({ current: 0, total: rows.length });
    setBulkRows(rows);

    const baseTemplate = bulkBaseLayers || JSON.parse(JSON.stringify(layers));
    const prevActiveIdx = bulkActiveIndex;

    try {
      cancelled.current = false;
      for (let i = 0; i < rows.length; i++) {
        if (cancelled.current) break;
        setProgress({ current: i + 1, total: rows.length });
        const rowData = rows[i];

        const overrideForRow = bulkOverrides[i];
        const imageUrls = templateVars
          .filter((v) => v.type === 'image' && rowValue(rowData, v.id))
          .map((v) => rowValue(rowData, v.id)!);
        await Promise.all(imageUrls.map((url) => preloadImageUrl(url)));

        if (overrideForRow) {
          useEditorStore.setState({ layers: JSON.parse(JSON.stringify(overrideForRow)) });
        } else {
          const injectedLayers = (JSON.parse(JSON.stringify(baseTemplate)) as typeof layers).map((l) => {
            if (!l.isTemplate) return l;
            const key = l.templateId || l.id;
            const val = rowValue(rowData, key);
            if (val === undefined) return l;
            if (l.type === 'text') return { ...l, text: val };
            if (l.type === 'image') return { ...l, src: val };
            if (l.type === 'icon') {
              return { ...l, iconName: val, svgString: val.startsWith('M') ? val : (l as any).svgString };
            }
            return l;
          });
          useEditorStore.setState({ layers: injectedLayers });
        }

        await new Promise((resolve) => setTimeout(resolve, 550));

        const firstVal = Object.values(rowData)[0] || `${i + 1}`;
        const safeSuffix = String(firstVal)
          .replace(/[^a-z0-9-_]/gi, '_')
          .slice(0, 20)
          .toLowerCase();
        const safeTitle = (title || 'poster').replace(/[^a-z0-9-_]/gi, '_').toLowerCase();

        await exportCanvas(stage, {
          format,
          scale: 2,
          filename: `${safeTitle}_${i + 1}_${safeSuffix}`,
        });
      }
    } finally {
      if (prevActiveIdx !== null && prevActiveIdx >= 0 && prevActiveIdx < rows.length) {
        goToBulkIndex(prevActiveIdx);
      } else {
        useEditorStore.setState({ layers: JSON.parse(JSON.stringify(baseTemplate)) });
      }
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
