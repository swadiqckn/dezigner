import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Dezigner — Poster Designer Studio',
    short_name: 'Dezigner',
    description:
      'Professional browser-based poster maker and graphic designer studio.',
    start_url: '/',
    display: 'minimal-ui',
    display_override: ['minimal-ui', 'standalone'],
    background_color: '#ffffff',
    theme_color: '#7c3aed',
    orientation: 'any',
    icons: [
      {
        src: '/api/pwa-icon?size=192',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/api/pwa-icon?size=512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/api/pwa-icon?size=512',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
      {
        src: '/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
      },
    ],
    file_handlers: [
      {
        action: '/',
        accept: {
          'application/json': ['.dezign', '.dzc'],
          'application/vnd.dezigner.project+json': ['.dezign'],
          'application/vnd.dezigner.component+json': ['.dzc'],
        },
      },
    ],
  } as MetadataRoute.Manifest;
}
