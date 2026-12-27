'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useEditorStore } from '@/store/useEditorStore';
import { SHAPE_PRESETS, type ShapePreset } from '@/constants/elements';
import { FA_ICON_CATALOG, FaCategory } from '@/utils/fontAwesomeIcons';
import * as Icons from 'lucide-react';
import { Search, Loader2 } from 'lucide-react';

const ICON_PAGE_SIZE = 60;
const FA_CATEGORIES: ('all' | FaCategory)[] = ['all', 'solid', 'regular', 'brands'];

const VARIANT_ICONS: Record<string, React.ElementType> = {
  triangle: Icons.Triangle,
  diamond: Icons.Diamond,
  pentagon: Icons.Pentagon,
  hexagon: Icons.Hexagon,
  octagon: Icons.Octagon,
  arrow: Icons.ArrowRight,
  heart: Icons.Heart,
  cross: Icons.Plus,
};
const SHAPE_ICONS: Record<string, React.ElementType> = {
  'rect-rounded': Icons.Squircle,
  'pill-button': Icons.RectangleHorizontal,
  'border-frame': Icons.RectangleVertical,
  'star-burst': Icons.Sparkle,
  rect: Icons.Square,
  circle: Icons.Circle,
  star: Icons.Star,
  line: Icons.Slash,
  badge: Icons.Award,
};

function ShapeIcon({ shape }: { shape: ShapePreset }) {
  const Icon = VARIANT_ICONS[shape.shapeVariant || ''] || SHAPE_ICONS[shape.id] || SHAPE_ICONS[shape.type];
  return <Icon className="w-5 h-5" strokeWidth={1.75} />;
}

export default function ElementsPanel() {
  const { addLayer, width, height, drawTool, setDrawTool, drawColor, setDrawColor, setIsMobileDrawerOpen } = useEditorStore();
  const pickTool = (id: string) => {
    setDrawTool(drawTool === id ? null : id);
    setIsMobileDrawerOpen(false); // the poster has to be in reach
  };
  const [searchTerm, setSearchTerm] = useState('');
  const [iconCategory, setIconCategory] = useState<'all' | FaCategory>('all');
  const [iconSource, setIconSource] = useState<'local' | 'iconify'>('local');
  const [iconifyQuery, setIconifyQuery] = useState('award');
  const [iconifyIcons, setIconifyIcons] = useState<string[]>([]);
  const [iconifyLimit, setIconifyLimit] = useState(36);
  const [iconifyLoading, setIconifyLoading] = useState(false);
  const [addingIconifyId, setAddingIconifyId] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(ICON_PAGE_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const searchIconify = async (q: string, nextLimit = 36) => {
    setIconifyLoading(true);
    try {
      const res = await fetch(
        `/api/iconify?q=${encodeURIComponent(q.trim() || 'award')}&limit=${nextLimit}`
      );
      if (res.ok) {
        const data = await res.json();
        setIconifyIcons(Array.isArray(data.icons) ? data.icons : []);
        setIconifyLimit(nextLimit);
      }
    } catch {
      // keep existing
    } finally {
      setIconifyLoading(false);
    }
  };

  useEffect(() => {
    if (iconSource === 'iconify' && iconifyIcons.length === 0) {
      searchIconify(iconifyQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iconSource]);

  const handleAddIconify = async (iconId: string) => {
    setAddingIconifyId(iconId);
    try {
      const res = await fetch(`/api/iconify?svg=${encodeURIComponent(iconId)}`);
      if (!res.ok) return;
      const data = await res.json();
      if (!data.svg) return;
      const cleanName = iconId.split(':')[1]?.replace(/[-_]/g, ' ') || iconId;
      addLayer({
        type: 'icon',
        name: cleanName,
        iconName: `iconify:${iconId}`,
        svgString: data.svg,
        fill: '#39216C',
        stroke: '#39216C',
        strokeWidth: 0,
        x: Math.round(width / 2),
        y: Math.round(height / 2),
        width: 120,
        height: 120,
      } as any);
    } finally {
      setAddingIconifyId(null);
    }
  };

  const filteredIcons = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return FA_ICON_CATALOG.filter((item) => {
      const matchCat = iconCategory === 'all' || item.category === iconCategory;
      const matchQuery = !q || item.name.includes(q) || item.id.includes(q);
      return matchCat && matchQuery;
    });
  }, [searchTerm, iconCategory]);

  useEffect(() => {
    setVisibleCount(ICON_PAGE_SIZE);
  }, [searchTerm, iconCategory]);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredIcons.length, prev + ICON_PAGE_SIZE));
        }
      },
      { threshold: 0.1 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [filteredIcons.length]);

  const displayedIcons = filteredIcons.slice(0, visibleCount);

  return (
    <div className="flex flex-col h-full space-y-5 overflow-y-auto pr-1">
      <div>
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
          Design Elements
        </h3>
        <p className="text-[11px] text-slate-500">
          Draw shapes, or add one of {FA_ICON_CATALOG.length}+ FontAwesome icons.
        </p>
      </div>

      {/* Shapes Section */}
      <div>
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-700">Shape tools</h4>
          <label className="flex items-center gap-1.5 text-[11px] font-medium text-slate-600 cursor-pointer">
            Color
            <input
              type="color"
              value={drawColor}
              onChange={(e) => setDrawColor(e.target.value.toUpperCase())}
              className="w-7 h-7 p-0.5 rounded-lg border border-slate-200 bg-white cursor-pointer"
            />
          </label>
        </div>
        <p className="text-[11px] text-slate-500 mt-1 mb-2.5">Pick a tool, then drag on the poster to draw.</p>
        <div className="grid grid-cols-3 gap-2">
          {SHAPE_PRESETS.map((shape) => (
            <button
              key={shape.id}
              type="button"
              onClick={() => pickTool(shape.id)}
              aria-pressed={drawTool === shape.id}
              className={`p-2.5 border rounded-xl flex flex-col items-center justify-center gap-1.5 group transition-colors ${
                drawTool === shape.id
                  ? 'bg-purple-100 border-purple-500 text-purple-700'
                  : 'bg-slate-50 hover:bg-purple-50 border-slate-200 hover:border-purple-300 text-slate-700'
              }`}
            >
              <ShapeIcon shape={shape} />
              <span className="text-[10px] font-medium text-center truncate w-full">
                {shape.name}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Icon Libraries (FontAwesome + Iconify) */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-xs font-semibold text-slate-700">Icon Library</h4>
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
            <button
              type="button"
              onClick={() => setIconSource('local')}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                iconSource === 'local' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-500'
              }`}
            >
              Built-in
            </button>
            <button
              type="button"
              onClick={() => setIconSource('iconify')}
              className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                iconSource === 'iconify' ? 'bg-white text-purple-700 shadow-xs' : 'text-slate-500'
              }`}
            >
              Iconify (200k+)
            </button>
          </div>
        </div>

        {iconSource === 'iconify' ? (
          <div className="space-y-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                searchIconify(iconifyQuery);
              }}
              className="flex gap-1.5"
            >
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search 200,000+ Iconify icons..."
                  value={iconifyQuery}
                  onChange={(e) => setIconifyQuery(e.target.value)}
                  className="w-full text-xs pl-8 pr-2.5 py-2 bg-slate-100 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-purple-500"
                />
              </div>
              <button
                type="submit"
                disabled={iconifyLoading}
                className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl shrink-0"
              >
                {iconifyLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Go'}
              </button>
            </form>

            <div className="grid grid-cols-4 gap-2">
              {iconifyIcons.map((iconId) => {
                const previewSrc = `/api/iconify?preview=${encodeURIComponent(iconId)}`;
                return (
                  <button
                    key={iconId}
                    type="button"
                    disabled={addingIconifyId === iconId}
                    onClick={() => handleAddIconify(iconId)}
                    title={iconId}
                    className="p-2.5 bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-xl flex items-center justify-center group transition-all"
                  >
                    {addingIconifyId === iconId ? (
                      <Loader2 className="w-5 h-5 animate-spin text-purple-600" />
                    ) : (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img src={previewSrc} alt={iconId} className="w-5 h-5 object-contain" />
                    )}
                  </button>
                );
              })}
            </div>

            {iconifyIcons.length >= iconifyLimit && iconifyLimit < 180 && (
              <div className="pt-2 pb-1 text-center">
                <button
                  type="button"
                  disabled={iconifyLoading}
                  onClick={() => searchIconify(iconifyQuery, iconifyLimit + 36)}
                  className="w-full py-2 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl transition-colors disabled:opacity-60"
                >
                  {iconifyLoading ? 'Loading...' : 'Load More Icons'}
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="relative mb-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search FontAwesome icons..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full text-xs pl-8 pr-3 py-2 bg-slate-100 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-purple-500 transition-colors"
              />
            </div>

            <div className="flex items-center gap-1 mb-3">
              {FA_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setIconCategory(cat)}
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold capitalize transition-colors ${
                    iconCategory === cat
                      ? 'bg-purple-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-4 gap-2">
              {displayedIcons.map((item) => {
                const [w, h, , , svgPathData] = item.definition.icon;
                const paths = Array.isArray(svgPathData) ? svgPathData : [svgPathData];

                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      addLayer({
                        type: 'icon',
                        name: item.name,
                        iconName: item.id,
                        fill: '#39216C',
                        stroke: '#39216C',
                        strokeWidth: 0,
                        x: Math.round(width / 2),
                        y: Math.round(height / 2),
                        width: 100,
                        height: 100,
                      } as any);
                    }}
                    title={item.id}
                    className="p-2.5 bg-slate-50 hover:bg-purple-50 border border-slate-200 hover:border-purple-300 rounded-xl flex items-center justify-center group transition-all"
                  >
                    <svg
                      viewBox={`0 0 ${w} ${h}`}
                      className="w-5 h-5 text-slate-600 group-hover:text-purple-600 transition-colors"
                      fill="currentColor"
                    >
                      {paths.map((d, idx) => (
                        <path key={idx} d={d} />
                      ))}
                    </svg>
                  </button>
                );
              })}
            </div>

            {visibleCount < filteredIcons.length && (
              <div ref={sentinelRef} className="pt-3 pb-2 text-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => Math.min(filteredIcons.length, prev + ICON_PAGE_SIZE))}
                  className="text-[11px] font-bold text-purple-600 hover:text-purple-700 bg-purple-50 hover:bg-purple-100 px-3 py-1.5 rounded-lg transition-colors"
                >
                  Load more icons ({filteredIcons.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
