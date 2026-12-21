import { CircleAlert, CircleCheck } from 'lucide-react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';

interface ConfirmOptions {
  title: string;
  body: ReactNode;
  action: string;
  danger?: boolean;
}

interface Feedback {
  toast(message: string, kind?: 'ok' | 'error'): void;
  confirm(options: ConfirmOptions): Promise<boolean>;
}

const Context = createContext<Feedback | null>(null);

export function useFeedback(): Feedback {
  const value = useContext(Context);
  if (!value) throw new Error('FeedbackProvider is missing');
  return value;
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Array<{ id: number; message: string; kind: 'ok' | 'error' }>>([]);
  const [question, setQuestion] = useState<(ConfirmOptions & { answer: (yes: boolean) => void }) | null>(null);
  const next = useRef(0);

  const toast = useCallback<Feedback['toast']>((message, kind = 'ok') => {
    const id = next.current++;
    setToasts((all) => [...all.slice(-2), { id, message, kind }]);
    setTimeout(() => setToasts((all) => all.filter((t) => t.id !== id)), kind === 'error' ? 8000 : 4000);
  }, []);
  const confirm = useCallback<Feedback['confirm']>(
    (options) => new Promise((resolve) => setQuestion({ ...options, answer: resolve })), [],
  );
  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  const close = (yes: boolean) => {
    question?.answer(yes);
    setQuestion(null);
  };

  return (
    <Context.Provider value={value}>
      {children}
      {question && (
        <Dialog title={question.title} onClose={() => close(false)}>
          <div className="muted">{question.body}</div>
          <div className="actions">
            <button className="btn" onClick={() => close(false)}>Cancel</button>
            <button className={`btn ${question.danger ? 'danger' : 'primary'}`} onClick={() => close(true)}>{question.action}</button>
          </div>
        </Dialog>
      )}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.kind}`}>{t.kind === 'ok' ? <CircleCheck aria-hidden /> : <CircleAlert aria-hidden />}{t.message}</div>
        ))}
      </div>
    </Context.Provider>
  );
}

/** Native dialog: focus trapping, Escape and focus return come from the browser. */
export function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div className="stack tight">
        <h2>{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
