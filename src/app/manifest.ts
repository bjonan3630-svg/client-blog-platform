import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Chef's Table & Food Hub",
    short_name: "Chef's Hub",
    description: 'Order fresh meals, explore recipes, watch cooking reels, and book event catering.',
    start_url: '/',
    display: 'standalone',
    background_color: '#090d16',
    theme_color: '#d97706',
    orientation: 'portrait',
    icons: [
      {
        src: '/chef-logo-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  };
}
