import { Brand } from '../ui/components/Bits';
import { mount } from '../ui/mount';
import { SettingsPage } from '../ui/pages/SettingsPage';

mount(
  <main className="page stack" style={{ maxWidth: 680, margin: '0 auto', paddingTop: 28 }}>
    <Brand />
    <h1>Settings</h1>
    <SettingsPage />
  </main>,
);
