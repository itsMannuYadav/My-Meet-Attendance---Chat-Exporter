import { Pause, Play } from 'lucide-react';
import { Bubble, PanelMock } from '../components/product';
import { Button, GetExtension } from '../components/parts';

export function Hero() {
  return (
    <section className="hero">
      <div className="hero-lanes" aria-hidden>{[...Array(7)].map((_, i) => <i key={i} />)}</div>
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <h1><span>Your Google Meet Conversations.</span> <span>Never Lost Again.</span></h1>
          <p className="lead">Capture meeting chats, organise participant attendance and export your meeting records — all from one simple browser extension.</p>
          <div className="cta-row"><GetExtension /><Button kind="plain" href="#features">Explore Features</Button></div>
          <p className="hero-note">For Chrome and Microsoft Edge. No account, no server.</p>
        </div>
        <div className="hero-product demo">
          <PanelMock />
          <div className="demo-bar">
            <p data-caption>Capture, review and export, all from one panel.</p>
            <button type="button"><Pause className="when-playing" aria-hidden /><Play className="when-paused" aria-hidden /><span>Play demo</span></button>
            <small>Sample data. Tap the panel to try it yourself.</small>
          </div>
          <div className="hero-chat" aria-hidden>
            <small>Chat in Google Meet</small>
            <Bubble name="Priya Singh" time="09:22:15" text="Is the critical angle always measured from the normal?" />
            <Bubble name="Anil Kapoor" time="09:22:48" text="Correct, always from the normal." self />
          </div>
          <svg className="demo-cursor" viewBox="0 0 24 24" width="30" height="30" aria-hidden><path d="M5 2.5v17.2l4.6-4.3 2.9 6.4 3-1.4-2.9-6.2h6.2z" /></svg>
        </div>
      </div>
    </section>
  );
}
