import { Menu } from 'lucide-react';
import type { ReactNode } from 'react';
import { installHref, PRODUCT, site } from '../site.config';

export function Logo() {
  return <a className="logo" href="./index.html"><img src="/logo.svg" alt="" width="30" height="30" /><span>{PRODUCT}</span></a>;
}

export function Button({ href, children, kind = 'primary' }: { href: string; children: ReactNode; kind?: 'primary' | 'plain' }) {
  return <a className={`button ${kind}`} href={href}>{children}</a>;
}

export const GetExtension = () => <Button href={installHref}>Get the Extension</Button>;

export function Nav() {
  return (
    <header className="site-nav">
      <div className="wrap nav-row">
        <Logo />
        <button className="menu-toggle" type="button" aria-expanded="false" aria-controls="nav-links"><Menu aria-hidden /><span className="sr">Menu</span></button>
        <nav id="nav-links" className="nav-links" aria-label="Main">
          <a href="./index.html#features">Features</a>
          <a href="./index.html#how-it-works">How It Works</a>
          <a href="./index.html#privacy">Privacy</a>
          <a href="./index.html#faq">FAQ</a>
          <Button href={installHref}>Download Extension</Button>
        </nav>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap footer-row">
        <div>
          <Logo />
          <p>An independent product, not made or endorsed by Google. Google Meet is a trademark of Google LLC.</p>
        </div>
        <nav aria-label="Footer">
          <a href="./index.html#features">Features</a>
          <a href="./docs.html">Documentation</a>
          <a href="./privacy.html">Privacy Policy</a>
          <a href="./terms.html">Terms of Service</a>
          <a href="./docs.html#contact">Contact</a>
        </nav>
        <p className="copyright">© 2026 {site.owner}</p>
      </div>
    </footer>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  return <><a className="skip" href="#main">Skip to content</a><Nav /><main id="main">{children}</main><Footer /></>;
}
