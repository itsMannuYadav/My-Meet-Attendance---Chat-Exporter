import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Notice } from './components/Bits';
import { FeedbackProvider } from './components/Feedback';
import './styles/base.css';
import './styles/app.css';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="page stack">
        <Notice kind="error">This screen stopped working. Your saved meetings are not affected.</Notice>
        <button className="btn primary" onClick={() => location.reload()}>Reload</button>
      </main>
    );
  }
}

export function mount(page: ReactNode): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode><Boundary><FeedbackProvider>{page}</FeedbackProvider></Boundary></StrictMode>,
  );
}
