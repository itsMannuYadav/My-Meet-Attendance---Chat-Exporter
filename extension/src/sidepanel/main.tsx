import { ArrowLeft, ClipboardCheck, History as HistoryIcon, LayoutDashboard, MessageSquareText, Settings as SettingsIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { sessionTitle } from '../shared/completeness';
import { Brand, Notice, Skeleton, StatusPill } from '../ui/components/Bits';
import { useExports } from '../ui/hooks/actions';
import { useBundle, useMeetTab, useSessions, useSettings } from '../ui/hooks/data';
import { mount } from '../ui/mount';
import { Attendance } from '../ui/pages/Attendance';
import { Chats } from '../ui/pages/Chats';
import { History } from '../ui/pages/History';
import { Overview } from '../ui/pages/Overview';
import { SettingsPage } from '../ui/pages/SettingsPage';

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'chats', label: 'Live chats', icon: MessageSquareText },
  { id: 'attendance', label: 'Attendance', icon: ClipboardCheck },
  { id: 'history', label: 'History', icon: HistoryIcon },
  { id: 'settings', label: 'Settings', icon: SettingsIcon },
] as const;
type TabId = (typeof TABS)[number]['id'];

function Dashboard() {
  const { tab } = useMeetTab();
  const { format } = useSettings();
  const exports = useExports(format);
  const [page, setPage] = useState<TabId>('overview');
  /** A saved meeting opened from History; null follows the live one. */
  const [opened, setOpened] = useState<string | null>(null);
  /** Keeps showing the record that just ended instead of dropping to an empty screen. */
  const [recent, setRecent] = useState<string | null>(null);
  const liveId = tab?.sessionId ?? null;
  useEffect(() => { if (liveId) setRecent(liveId); }, [liveId]);

  const idle = !liveId && tab?.phase !== 'in-call' && tab?.phase !== 'lobby';
  const id = opened ?? liveId ?? (idle ? recent : null);
  const bundle = useBundle(id);
  const sessions = useSessions();
  const go = (next: TabId) => {
    setPage(next);
    window.scrollTo(0, 0);
  };

  const record = page !== 'history' && page !== 'settings';
  return (
    <div className="app">
      <header className="top"><div className="top-row"><Brand /><StatusPill tab={tab} /></div></header>
      <nav className="tabs" aria-label="Sections">
        {TABS.map(({ id: t, label, icon: Icon }) => (
          <button key={t} aria-current={page === t ? 'page' : undefined} onClick={() => go(t)}><Icon aria-hidden />{label}</button>
        ))}
      </nav>
      <main className="page">
        {record && opened && (
          <div className="row" style={{ marginBottom: 12 }}>
            <button className="btn quiet" onClick={() => { setOpened(null); go('history'); }}><ArrowLeft aria-hidden />History</button>
            <span className="clip muted grow">{bundle.value ? `Saved meeting: ${sessionTitle(bundle.value.session)}` : ''}</span>
          </div>
        )}
        {record && bundle.failed && <Notice kind="error">This record could not be read. Restart the browser and try again.</Notice>}
        {record && id && bundle.loading && !bundle.value ? <Skeleton heights={[60, 120, 160]} /> : (
          <>
            {page === 'overview' && <Overview key={id} bundle={bundle.value} tab={tab} format={format} exports={exports} />}
            {page === 'chats' && <Chats key={id} bundle={bundle.value} format={format} exports={exports} />}
            {page === 'attendance' && <Attendance key={id} bundle={bundle.value} format={format} exports={exports} />}
          </>
        )}
        {page === 'history' && <History sessions={sessions} format={format} exports={exports} onOpen={(s) => { setOpened(s === liveId ? null : s); go('overview'); }} />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </div>
  );
}

mount(<Dashboard />);
