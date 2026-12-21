import { useState } from 'react';
import { announceChange } from '../../database/changes';
import { setCorrection } from '../../database/repositories/corrections';
import { OWN_SENDER, UNKNOWN_SENDER } from '../../shared/constants';
import type { StoredMessage } from '../../shared/types';
import { Dialog, useFeedback } from './Feedback';

export interface RenameTarget {
  /** Name Meet showed, or null when the sender is unknown. */
  original: string | null;
  current: string;
  message?: StoredMessage;
}

/** Corrects a displayed name. The captured name is kept and shown here. */
export function RenameDialog({ sessionId, target, onClose }: { sessionId: string; target: RenameTarget; onClose: () => void }) {
  const { toast } = useFeedback();
  const { original, message } = target;
  const [name, setName] = useState(target.current === UNKNOWN_SENDER || target.current === OWN_SENDER ? '' : target.current);
  const [onlyThis, setOnlyThis] = useState(original === null);
  const corrected = target.current !== (original ?? UNKNOWN_SENDER);

  const save = async (value: string) => {
    if (message && (onlyThis || !value)) await setCorrection(sessionId, `msg:${message.key}`, value, Date.now());
    if (original !== null && (!onlyThis || !value)) await setCorrection(sessionId, `name:${original}`, value, Date.now());
    announceChange(sessionId);
    toast(value ? `Name shown as ${value}` : 'Original name restored');
    onClose();
  };

  return (
    <Dialog title="Correct this name" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void save(name.trim()); }}>
        <p className="muted small">
          {original === null ? 'Google Meet did not show who sent this message.' : original === OWN_SENDER ? 'This is your own message. Google Meet did not show your name, so enter it once for all your messages in this meeting.' : <>Google Meet showed <b>{original}</b>. That original stays in the record.</>}
        </p>
        <label className="stack tight" style={{ marginTop: 12 }}>
          <span className="small muted">Name to show in lists and exports</span>
          <input className="field" value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoFocus />
        </label>
        {message && original !== null && (
          <label className="row small" style={{ marginTop: 10 }}>
            <input type="checkbox" checked={onlyThis} onChange={(e) => setOnlyThis(e.target.checked)} /> Only for this message
          </label>
        )}
        <div className="actions">
          {corrected && <button type="button" className="btn quiet" onClick={() => void save('')}>Restore original</button>}
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={!name.trim()}>Save name</button>
        </div>
      </form>
    </Dialog>
  );
}
