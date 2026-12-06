import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

/** robots.txt, sitemap.xml and absolute social-image URLs from VITE_SITE_URL. */
function seo(siteUrl: string): Plugin {
  const site = siteUrl.replace(/\/$/, '');
  const routes = ['/', '/skilltwin', '/skilltwin/signup', '/skilltwin/signin', '/privacy', '/terms'];
  return {
    name: 'kurova-seo',
    transformIndexHtml(html) {
      return site ? html.replace(/content="\/og-image\.jpg"/g, `content="${site}/og-image.jpg"`) : html;
    },
    generateBundle() {
      const robots = ['User-agent: *', 'Allow: /', 'Disallow: /app', site ? `Sitemap: ${site}/sitemap.xml` : ''].filter(Boolean).join('\n');
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots + '\n' });
      if (site) {
        const urls = routes.map((r) => `  <url><loc>${site}${r === '/' ? '/' : r}</loc></url>`).join('\n');
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`,
        });
      }
    },
  };
}

// `vite build --mode preview` produces a self-contained build with relative
// asset paths and hash routing, so it can be hosted under any sub-path.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const isPreview = mode === 'preview';

  return {
    base: isPreview ? './' : '/',
    plugins: [react(), tailwindcss(), seo(isPreview ? '' : (env.VITE_SITE_URL ?? ''))],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    define: {
      'import.meta.env.VITE_ROUTER_MODE': JSON.stringify(isPreview ? 'hash' : (env.VITE_ROUTER_MODE ?? 'browser')),
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      chunkSizeWarningLimit: 1200,
      rolldownOptions: {
        output: {
          codeSplitting: {
            // React is grouped first (highest priority) so lazily loaded
            // groups such as three.js never absorb it as a dependency.
            groups: [
              { name: 'vendor-react', priority: 40, test: /node_modules[\\/](react|react-dom|scheduler|react-router|cookie|set-cookie-parser)[\\/]/ },
              { name: 'vendor-supabase', priority: 30, test: /node_modules[\\/]@supabase[\\/]/ },
              { name: 'vendor-gsap', priority: 20, test: /node_modules[\\/](gsap|@gsap)[\\/]/ },
              { name: 'vendor-three', priority: 10, test: /node_modules[\\/](three|@react-three|three-stdlib|camera-controls|maath|zustand|its-fine|suspend-react|react-use-measure|@monogrid|troika-[a-z-]+|meshline|stats-gl|tunnel-rat|detect-gpu|hls\.js|three-mesh-bvh|@use-gesture)[\\/]/ },
            ],
          },
        },
      },
    },
  };
});
