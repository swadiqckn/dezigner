import { NextRequest, NextResponse } from 'next/server';
import { isRestrictedContent } from '@/utils/contentFilter';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const previewId = searchParams.get('preview')?.trim();
  const svgId = searchParams.get('svg')?.trim();

  // Serve raw image/svg+xml for <img> preview tags
  if (previewId) {
    const parts = previewId.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return new NextResponse('Invalid icon id', { status: 400 });
    }
    const [prefix, name] = parts;
    const color = searchParams.get('color')?.trim() || '#64748B';
    try {
      const res = await fetch(
        `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?color=${encodeURIComponent(color)}`,
        { next: { revalidate: 86400 } }
      );
      if (!res.ok) {
        return new NextResponse('Not found', { status: res.status });
      }
      const svg = await res.text();
      return new NextResponse(svg, {
        status: 200,
        headers: {
          'Content-Type': 'image/svg+xml; charset=utf-8',
          'Cache-Control': 'public, max-age=86400, s-maxage=86400',
        },
      });
    } catch {
      return new NextResponse('Failed to fetch SVG', { status: 502 });
    }
  }

  // Fetch raw SVG for a specific Iconify icon ID (e.g. "mdi:school" or "lucide:award")
  if (svgId) {
    const parts = svgId.split(':');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      return NextResponse.json({ error: 'Invalid icon id' }, { status: 400 });
    }
    const [prefix, name] = parts;
    try {
      const res = await fetch(
        `https://api.iconify.design/${encodeURIComponent(prefix)}/${encodeURIComponent(name)}.svg?width=256&height=256`,
        { next: { revalidate: 86400 } }
      );
      if (!res.ok) {
        return NextResponse.json({ error: 'Icon SVG not found' }, { status: res.status });
      }
      const svg = await res.text();
      return NextResponse.json({ id: svgId, svg });
    } catch {
      return NextResponse.json({ error: 'Failed to fetch Iconify SVG' }, { status: 502 });
    }
  }

  // Search Iconify icons
  const query = (searchParams.get('q') || '').trim() || 'award';
  const limit = Math.min(Number(searchParams.get('limit') || 36), 60);

  if (isRestrictedContent(query)) {
    return NextResponse.json({
      icons: [],
      total: 0,
      blocked: true,
      message: '18+ or explicit keywords are restricted.',
    });
  }

  try {
    const res = await fetch(
      `https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=${limit}`,
      { next: { revalidate: 300 } }
    );
    if (!res.ok) {
      return NextResponse.json({ icons: [], total: 0 });
    }
    const data = await res.json();
    const icons: string[] = Array.isArray(data.icons) ? data.icons : [];
    return NextResponse.json({
      icons,
      total: data.total ?? icons.length,
    });
  } catch {
    return NextResponse.json({ icons: [], total: 0 });
  }
}
