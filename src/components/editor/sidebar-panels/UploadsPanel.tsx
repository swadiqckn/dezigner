'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '@/store/useEditorStore';
import { UploadCloud, Link as LinkIcon, Image as ImageIcon, Sparkles, Search, Loader2, KeyRound } from 'lucide-react';

const STOCK_CATEGORIES = ['all', 'backgrounds', 'education', 'business', 'nature', 'technology', 'people'];

const SAMPLE_STOCK_IMAGES = [
  {
    name: 'College Campus Building',
    url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Graduation Ceremony Cap',
    url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Futuristic Tech Mesh',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Golden Trophy & Laurel',
    url: 'https://images.unsplash.com/photo-1578269174936-2709b6aeb913?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Vibrant Art Paint Splatter',
    url: 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?w=600&auto=format&fit=crop&q=80',
  },
  {
    name: 'Sports Stadium Arena',
    url: 'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=600&auto=format&fit=crop&q=80',
  },
];

export default function UploadsPanel() {
  const { addLayer, width, height } = useEditorStore();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [uploadedImages, setUploadedImages] = useState<Array<{ name: string; url: string }>>(SAMPLE_STOCK_IMAGES);
  const [stockQuery, setStockQuery] = useState('');
  const [stockCategory, setStockCategory] = useState('all');
  const [stockResults, setStockResults] = useState<Array<{ id: string; name: string; previewUrl: string; url: string; source?: string }>>([]);
  const [stockLoading, setStockLoading] = useState(false);
  const [stockLoadingMore, setStockLoadingMore] = useState(false);
  const [stockPage, setStockPage] = useState(1);
  const [stockHasMore, setStockHasMore] = useState(false);
  const [stockProvider, setStockProvider] = useState<string>('pixabay');
  const [stockBlockedMessage, setStockBlockedMessage] = useState<string | null>(null);
  const [pixabayKey, setPixabayKey] = useState<string>('');
  const [showKeyInput, setShowKeyInput] = useState(false);

  const fetchStockPhotos = async (
    q: string,
    category: string,
    customKey?: string,
    pageNum = 1,
    append = false
  ) => {
    if (append) {
      setStockLoadingMore(true);
    } else {
      setStockLoading(true);
    }
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('q', q.trim());
      if (category && category !== 'all') params.set('category', category);
      params.set('page', String(pageNum));
      const keyToUse = (customKey ?? pixabayKey).trim();
      const res = await fetch(`/api/pixabay?${params.toString()}`, {
        headers: keyToUse ? { 'x-pixabay-key': keyToUse } : undefined,
      });
      if (res.ok) {
        const data = await res.json();
        if (data.blocked) {
          setStockBlockedMessage(data.message || '18+ or explicit keywords are restricted.');
          setStockResults([]);
          setStockHasMore(false);
        } else {
          setStockBlockedMessage(null);
          const incoming: Array<{ id: string; name: string; previewUrl: string; url: string; source?: string }> = data.hits || [];
          setStockResults((prev) => {
            if (!append) return incoming;
            const seen = new Set(prev.map((p) => p.id));
            return [...prev, ...incoming.filter((item) => !seen.has(item.id))];
          });
          setStockPage(pageNum);
          setStockHasMore(Boolean(data.hasMore));
        }
        if (data.provider) setStockProvider(data.provider);
      }
    } catch {
      // keep existing results
    } finally {
      setStockLoading(false);
      setStockLoadingMore(false);
    }
  };

  useEffect(() => {
    const savedKey = typeof window !== 'undefined' ? window.localStorage.getItem('dezigner_pixabay_key') || '' : '';
    if (savedKey) setPixabayKey(savedKey);
    fetchStockPhotos('', 'all', savedKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    Array.from(files).forEach((file) => {
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const dataUrl = e.target?.result as string;
          const newImg = { name: file.name, url: dataUrl };
          setUploadedImages((prev) => [newImg, ...prev]);
          insertImage(dataUrl, file.name);
        };
        reader.readAsDataURL(file);
      }
    });
  };

  const insertImage = (src: string, name: string) => {
    const cleanName = name.replace(/\.[^/.]+$/, '');
    const img = new window.Image();
    img.crossOrigin = 'Anonymous';

    const addWithDimensions = (natW: number, natH: number) => {
      const maxDim = Math.max(250, Math.min(width, height) * 0.45);
      const scale = Math.min(maxDim / natW, maxDim / natH, 1);
      const targetW = Math.max(40, Math.round(natW * scale));
      const targetH = Math.max(40, Math.round(natH * scale));

      addLayer({
        type: 'image',
        name: cleanName,
        src,
        naturalWidth: natW,
        naturalHeight: natH,
        x: Math.round((width - targetW) / 2),
        y: Math.round((height - targetH) / 2),
        width: targetW,
        height: targetH,
        cornerRadius: 0,
      });
    };

    img.onload = () => {
      addWithDimensions(img.naturalWidth || 450, img.naturalHeight || 350);
    };
    img.onerror = () => {
      addWithDimensions(450, 350);
    };
    img.src = src;
  };

  const handleUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!urlInput.trim()) return;
    const name = `Web Image ${uploadedImages.length + 1}`;
    setUploadedImages((prev) => [{ name, url: urlInput.trim() }, ...prev]);
    insertImage(urlInput.trim(), name);
    setUrlInput('');
  };

  return (
    <div className="flex flex-col h-full space-y-4 overflow-y-auto pr-1">
      <div>
        <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider mb-1">
          Uploads & Media
        </h3>
        <p className="text-[11px] text-slate-500">
          Upload institution logos, badges, photography, or external HTTPS URLs.
        </p>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onClick={() => fileInputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleFiles(e.dataTransfer.files);
        }}
        className="border-2 border-dashed border-purple-200 hover:border-purple-500 bg-purple-50/40 hover:bg-purple-50/70 p-6 rounded-2xl flex flex-col items-center justify-center text-center cursor-pointer transition-all group"
      >
        <div className="w-10 h-10 rounded-full bg-white shadow-xs flex items-center justify-center text-purple-600 mb-2 group-hover:scale-110 transition-transform">
          <UploadCloud className="w-5 h-5" />
        </div>
        <p className="text-xs font-semibold text-slate-800">
          Click or drop image here
        </p>
        <p className="text-[10px] text-slate-400 mt-0.5">
          PNG, JPG, SVG, WebP up to 25MB
        </p>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/*"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
      </div>

      {/* External URL Loader */}
      <form onSubmit={handleUrlSubmit} className="space-y-1.5">
        <label className="text-xs font-semibold text-slate-700 block">
          Load Image from URL
        </label>
        <div className="flex gap-2">
          <div className="relative flex-1">
            <LinkIcon className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="url"
              placeholder="https://example.com/logo.png"
              value={urlInput}
              onChange={(e) => setUrlInput(e.target.value)}
              className="w-full text-xs pl-8 pr-2.5 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-purple-600 outline-none"
            />
          </div>
          <button
            type="submit"
            className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold rounded-xl transition-colors shrink-0"
          >
            Add
          </button>
        </div>
      </form>

      {/* Pixabay Free Stock Search */}
      <div className="space-y-2 pt-1 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Free Stock ({stockProvider === 'pixabay' ? 'Pixabay' : 'Wikimedia'})</span>
          </h4>
          <button
            type="button"
            onClick={() => setShowKeyInput((s) => !s)}
            title="Set Pixabay API Key"
            className={`p-1 rounded-lg border text-[10px] flex items-center gap-1 transition-colors ${
              pixabayKey
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-slate-50 border-slate-200 text-slate-500 hover:text-purple-600'
            }`}
          >
            <KeyRound className="w-3 h-3" />
            <span>{pixabayKey ? 'Key Set' : 'API Key'}</span>
          </button>
        </div>

        {showKeyInput && (
          <div className="flex gap-1.5">
            <input
              type="password"
              placeholder="Paste free Pixabay API key..."
              value={pixabayKey}
              onChange={(e) => setPixabayKey(e.target.value)}
              className="flex-1 text-[11px] px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-purple-600 outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') {
                  window.localStorage.setItem('dezigner_pixabay_key', pixabayKey.trim());
                }
                setShowKeyInput(false);
                fetchStockPhotos(stockQuery, stockCategory, pixabayKey);
              }}
              className="px-2.5 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-[11px] font-semibold rounded-xl shrink-0"
            >
              Save
            </button>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchStockPhotos(stockQuery, stockCategory);
          }}
          className="flex gap-1.5"
        >
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search free stock photos..."
              value={stockQuery}
              onChange={(e) => setStockQuery(e.target.value)}
              className="w-full text-xs pl-8 pr-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-purple-600 outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={stockLoading}
            className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-900 disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors shrink-0"
          >
            {stockLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Search'}
          </button>
        </form>

        <div className="flex items-center gap-1 flex-wrap">
          {STOCK_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setStockCategory(cat);
                fetchStockPhotos(stockQuery, cat);
              }}
              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold capitalize transition-colors ${
                stockCategory === cat
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-purple-50 hover:text-purple-700'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {stockBlockedMessage ? (
          <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium text-center">
            {stockBlockedMessage}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2">
              {(stockResults.length > 0
                ? stockResults
                : uploadedImages.map((img, i) => ({
                    id: `local-${i}`,
                    name: img.name,
                    previewUrl: img.url,
                    url: img.url,
                  }))
              ).map((img) => (
                <div
                  key={img.id}
                  onClick={() => insertImage(img.url, img.name)}
                  className="group relative h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:border-purple-500 hover:shadow-md cursor-pointer transition-all"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.previewUrl}
                    alt={img.name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2">
                    <span className="text-[10px] text-white font-semibold text-center line-clamp-2">
                      + Add to Canvas
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {stockHasMore && stockResults.length > 0 && (
              <div className="pt-2 pb-1 text-center">
                <button
                  type="button"
                  disabled={stockLoadingMore}
                  onClick={() =>
                    fetchStockPhotos(stockQuery, stockCategory, pixabayKey, stockPage + 1, true)
                  }
                  className="w-full py-2 text-xs font-bold text-purple-700 bg-purple-50 hover:bg-purple-100 border border-purple-200 rounded-xl transition-colors flex items-center justify-center gap-1.5 disabled:opacity-60"
                >
                  {stockLoadingMore ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Loading more...</span>
                    </>
                  ) : (
                    <span>Load More Photos</span>
                  )}
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* User Uploads */}
      {uploadedImages.length > SAMPLE_STOCK_IMAGES.length && (
        <div className="pt-1 border-t border-slate-100">
          <h4 className="text-xs font-semibold text-slate-700 mb-2">Your Uploads</h4>
          <div className="grid grid-cols-2 gap-2">
            {uploadedImages.slice(0, uploadedImages.length - SAMPLE_STOCK_IMAGES.length).map((img, i) => (
              <div
                key={`upload-${img.name}-${i}`}
                onClick={() => insertImage(img.url, img.name)}
                className="group relative h-24 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 hover:border-purple-500 hover:shadow-md cursor-pointer transition-all"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={img.url}
                  alt={img.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center p-2">
                  <span className="text-[10px] text-white font-semibold text-center line-clamp-2">
                    + Add to Canvas
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
