import { DatabaseBackup, Trash2 } from 'lucide-react';
import { useMemo, type ReactNode } from 'react';
import { announceChange } from '../../database/changes';
import { withdrawConsent } from '../../database/preferences';
import { listSessions, purgeExpired } from '../../database/repositories/sessions';
import { PRODUCT_NAME, TAGLINE } from '../../shared/constants';
import { openPage } from '../../shared/platform';
import { systemZone } from '../../shared/utilities/time';
import { Disclosure } from '../components/Disclosure';
import { useFeedback } from '../components/Feedback';
import { tellWorker, useExports } from '../hooks/actions';
import { useConsent, useSettings } from '../hooks/data';

function Setting({ id, label, help, children }: { id?: string; label: string; help?: ReactNode; children: ReactNode }) {
  return (
    <div className="setting">
      <div className="grow">{id ? <label htmlFor={id}>{label}</label> : <span className="label">{label}</span>}{help && <p className="small muted">{help}</p>}</div>
      {children}
    </div>
  );
}

const PERIODS = [[0, 'Until I delete them'], [7, '7 days'], [30, '30 days'], [90, '90 days'], [365, '1 year']] as const;
const ONBOARDING = 'src/onboarding/index.html';

export function SettingsPage() {
  const { settings, format, update } = useSettings();
  const consent = useConsent();
  const { toast, confirm } = useFeedback();
  const exports = useExports(format);
  const zones = useMemo(() => Intl.supportedValuesOf('timeZone'), []);

  const setAsk = async (ask: boolean) => {
    if (!ask && !(await confirm({
      title: 'Start capture without asking?', action: 'Start automatically',
      body: 'Capture will begin as soon as you join any Google Meet call. A sign stays on the Meet page the whole time, and you can pause or stop whenever you like. Remember to tell participants.',
    }))) return;
    await update({ askBeforeStart: ask });
  };
  const setRetention = async (days: number) => {
    const limit = Date.now() - days * 86_400_000;
    const affected = days ? (await listSessions()).filter((s) => s.endedAt !== null && s.lastActivityAt < limit).length : 0;
    if (affected && !(await confirm({
      title: `Delete ${affected} older ${affected === 1 ? 'meeting' : 'meetings'} now?`, action: 'Delete and apply', danger: true,
      body: `Meetings older than ${days} days will be removed now, and later ones as they reach that age. This cannot be undone.`,
    }))) return;
    await update({ retentionDays: days });
    if (await purgeExpired(days, Date.now())) announceChange(null);
    toast('Retention period saved');
  };
  const setHistory = async (keep: boolean) => {
    if (!keep && !(await confirm({
      title: 'Stop keeping past meetings?', action: 'Stop keeping', danger: true,
      body: 'All finished meetings, including those saved now, will be deleted when you next start a capture or restart the browser. Export what you need first.',
    }))) return;
    await update({ saveHistory: keep });
  };
  const deleteAll = async () => {
    const count = (await listSessions()).length;
    if (!count) return toast('There is nothing to delete');
    if (!(await confirm({
      title: 'Delete every record?', action: 'Delete everything', danger: true,
      body: `All ${count} saved ${count === 1 ? 'meeting' : 'meetings'} will be removed from this computer, and any running capture will stop. This cannot be undone.`,
    }))) return;
    const reply = await tellWorker({ type: 'data/delete-all' });
    toast(reply.ok ? 'All records deleted' : reply.message, reply.ok ? 'ok' : 'error');
  };
  const withdraw = async () => {
    if (!(await confirm({ title: 'Turn capture off?', action: 'Turn off', body: 'No new capture can start until you agree again. Saved meetings stay until you delete them.' }))) return;
    await withdrawConsent();
    toast('Capture is turned off');
  };

  return (
    <div className="stack">
      <section className="card">
        <h2>Capture</h2>
        <Setting id="detect" label="Notice when I join a meeting" help="Shows an offer to start on the Meet page. You can always start from the toolbar.">
          <input id="detect" className="switch" type="checkbox" role="switch" checked={settings.detectMeet} onChange={(e) => void update({ detectMeet: e.target.checked })} />
        </Setting>
        <Setting id="ask" label="Ask before starting capture" help={settings.detectMeet ? 'When off, capture begins as soon as you join.' : 'Turn on the setting above to change this.'}>
          <input id="ask" className="switch" type="checkbox" role="switch" disabled={!settings.detectMeet} checked={settings.askBeforeStart || !settings.detectMeet} onChange={(e) => void setAsk(e.target.checked)} />
        </Setting>
      </section>

      <section className="card">
        <h2>Times and exports</h2>
        <Setting id="zone" label="Time zone" help={settings.timezone === 'auto' ? systemZone() : undefined}>
          <select id="zone" className="field" value={settings.timezone} onChange={(e) => void update({ timezone: e.target.value })}>
            <option value="auto">This computer</option>
            {zones.map((z) => <option key={z}>{z}</option>)}
          </select>
        </Setting>
        <Setting id="time" label="Time format" help="CSV files always use 24-hour times so spreadsheets can sort them.">
          <select id="time" className="field" value={settings.timeFormat} onChange={(e) => void update({ timeFormat: e.target.value as '24h' | '12h' })}>
            <option value="24h">14:05:09</option><option value="12h">2:05:09 PM</option>
          </select>
        </Setting>
      </section>

      <section className="card">
        <h2>Saved meetings</h2>
        <Setting id="history" label="Save meeting history" help={settings.saveHistory ? 'Past meetings stay available under History.' : 'Finished meetings are deleted when the next capture starts or the browser restarts.'}>
          <input id="history" className="switch" type="checkbox" role="switch" checked={settings.saveHistory} onChange={(e) => void setHistory(e.target.checked)} />
        </Setting>
        <Setting id="keep" label="Keep meetings">
          <select id="keep" className="field" disabled={!settings.saveHistory} value={settings.retentionDays} onChange={(e) => void setRetention(Number(e.target.value))}>
            {PERIODS.map(([days, label]) => <option key={days} value={days}>{label}</option>)}
          </select>
        </Setting>
        <Setting label="Export all meeting data" help="One JSON file with everything that is stored.">
          <button className="btn" onClick={() => void exports.everything()}><DatabaseBackup aria-hidden />Export</button>
        </Setting>
        <Setting label="Delete all local records" help="To delete a single meeting, use History.">
          <button className="btn danger" onClick={() => void deleteAll()}><Trash2 aria-hidden />Delete</button>
        </Setting>
      </section>

      <section className="card stack">
        <h2>Privacy</h2>
        <Disclosure />
        {consent === true && <button className="btn" onClick={() => void withdraw()}>Withdraw my agreement</button>}
        {consent === false && <button className="btn primary" onClick={() => void openPage(ONBOARDING)}>Review and agree</button>}
      </section>

      <section className="card stack tight">
        <h2>About</h2>
        <p><b>{PRODUCT_NAME}</b><br /><span className="muted">{TAGLINE}</span></p>
        <p className="small muted">Version {chrome.runtime.getManifest().version}. An independent product, not made or endorsed by Google. Google Meet is a trademark of Google LLC.</p>
        <button className="btn quiet" style={{ justifySelf: 'start' }} onClick={() => void openPage(ONBOARDING)}>How it works</button>
      </section>
    </div>
  );
}
