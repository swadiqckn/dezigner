import { NextRequest, NextResponse } from 'next/server';

export interface StockPhotoItem {
  id: string;
  name: string;
  previewUrl: string;
  url: string;
  tags: string;
  width?: number;
  height?: number;
  source: 'pixabay' | 'curated';
}

const CURATED_FALLBACK: StockPhotoItem[] = [
  {
    id: 'curated-1',
    name: 'Abstract Gradient Waves',
    previewUrl: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1557683316-973673baf926?w=1080&q=85',
    tags: 'abstract gradient purple blue background',
    source: 'curated',
  },
  {
    id: 'curated-2',
    name: 'Minimalist Architecture',
    previewUrl: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?w=1080&q=85',
    tags: 'architecture business office building modern',
    source: 'curated',
  },
  {
    id: 'curated-3',
    name: 'University Campus Graduation',
    previewUrl: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1080&q=85',
    tags: 'education graduation students university campus',
    source: 'curated',
  },
  {
    id: 'curated-4',
    name: 'Creative Workspace',
    previewUrl: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=1080&q=85',
    tags: 'office workspace laptop desk technology',
    source: 'curated',
  },
  {
    id: 'curated-5',
    name: 'Vibrant Nature Forest',
    previewUrl: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=1080&q=85',
    tags: 'nature forest green sunlight landscape',
    source: 'curated',
  },
  {
    id: 'curated-6',
    name: 'Warm Coffee Aesthetic',
    previewUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1080&q=85',
    tags: 'coffee food cafe lifestyle warm',
    source: 'curated',
  },
  {
    id: 'curated-7',
    name: 'Concert Stage Lights',
    previewUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?w=1080&q=85',
    tags: 'event party concert festival celebration',
    source: 'curated',
  },
  {
    id: 'curated-8',
    name: 'Portrait Studio Light',
    previewUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400&q=80',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=1080&q=85',
    tags: 'people portrait fashion person face',
    source: 'curated',
  },
];

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();
  const category = (searchParams.get('category') || '').trim();
  const perPage = Math.min(Number(searchParams.get('per_page') || 24), 40);

  const apiKey = process.env.PIXABAY_API_KEY;

  if (apiKey) {
    try {
      const params = new URLSearchParams({
        key: apiKey,
        q: query || category || 'poster background',
        image_type: 'photo',
        safesearch: 'true',
        per_page: String(perPage),
      });
      if (category && category !== 'all') {
        params.set('category', category);
      }

      const res = await fetch(`https://pixabay.com/api/?${params.toString()}`, {
        next: { revalidate: 300 },
      });

      if (res.ok) {
        const data = await res.json();
        const hits: StockPhotoItem[] = (data.hits || []).map((hit: any) => ({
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
          configured: true,
        });
      }
    } catch {
      // Fall back to curated stock results below
    }
  }

  const filterTerm = (query || (category && category !== 'all' ? category : '')).toLowerCase();
  const filtered = filterTerm
    ? CURATED_FALLBACK.filter(
        (item) =>
          item.name.toLowerCase().includes(filterTerm) ||
          item.tags.toLowerCase().includes(filterTerm)
      )
    : CURATED_FALLBACK;

  return NextResponse.json({
    hits: filtered.length > 0 ? filtered : CURATED_FALLBACK,
    total: filtered.length > 0 ? filtered.length : CURATED_FALLBACK.length,
    configured: Boolean(apiKey),
  });
}
