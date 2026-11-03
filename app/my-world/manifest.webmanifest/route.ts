export function GET() {
  return Response.json(
    {
      id: '/my-world',
      start_url: '/my-world',
      scope: '/my-world',
      name: 'My World · Personal planner',
      short_name: 'My World',
      display: 'standalone',
      background_color: '#f4f1e7',
      theme_color: '#244a40',
      icons: [
        { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
      ]
    },
    { headers: { 'Content-Type': 'application/manifest+json' } }
  );
}
