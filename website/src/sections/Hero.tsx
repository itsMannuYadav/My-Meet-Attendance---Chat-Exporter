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
        <div className="hero-product">
          <PanelMock />
          <div className="hero-chat" aria-hidden>
            <Bubble name="Priya Singh" time="09:22:15" text="Is the critical angle always measured from the normal?" />
            <Bubble name="Anil Kapoor" time="09:22:48" text="Correct, always from the normal." self />
          </div>
          <p className="sample">Dashboard shown with sample data</p>
        </div>
      </div>
    </section>
  );
}
