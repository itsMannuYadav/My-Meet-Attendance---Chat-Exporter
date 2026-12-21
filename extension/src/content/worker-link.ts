import { fail, type Reply, type ToWorker } from '../shared/messages';

/** After an update or reload, this page still runs the old script and can no longer reach the extension. */
export function isOrphaned(): boolean {
  return !chrome.runtime?.id;
}

export async function ask<T = undefined>(message: ToWorker): Promise<Reply<T>> {
  try {
    if (isOrphaned()) throw new Error('orphaned');
    return ((await chrome.runtime.sendMessage(message)) as Reply<T> | undefined) ?? fail('storage', 'The extension did not reply.');
  } catch (error) {
    return fail('storage', isOrphaned() ? 'The extension was updated. Refresh this tab to continue.' : String(error));
  }
}
