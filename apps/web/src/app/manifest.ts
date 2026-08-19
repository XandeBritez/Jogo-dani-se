import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Fodinha',
    short_name: 'Fodinha',
    description: 'Jogo de cartas em tempo real. Chute suas vazas e não erre.',
    start_url: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#0e1512',
    theme_color: '#0e1512',
    icons: [
      { src: '/icone.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
}
