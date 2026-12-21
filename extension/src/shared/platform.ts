/** The few browser APIs that could differ between Chrome and Edge, or be missing, in one place. */

export function canOpenSidePanel(): boolean {
  return typeof chrome.sidePanel?.open === 'function';
}

/** Must be called straight from a click: browsers reject it otherwise. Falls back to a normal tab. */
export async function openDashboard(tabId?: number, windowId?: number): Promise<void> {
  try {
    if (!canOpenSidePanel()) throw new Error('side panel unavailable');
    if (windowId !== undefined) await chrome.sidePanel.open({ windowId });
    else if (tabId !== undefined) await chrome.sidePanel.open({ tabId });
    else throw new Error('no target');
  } catch {
    await openPage('src/sidepanel/index.html');
  }
}

export async function openPage(path: string): Promise<void> {
  await chrome.tabs.create({ url: chrome.runtime.getURL(path) });
}

/** Resolves once the browser has finished writing the file, with the name it actually used. */
export async function download(filename: string, content: string, type: string): Promise<string> {
  const url = URL.createObjectURL(new Blob([content], { type: `${type};charset=utf-8` }));
  try {
    const id = await chrome.downloads.download({ url, filename, conflictAction: 'uniquify', saveAs: false });
    await finished(id);
    const [item] = await chrome.downloads.search({ id });
    return item?.filename.split(/[\\/]/).pop() ?? filename;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function finished(id: number): Promise<void> {
  return new Promise((resolve, reject) => {
    const settle = (state?: string, error?: string) => {
      if (state !== 'complete' && state !== 'interrupted') return;
      chrome.downloads.onChanged.removeListener(listener);
      if (state === 'complete') resolve();
      else reject(new Error(error === 'USER_CANCELED' ? 'Download cancelled.' : 'The browser could not save the file. Your records are safe; try again.'));
    };
    const listener = (delta: chrome.downloads.DownloadDelta) => {
      if (delta.id === id) settle(delta.state?.current, delta.error?.current);
    };
    chrome.downloads.onChanged.addListener(listener);
    // Small files can finish before the listener is attached.
    void chrome.downloads.search({ id }).then(([item]) => settle(item?.state, item?.error));
  });
}
