import { useMemo } from 'react';
import { announceChange } from '../../database/changes';
import { getBundle, listSessions, recordExport } from '../../database/repositories/sessions';
import { attendanceCsv, attendanceFilename, attendanceTsv } from '../../exports/csv-exporter';
import { backupJson } from '../../exports/json-exporter';
import { chatBody, chatFilename, chatTxt, isLive } from '../../exports/txt-exporter';
import { fail, type CaptureCommand, type Reply, type ToWorker } from '../../shared/messages';
import { download, openPage } from '../../shared/platform';
import type { ExportEntry, SessionBundle } from '../../shared/types';
import { isoDate, type TimeFormat } from '../../shared/utilities/time';
import { useFeedback } from '../components/Feedback';

export async function tellWorker(message: ToWorker): Promise<Reply> {
  try {
    return (await chrome.runtime.sendMessage(message)) as Reply;
  } catch {
    return fail('storage', 'The extension did not respond. Close this panel and open it again.');
  }
}

export function useCapture(): (tabId: number, command: CaptureCommand) => Promise<boolean> {
  const { toast } = useFeedback();
  return async (tabId, command) => {
    const reply = await tellWorker({ type: 'capture/command', tabId, command });
    if (reply.ok) {
      toast({ start: 'Capture started', pause: 'Capture paused', resume: 'Capture resumed', stop: 'Capture stopped. The record is saved.', discard: 'Discarded' }[command]);
      return true;
    }
    if (reply.code === 'no-consent') await openPage('src/onboarding/index.html');
    else toast(reply.message, 'error');
    return false;
  };
}

export interface ExportActions {
  chat(b: SessionBundle): Promise<void>;
  attendance(b: SessionBundle): Promise<void>;
  both(b: SessionBundle): Promise<void>;
  copyChat(b: SessionBundle): Promise<void>;
  copyAttendance(b: SessionBundle): Promise<void>;
  copyText(text: string, done: string): Promise<void>;
  everything(): Promise<void>;
}

export function useExports(format: TimeFormat): ExportActions {
  const { toast } = useFeedback();
  return useMemo(() => {
    const attempt = async (work: () => Promise<string>) => {
      try {
        toast(await work());
      } catch (error) {
        toast(error instanceof Error ? error.message : 'Something went wrong. Your records are safe.', 'error');
      }
    };
    const save = async (b: SessionBundle, kind: ExportEntry['kind']): Promise<string> => {
      const [name, content, type] = kind === 'chat-txt'
        ? [chatFilename(b, format), chatTxt(b, format), 'text/plain']
        : [attendanceFilename(b, format), attendanceCsv(b, format), 'text/csv'];
      const filename = await download(name, content, type);
      await recordExport(b.session.id, { at: Date.now(), kind, filename });
      announceChange(b.session.id);
      return filename;
    };
    // The screen may be a moment behind during a meeting, so exports always read the database.
    const fresh = async (b: SessionBundle) => (await getBundle(b.session.id)) ?? b;
    const suffix = (b: SessionBundle) => (isLive(b) ? '. The meeting is still live, so it may change.' : '');
    const copyText = (text: string, done: string) => attempt(async () => {
      await navigator.clipboard.writeText(text);
      return done;
    });
    return {
      copyText,
      chat: (b) => attempt(async () => `Saved ${await save(await fresh(b), 'chat-txt')}${suffix(b)}`),
      attendance: (b) => attempt(async () => `Saved ${await save(await fresh(b), 'attendance-csv')}${suffix(b)}`),
      both: (b) => attempt(async () => {
        const latest = await fresh(b);
        await save(latest, 'chat-txt');
        await save(latest, 'attendance-csv');
        return `Saved chat and attendance${suffix(b)}`;
      }),
      copyChat: async (b) => copyText(chatBody(await fresh(b), format), 'Chat copied'),
      copyAttendance: async (b) => copyText(attendanceTsv(await fresh(b), format), 'Attendance copied. Paste it into a spreadsheet.'),
      everything: () => attempt(async () => {
        const bundles = (await Promise.all((await listSessions()).map((s) => getBundle(s.id)))).filter((b): b is SessionBundle => b !== null);
        if (!bundles.length) throw new Error('There are no meetings to export yet.');
        return `Saved ${await download(`MyMeet_Backup_${isoDate(Date.now(), format)}.json`, backupJson(bundles, Date.now()), 'application/json')}`;
      }),
    };
  }, [format, toast]);
}
