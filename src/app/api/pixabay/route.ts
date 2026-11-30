import { NextRequest, NextResponse } from 'next/server';
import { isRestrictedContent } from '@/utils/contentFilter';

export interface StockPhotoItem {
  id: string;
  name: string;
  previewUrl: string;
  url: string;
  tags: string;
  width?: number;
  height?: number;
  source: 'pixabay' | 'wikimedia' | 'curated';
}

const CURATED_FALLBACK: StockPhotoItem[] = [
  {
    id: 'curated-1',
    name: 'Abstract Gradient Waves',
    previewUrl: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1557683316-973673baf926?w=400&q=80'),
    url: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1557683316-973673baf926?w=1080&q=85'),
    tags: 'abstract gradient purple blue background',
    source: 'curated',
  },
  {
    id: 'curated-2',
    name: 'Minimalist Architecture',
    previewUrl: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&q=80'),
    url: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1080&q=85'),
    tags: 'architecture business office building modern',
    source: 'curated',
  },
  {
    id: 'curated-3',
    name: 'University Campus Graduation',
    previewUrl: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400&q=80'),
    url: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1080&q=85'),
    tags: 'education graduation students university campus',
    source: 'curated',
  },
  {
    id: 'curated-4',
    name: 'Creative Workspace',
    previewUrl: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=400&q=80'),
    url: '/api/image-proxy?url=' + encodeURIComponent('https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1080&q=85'),
    tags: 'office workspace laptop desk technology',
    source: 'curated',
  },
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();
  const category = (searchParams.get('category') || '').trim();
  const perPage = Math.min(Number(searchParams.get('per_page') || 24), 40);
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  if (isRestrictedContent(query) || isRestrictedContent(category)) {
    return NextResponse.json({
      hits: [],
      total: 0,
      blocked: true,
      message: '18+ or explicit keywords are restricted.',
    });
  }

  const headerKey = request.headers.get('x-pixabay-key')?.trim();
  const apiKey = headerKey || process.env.PIXABAY_API_KEY;

  if (apiKey) {
    try {
      const params = new URLSearchParams({
        key: apiKey,
        q: query || (category !== 'all' ? category : '') || 'poster background',
        image_type: 'photo',
        safesearch: 'true',
        per_page: String(perPage),
        page: String(page),
      });
      if (category && category !== 'all') {
        params.set('category', category);
      }

      const res = await fetch(`https://pixabay.com/api/?${params.toString()}`, {
        cache: 'no-store',
      });

      if (res.ok) {
        const data = await res.json();
        const hits: StockPhotoItem[] = (data.hits || [])
          .filter((hit: any) => !isRestrictedContent(hit.tags))
          .map((hit: any) => ({
          id: `pixabay-${hit.id}`,
          name: hit.tags ? String(hit.tags).split(',')[0].trim() : `Pixabay #${hit.id}`,
          previewUrl: hit.webformatURL || hit.previewURL,
          url: hit.largeImageURL || hit.webformatURL,
          tags: hit.tags || '',
          width: hit.imageWidth,
          height: hit.imageHeight,
          source: 'pixabay' as const,
        }));

        return NextResponse.json({
          hits,
          total: data.totalHits ?? hits.length,
          page,
          hasMore: page * perPage < (data.totalHits ?? 0),
          configured: true,
          provider: 'pixabay',
        });
      }
    } catch {
      // Fall through to free Wikimedia Commons search
    }
  }

  // Keyless free stock photo fallback via Wikimedia Commons API
  const searchTerm = query || (category && category !== 'all' ? category : 'landscape architecture');
  try {
    const wikiParams = new URLSearchParams({
      action: 'query',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch: `${searchTerm} filetype:bitmap`,
      gsrlimit: String(perPage),
      gsroffset: String((page - 1) * perPage),
      prop: 'imageinfo',
      iiprop: 'url|size|mime',
      iiurlwidth: '480',
      format: 'json',
    });

    const wikiRes = await fetch(`https://commons.wikimedia.org/w/api.php?${wikiParams.toString()}`, {
      headers: { 'User-Agent': 'DezignerStudio/1.0 (https://dezigner.vercel.app)' },
      next: { revalidate: 300 },
    });

    if (wikiRes.ok) {
      const wikiData = await wikiRes.json();
      const pages = Object.values(wikiData?.query?.pages || {}) as any[];
      const hits: StockPhotoItem[] = pages
        .filter((p) => {
          const info = p?.imageinfo?.[0];
          const mime = info?.mime || '';
          const title = String(p.title || '');
          return (
            info?.url &&
            (mime === 'image/jpeg' || mime === 'image/png' || mime === 'image/webp') &&
            !isRestrictedContent(title)
          );
        })
        .map((p) => {
          const info = p.imageinfo[0];
          const cleanTitle = String(p.title || 'Stock Photo')
            .replace(/^File:/i, '')
            .replace(/\.[a-z0-9]+$/i, '')
            .replace(/[_-]+/g, ' ')
            .trim();
          const thumb = info.thumburl || info.url;
          return {
            id: `wiki-${p.pageid}`,
            name: cleanTitle.slice(0, 48),
            previewUrl: `/api/image-proxy?url=${encodeURIComponent(thumb)}`,
            url: `/api/image-proxy?url=${encodeURIComponent(info.url)}`,
            tags: searchTerm,
            width: info.width,
            height: info.height,
            source: 'wikimedia' as const,
          };
        });

      if (hits.length > 0) {
        return NextResponse.json({
          hits,
          total: hits.length,
          page,
          hasMore: Boolean(wikiData?.continue?.gsroffset) || pages.length >= perPage,
          configured: Boolean(apiKey),
          provider: 'wikimedia',
        });
      }
    }
  } catch {
    // Fall back to curated stock
  }

  return NextResponse.json({
    hits: CURATED_FALLBACK,
    total: CURATED_FALLBACK.length,
    configured: Boolean(apiKey),
    provider: 'curated',
  });
}
