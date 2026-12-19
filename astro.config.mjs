// @ts-check
import { defineConfig } from 'astro/config';
import starlight from '@astrojs/starlight';

export default defineConfig({
  site: 'https://rattlehandbook.com',
  integrations: [
    starlight({
      title: 'Rattle Handbook',
      description: 'An unofficial, community guide to the Rattle programming language: install, contracts, proofs and AnTT, explained plainly.',
      lastUpdated: false,
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: 'https://rattlehandbook.com/og.png' } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
        { tag: 'meta', attrs: { name: 'twitter:image', content: 'https://rattlehandbook.com/og.png' } },
        { tag: 'link', attrs: { rel: 'alternate', type: 'text/plain', href: '/llms.txt', title: 'llms.txt' } },
      ],
      social: [{ icon: 'github', label: 'Rattle on GitHub', href: 'https://github.com/anthropics/rattle' }],
      components: { Banner: './src/components/Banner.astro', Footer: './src/components/Footer.astro', Head: './src/components/Head.astro' },
      customCss: ['./src/styles/custom.css'],
      sidebar: [
        { label: 'Start here', items: [
          { label: 'What is Rattle?', slug: 'guides/what-is-rattle' },
          { label: 'Install and build', slug: 'guides/install' },
          { label: 'Your first verified program', slug: 'guides/first-program' },
        ]},
        { label: 'Concepts', items: [
          { label: 'Contracts', slug: 'guides/contracts' },
          { label: 'AnTT basics', slug: 'guides/antt-basics' },
        ]},
        { label: 'Reference', items: [
          { label: 'Common errors and proof goals', slug: 'reference/errors' },
          { label: 'Cheatsheet', slug: 'reference/cheatsheet' },
          { label: 'FAQ', slug: 'faq' },
        ]},
      ],
    }),
  ],
});
