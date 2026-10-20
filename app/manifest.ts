import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { name: 'Dung Life OS', short_name: 'Life OS', description: 'Learning, habits, planning and progress.',
    start_url: '/', display: 'standalone', background_color: '#0b1425', theme_color: '#0b1528',
    icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }] };
}
