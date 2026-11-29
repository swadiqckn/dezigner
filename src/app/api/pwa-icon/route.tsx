import { ImageResponse } from 'next/og';
import { NextRequest } from 'next/server';
import { faWandMagicSparkles } from '@fortawesome/free-solid-svg-icons';

export const runtime = 'nodejs';

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const rawSize = Number(searchParams.get('size') || '512');
  const size = rawSize === 192 ? 192 : 512;

  const [vbW, vbH, , , svgPathData] = faWandMagicSparkles.icon;
  const pathD = Array.isArray(svgPathData) ? svgPathData[0] : svgPathData;
  const iconSize = Math.round(size * 0.56);
  const radius = Math.round(size * 0.22);

  return new ImageResponse(
    (
      <div
        style={{
          width: `${size}px`,
          height: `${size}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: `${radius}px`,
          background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
        }}
      >
        <svg
          width={iconSize}
          height={iconSize}
          viewBox={`0 0 ${vbW} ${vbH}`}
          fill="#FFFFFF"
        >
          <path d={pathD} />
        </svg>
      </div>
    ),
    {
      width: size,
      height: size,
    }
  );
}
