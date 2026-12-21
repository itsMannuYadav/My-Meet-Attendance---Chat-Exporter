import { Marked } from 'marked';
import guide from '../../../docs/USER_GUIDE.md?raw';
import privacy from '../../../PRIVACY_POLICY.md?raw';
import terms from '../../content/terms.md?raw';
import { Button, Shell } from '../components/parts';
import { Closing, Faq } from '../sections/Faq';
import { Features } from '../sections/Features';
import { Hero } from '../sections/Hero';
import { Preview } from '../sections/Preview';
import { Privacy } from '../sections/Privacy';
import { Problem } from '../sections/Problem';
import { Steps } from '../sections/Steps';
import { site } from '../site.config';

const slug = (text: string) => text.toLowerCase().replace(/<[^>]+>/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const marked = new Marked({
  renderer: {
    heading({ tokens, depth, text }) { return `<h${depth} id="${slug(text)}">${this.parser.parseInline(tokens)}</h${depth}>`; },
    table(token) {
      const row = (cells: typeof token.header, tag: string) => `<tr>${cells.map((c) => `<${tag}>${this.parser.parseInline(c.tokens)}</${tag}>`).join('')}</tr>`;
      return `<div class="table"><table><thead>${row(token.header, 'th')}</thead><tbody>${token.rows.map((r) => row(r, 'td')).join('')}</tbody></table></div>`;
    },
  },
});
const Markdown = ({ text }: { text: string }) => <div dangerouslySetInnerHTML={{ __html: marked.parse(text, { async: false }) }} />;

export function HomePage() {
  return <Shell><Hero /><Problem /><Features /><Steps /><Preview /><Privacy /><Faq /><Closing /></Shell>;
}

export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  return <Shell><article className="wrap prose"><Markdown text={kind === 'privacy' ? privacy : terms} /></article></Shell>;
}

function Install() {
  const { chrome, edge } = site.stores;
  return (
    <section id="install">
      <h2>Install</h2>
      {(chrome || edge) && <p>{chrome && <a href={chrome}>Add to Chrome</a>}{chrome && edge && ' or '}{edge && <a href={edge}>add to Microsoft Edge</a>}, then pin the My Meet icon to the toolbar.</p>}
      {!(chrome && edge) && (
        <>
          <p>{chrome || edge ? 'For the other browser, install the package by hand.' : 'The extension is not in the Chrome or Edge store yet, so it is installed by hand for now.'} It takes about two minutes and needs version 116 or later.</p>
          <div className="cta-row">
            <a className="button primary" href="./downloads/my-meet-chrome.zip" download>Download for Chrome</a>
            <a className="button plain" href="./downloads/my-meet-edge.zip" download>Download for Edge</a>
          </div>
          <ol>
            <li>Unzip the file into a folder you will keep. The browser loads the extension from there.</li>
            <li>Open <code>chrome://extensions</code> in Chrome, or <code>edge://extensions</code> in Edge.</li>
            <li>Turn on <strong>Developer mode</strong>.</li>
            <li>Choose <strong>Load unpacked</strong> and select the unzipped folder.</li>
            <li>Pin the My Meet icon to the toolbar.</li>
          </ol>
          <p>An extension installed this way does not update by itself. To update, replace the folder’s contents and press the reload button on the extensions page.</p>
        </>
      )}
    </section>
  );
}

export function DocsPage() {
  const sections = [...guide.matchAll(/^## (.+)$/gm)].map((m) => m[1]!);
  return (
    <Shell>
      <div className="wrap docs">
        <nav aria-label="On this page"><a href="#install">Install</a>{sections.map((s) => <a key={s} href={`#${slug(s)}`}>{s}</a>)}<a href="#contact">Contact</a></nav>
        <article className="prose">
          <h1>Documentation</h1>
          <Install />
          <Markdown text={guide} />
          <section id="contact">
            <h2>Contact</h2>
            {site.contact
              ? <p>For help or privacy requests: <a href={site.contact.href}>{site.contact.label}</a>. Please do not send files that contain other people’s names or messages.</p>
              : <p>A contact address will be published here before the extension appears in a store. Until then, contact the person who gave you the extension.</p>}
          </section>
        </article>
      </div>
    </Shell>
  );
}

export function NotFoundPage() {
  return <Shell><div className="wrap prose not-found"><h1>This page does not exist</h1><p>The address may be mistyped, or the page has moved.</p><Button href="./index.html">Go to the home page</Button></div></Shell>;
}
