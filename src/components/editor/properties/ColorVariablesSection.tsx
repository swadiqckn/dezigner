'use client';

import React, { useRef, useState } from 'react';
import { Plus, Sparkles, Trash2 } from 'lucide-react';
import { useEditorStore } from '@/store/useEditorStore';

/** The design's named colours, and saved sets of values for them. */
export default function ColorVariablesSection() {
  const {
    colorVariables,
    colorSets,
    addColorVariable,
    createVariablesFromDesign,
    updateColorVariable,
    removeColorVariable,
    saveColorSet,
    applyColorSet,
    removeColorSet,
  } = useEditorStore();
  const [setName, setSetName] = useState('');
  const [message, setMessage] = useState('');
  // One undo step for each visit to a colour picker, however far it is dragged.
  const recorded = useRef(false);

  const isActive = (values: Record<string, string>) => colorVariables.every((v) => values[v.id] === v.value);

  return (
    <div className="pt-3 border-t border-slate-200 space-y-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold text-slate-700 uppercase tracking-wider">Color Variables</span>
        <button
          type="button"
          onClick={() => addColorVariable('#7C3AED')}
          className="flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold text-purple-600 bg-purple-50 hover:bg-purple-100 rounded-md"
        >
          <Plus className="w-3 h-3" />
          Add
        </button>
      </div>
      <p className="text-[10px] text-slate-500">
        Change a variable and every place using it changes. Pick it under &ldquo;Variables&rdquo; in any color picker.
      </p>

      <button
        type="button"
        onClick={() => {
          const made = createVariablesFromDesign();
          setMessage(made ? '' : 'No other color is used more than once.');
        }}
        className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200"
      >
        <Sparkles className="w-3.5 h-3.5" />
        Make from repeated colors
      </button>
      {message && <p className="text-[10px] font-semibold text-slate-500">{message}</p>}

      {colorVariables.map((variable) => (
        <div key={variable.id} className="flex items-center gap-2 p-1.5 bg-slate-50 border border-slate-200 rounded-lg">
          <input
            type="color"
            aria-label={`${variable.name} color`}
            value={variable.value.slice(0, 7)}
            onChange={(e) => {
              updateColorVariable(variable.id, { value: e.target.value.toUpperCase() }, !recorded.current);
              recorded.current = true;
            }}
            onBlur={() => (recorded.current = false)}
            className="w-7 h-7 rounded border border-slate-200 cursor-pointer p-0 bg-transparent shrink-0"
          />
          <input
            type="text"
            aria-label="Variable name"
            value={variable.name}
            onChange={(e) => updateColorVariable(variable.id, { name: e.target.value })}
            className="min-w-0 flex-1 text-[11px] font-semibold text-slate-800 bg-transparent outline-none"
          />
          <span className="text-[10px] font-mono text-slate-500">{variable.value}</span>
          <button
            type="button"
            onClick={() => removeColorVariable(variable.id)}
            title="Remove variable (colors stay as they are)"
            className="p-1 text-slate-400 hover:text-rose-600"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>
      ))}

      {colorVariables.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider">Color Sets</span>
          {colorSets.map((set) => (
            <div key={set.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => applyColorSet(set.id)}
                aria-pressed={isActive(set.values)}
                className={`flex-1 min-w-0 flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-[11px] font-bold ${
                  isActive(set.values)
                    ? 'border-purple-500 bg-purple-50 text-purple-700'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                <span className="truncate">{set.name}</span>
                <span className="flex gap-0.5 shrink-0">
                  {colorVariables.map((v) => (
                    <span
                      key={v.id}
                      className="w-3.5 h-3.5 rounded-full border border-slate-300"
                      style={{ background: set.values[v.id] || v.value }}
                    />
                  ))}
                </span>
              </button>
              <button
                type="button"
                onClick={() => removeColorSet(set.id)}
                title="Delete set"
                className="p-1 text-slate-400 hover:text-rose-600"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
          <form
            className="flex gap-1"
            onSubmit={(e) => {
              e.preventDefault();
              saveColorSet(setName);
              setSetName('');
            }}
          >
            <input
              value={setName}
              onChange={(e) => setSetName(e.target.value)}
              placeholder={`Set ${colorSets.length + 1}`}
              aria-label="Color set name"
              className="min-w-0 flex-1 text-[11px] px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg outline-none"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-purple-600 text-white hover:bg-purple-700 shrink-0"
            >
              Save set
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
