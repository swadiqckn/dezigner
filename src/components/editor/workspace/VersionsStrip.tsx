'use client';

import React, { useEffect, useState } from 'react';
import Konva from 'konva';
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react';
import type { CanvasBackground } from '@/types/editor';
import { useEditorStore } from '@/store/useEditorStore';

const THUMB_HEIGHT = 48;

/** Shown for a version that has not been opened yet, so has no picture. */
function backgroundStyle(bg: CanvasBackground): React.CSSProperties {
  if (bg.type === 'image' && bg.imageSrc) {
    return { backgroundColor: bg.color, backgroundImage: `url("${bg.imageSrc}")`, backgroundSize: 'cover' };
  }
  if (bg.type === 'gradient' && bg.gradient) {
    const stops = bg.gradient.stops.map((s) => `${s.color} ${s.offset * 100}%`).join(', ');
    return { backgroundImage: `linear-gradient(${bg.gradient.angle}deg, ${stops})` };
  }
  return { backgroundColor: bg.color };
}

function drawThumbnail(stage: Konva.Stage): string | null {
  const handles = stage.find('Transformer');
  const shown = handles.map((h) => h.visible());
  handles.forEach((h) => h.visible(false));
  try {
    return stage.toDataURL({ pixelRatio: (THUMB_HEIGHT * 2) / stage.height(), mimeType: 'image/jpeg', quality: 0.8 });
  } catch {
    return null; // a picture from another site can block reading the canvas
  } finally {
    handles.forEach((h, i) => h.visible(shown[i]));
  }
}

/** The looks held by this design. Fezt uses the next one for each published result. */
export default function VersionsStrip({ stage }: { stage: Konva.Stage | null }) {
  const versions = useEditorStore((s) => s.versions);
  const active = useEditorStore((s) => s.activeVersion);
  const layers = useEditorStore((s) => s.layers);
  const background = useEditorStore((s) => s.background);
  const width = useEditorStore((s) => s.width);
  const height = useEditorStore((s) => s.height);
  const { selectVersion, renameVersion, moveVersion, deleteVersion } = useEditorStore.getState();
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  const activeId = versions[active]?.id;

  function addVersion() {
    const picture = stage && drawThumbnail(stage);
    useEditorStore.getState().addVersion();
    const { versions: list, activeVersion } = useEditorStore.getState();
    // The new version starts as a copy of the one before it, so they share a picture
    if (picture) setThumbs((t) => ({ ...t, [list[activeVersion - 1].id]: picture, [list[activeVersion].id]: picture }));
  }

  useEffect(() => {
    if (!stage || !activeId) return;
    // After a pause, so typing and dragging stay smooth and pictures have loaded
    const timer = setTimeout(() => {
      const picture = drawThumbnail(stage);
      if (picture) setThumbs((t) => ({ ...t, [activeId]: picture }));
    }, 700);
    return () => clearTimeout(timer);
  }, [stage, activeId, layers, background, width, height]);

  if (versions.length === 0) {
    return (
      <button
        type="button"
        onClick={addVersion}
        title="Keep another look of this design in the same file"
        className="hidden md:flex absolute bottom-4 right-4 z-20 items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-slate-200 shadow-md text-xs font-semibold text-slate-700 hover:text-purple-700"
      >
        <Plus className="w-4 h-4" /> Add version
      </button>
    );
  }

  const thumbWidth = Math.min(96, Math.max(28, Math.round((THUMB_HEIGHT * width) / height)));
  const tool = 'p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-purple-700 disabled:opacity-30';

  return (
    <div className="hidden md:flex flex-wrap shrink-0 items-center gap-x-3 gap-y-1 px-3 py-2 bg-white border-t border-slate-200">
      <div className="flex-1 basis-60 min-w-0 flex items-center gap-2 overflow-x-auto p-1" role="group" aria-label="Versions">
        {versions.map((v, i) => (
          <button
            key={v.id}
            type="button"
            onClick={() => selectVersion(i)}
            aria-pressed={i === active}
            aria-label={v.name}
            title={v.name}
            className={`relative shrink-0 rounded-md overflow-hidden border-2 ${
              i === active ? 'border-purple-600' : 'border-slate-200 hover:border-purple-300'
            }`}
            style={{ width: thumbWidth, height: THUMB_HEIGHT, ...backgroundStyle(v.background) }}
          >
            {thumbs[v.id] && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={thumbs[v.id]} alt="" className="w-full h-full object-cover" />
            )}
            <span className="absolute bottom-0 left-0 px-1 rounded-tr bg-black/70 text-white text-[10px] font-semibold">{i + 1}</span>
          </button>
        ))}
        <button
          type="button"
          onClick={addVersion}
          title="Add a version that starts as a copy of this one"
          className="shrink-0 flex items-center gap-1 px-3 rounded-md border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:text-purple-700"
          style={{ height: THUMB_HEIGHT }}
        >
          <Plus className="w-4 h-4" /> Add
        </button>
      </div>

      <div className="shrink-0 flex items-center gap-1">
        <input
          key={activeId}
          defaultValue={versions[active]?.name}
          onBlur={(e) => renameVersion(active, e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="Version name"
          className="w-28 px-2 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold"
        />
        <button type="button" className={tool} onClick={() => moveVersion(active, -1)} disabled={active === 0} aria-label="Move earlier" title="Move earlier">
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button type="button" className={tool} onClick={() => moveVersion(active, 1)} disabled={active === versions.length - 1} aria-label="Move later" title="Move later">
          <ChevronRight className="w-4 h-4" />
        </button>
        <button type="button" className={tool} onClick={() => deleteVersion(active)} aria-label="Delete version" title="Delete version">
          <Trash2 className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
