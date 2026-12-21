import { CircleCheck, ExternalLink } from 'lucide-react';
import { giveConsent } from '../database/preferences';
import { Brand } from '../ui/components/Bits';
import { Disclosure } from '../ui/components/Disclosure';
import { useFeedback } from '../ui/components/Feedback';
import { useConsent } from '../ui/hooks/data';
import { mount } from '../ui/mount';
import './onboarding.css';

const STEPS = [
  ['Join a Google Meet call', 'Use Meet in this browser as usual. If a Meet tab was open before you installed the extension, refresh it once.'],
  ['Start capture', 'Choose Start capture on the Meet page, or click the My Meet icon in the toolbar. A sign stays on the Meet page while anything is being saved, and you can pause or stop at any time.'],
  ['Open the chat panel', 'Meet only shows messages while its chat panel is open, so open it at least now and then. Messages stay saved after they disappear from Meet.'],
  ['Let attendance build up', 'My Meet watches who appears in the call. In larger meetings, keep the People panel open so more participants can be seen.'],
  ['Know the limits', 'Messages sent before you joined cannot be recovered. People who were already there are marked Estimated, because their real join time is unknown. If Google changes the Meet page, capture may stop working until the extension is updated.'],
  ['Export', 'Download the chat as TXT and attendance as CSV from the dashboard, during the meeting or any time later.'],
] as const;

function Welcome() {
  const consent = useConsent();
  const { toast } = useFeedback();
  const agree = async () => {
    await giveConsent();
    toast('You can now start capture in any meeting');
  };
  return (
    <main className="welcome">
      <Brand />
      <header className="stack tight">
        <h1>Keep a proper record of your meetings</h1>
        <p className="lead muted">My Meet saves the chat and who attended your Google Meet calls, so you can look them up or export them later. Here is how it works.</p>
      </header>
      <div className="cols">
        <ol className="steps">{STEPS.map(([title, text]) => <li key={title}><h2>{title}</h2><p>{text}</p></li>)}</ol>
        <section className="card agree stack" aria-labelledby="agree-title">
          <h2 id="agree-title">What is saved, and where</h2>
          <Disclosure />
          {consent ? (
            <>
              <p className="row"><CircleCheck size={18} color="#188038" aria-hidden /><b>You have agreed. Capture is ready.</b></p>
              <a className="btn primary wide" href="https://meet.google.com/" target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Open Google Meet</a>
              <p className="small muted">You can withdraw this in Settings.</p>
            </>
          ) : (
            <>
              <button className="btn primary wide" disabled={consent === null} onClick={() => void agree()}>I agree, allow capture</button>
              <p className="small muted">Nothing is saved until you agree and then start capture yourself.</p>
            </>
          )}
        </section>
      </div>
    </main>
  );
}

mount(<Welcome />);
