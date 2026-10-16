import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';

const repoUrl = 'https://github.com/FluidityCore/curvystyle';

const config: Config = {
  title: 'CurvyStyle · Documentación',
  tagline: 'Documentación del sistema POS de CurvyStyle',
  favicon: 'img/favicon.png',

  url: process.env.DOCS_URL ?? 'http://localhost:3002',
  baseUrl: process.env.DOCS_BASE_URL ?? '/',

  organizationName: 'FluidityCore',
  projectName: 'curvystyle',

  onBrokenLinks: 'throw',
  onBrokenAnchors: 'warn',

  // `detect`: los .md se parsean como CommonMark (no MDX); solo .mdx usa MDX.
  markdown: { format: 'detect' },

  i18n: { defaultLocale: 'es', locales: ['es'] },

  stylesheets: [
    'https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&display=swap',
  ],

  presets: [
    [
      'classic',
      {
        docs: {
          // Contenido en la carpeta docs/ de la raíz del monorepo, servido en `/`.
          path: '../../docs',
          routeBasePath: '/',
          numberPrefixParser: false, // conserva /decisiones/0004-multisede en la URL
          sidebarPath: './sidebars.ts',
          editUrl: `${repoUrl}/edit/main/docs/`,
        },
        blog: false,
        pages: false,
        theme: { customCss: './src/css/custom.css' },
      } satisfies Preset.Options,
    ],
  ],

  themes: [
    [
      '@easyops-cn/docusaurus-search-local',
      {
        hashed: true,
        language: ['es'],
        indexBlog: false,
        docsRouteBasePath: '/',
        docsDir: '../../docs',
      },
    ],
  ],

  themeConfig: {
    colorMode: { respectPrefersColorScheme: true },
    navbar: {
      title: 'CurvyStyle',
      items: [{ href: repoUrl, label: 'GitHub', position: 'right' }],
    },
    footer: {
      style: 'dark',
      copyright: `CurvyStyle POS · Documentación del proyecto. © ${new Date().getFullYear()} FluidityCore.`,
      links: [
        {
          title: 'Documentación',
          items: [
            { label: 'Introducción', to: '/' },
            { label: 'Referencia de la API', to: '/api/referencia' },
            { label: 'Despliegue', to: '/operacion/despliegue' },
          ],
        },
        { title: 'Proyecto', items: [{ label: 'GitHub', href: repoUrl }] },
      ],
    },
    prism: {
      theme: prismThemes.github,
      darkTheme: prismThemes.dracula,
      additionalLanguages: ['bash', 'json', 'sql'],
    },
  } satisfies Preset.ThemeConfig,
};

export default config;
