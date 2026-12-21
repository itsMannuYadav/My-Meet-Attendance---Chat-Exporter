import { ExternalLink, PanelRight, Settings } from 'lucide-react';
import { useEffect, useState } from 'react';
import { openDashboard } from '../shared/platform';
import { stopwatch } from '../shared/utilities/time';
import { Brand, Notice, StatusPill } from '../ui/components/Bits';
import { useConsent, useMeetTab, useNow } from '../ui/hooks/data';
import { mount } from '../ui/mount';
import { CaptureControls } from '../ui/pages/Overview';
import './popup.css';

function Popup() {
  const { tab, ready } = useMeetTab();
  const consent = useConsent();
  const now = useNow(1000, tab?.capture === 'active');
  // Known in advance because the side panel may only be opened directly from the click.
  const [windowId, setWindowId] = useState<number>();
  useEffect(() => void chrome.windows.getCurrent().then((w) => setWindowId(w.id)), []);
  const dashboard = () => void openDashboard(undefined, windowId).then(() => window.close());

  if (!ready || consent === null) return <div className="popup"><Brand /></div>;
  return (
    <div className="popup">
      <div className="row">
        <Brand />
        <button className="icon-btn" title="Settings" aria-label="Settings" onClick={() => void chrome.runtime.openOptionsPage()}><Settings aria-hidden /></button>
      </div>
      {!consent && (
        <Notice kind="info">Before the first capture, read what is saved and agree to it.<a href="/src/onboarding/index.html" target="_blank">Set up</a></Notice>
      )}
      {tab ? (
        <>
          <div className="card stack tight">
            <div className="row between"><h2 className="clip">{tab.title ?? tab.code ?? 'Google Meet'}</h2><StatusPill tab={tab} /></div>
            <p className="small muted num">
              {tab.capture !== 'idle' && tab.startedAt ? `${stopwatch(now - tab.startedAt)} since capture started, ${tab.presentCount} present`
                : tab.phase === 'in-call' ? 'Nothing is being saved yet.' : 'Capture can start once you have joined.'}
            </p>
            {tab.error && <Notice kind="error">{tab.error}</Notice>}
            {tab.capture === 'active' && !tab.chatPanelOpen && <p className="small">Open the chat panel in Meet so messages can be saved.</p>}
          </div>
          {consent && <CaptureControls tab={tab} />}
        </>
      ) : (
        <div className="card stack tight">
          <h2>No active meeting detected</h2>
          <p className="small muted">If Google Meet is already open, refresh that tab once.</p>
          <a className="btn primary" href="https://meet.google.com/" target="_blank" rel="noreferrer"><ExternalLink aria-hidden />Open Google Meet</a>
        </div>
      )}
      <button className="btn wide" onClick={dashboard}><PanelRight aria-hidden />Open dashboard</button>
    </div>
  );
}

mount(<Popup />);
