import { renderToStaticMarkup } from 'react-dom/server';
import { FAQ } from './sections/Faq';
import { DocsPage, HomePage, LegalPage, NotFoundPage } from './pages/pages';
import { PRODUCT, site, TAGLINE } from './site.config';

const pages = {
  'index.html': {
    title: 'Google Meet Chat Exporter and Attendance Tracker | My Meet',
    description: 'Save Google Meet chat and see who attended and for how long. Export chat as TXT and attendance as CSV. Records stay on your own computer.',
    body: () => <HomePage />,
  },
  'docs.html': {
    title: 'Install and use the extension | My Meet',
    description: 'How to install My Meet, capture chat and attendance in Google Meet, export TXT and CSV files, and fix common problems.',
    body: () => <DocsPage />,
  },
  'privacy.html': {
    title: 'Privacy policy | My Meet',
    description: 'What My Meet saves, where it is stored, who can see it and how to delete it.',
    body: () => <LegalPage kind="privacy" />,
  },
  'terms.html': {
    title: 'Terms of service | My Meet',
    description: 'The terms for using the My Meet Attendance & Chat Exporter extension and website.',
    body: () => <LegalPage kind="terms" />,
  },
  '404.html': { title: 'Page not found | My Meet', description: 'This page does not exist.', body: () => <NotFoundPage /> },
};

function structuredData() {
  const app = {
    '@type': 'SoftwareApplication', name: PRODUCT, description: pages['index.html'].description, applicationCategory: 'BrowserApplication',
    operatingSystem: 'Chrome, Microsoft Edge', softwareVersion: __VERSION__, ...(site.url && { url: `${site.url}/` }),
  };
  const faq = { '@type': 'FAQPage', mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) };
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': [app, faq] }).replaceAll('<', '\\u003c');
}

export function render(file: string): { head: string; body: string } {
  const name = (file in pages ? file : 'index.html') as keyof typeof pages;
  const { title, description, body } = pages[name];
  const address = site.url && `${site.url}/${name === 'index.html' ? '' : name}`;
  const head = renderToStaticMarkup(
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      {name === '404.html' && <><base href="/" /><meta name="robots" content="noindex" /></>}
      <meta name="theme-color" content="#f8fafd" />
      <link rel="icon" href="/logo.svg" type="image/svg+xml" />
      {address && name !== '404.html' && <><link rel="canonical" href={address} /><meta property="og:url" content={address} /></>}
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={PRODUCT} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      {site.url && (
        <>
          <meta property="og:image" content={`${site.url}/images/social.png`} />
          <meta property="og:image:alt" content={`${PRODUCT}. ${TAGLINE}`} />
          <meta name="twitter:card" content="summary_large_image" />
        </>
      )}
      {name === 'index.html' && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData() }} />}
    </>,
  );
  return { head, body: renderToStaticMarkup(body()) };
}

export function extraFiles(): Record<string, string> {
  const files: Record<string, string> = {
    'robots.txt': `User-agent: *\nAllow: /\n${site.url ? `\nSitemap: ${site.url}/sitemap.xml\n` : ''}`,
  };
  if (site.url) {
    const urls = ['', 'docs.html', 'privacy.html', 'terms.html'].map((p) => `  <url><loc>${site.url}/${p}</loc></url>`).join('\n');
    files['sitemap.xml'] = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
  } else {
    console.warn('SITE_URL is not set: building without sitemap.xml, canonical links and social preview images.');
  }
  return files;
}
