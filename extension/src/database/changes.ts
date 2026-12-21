/** Tells every open extension page that stored records changed. Carries ids only, never content. */
const CHANNEL = 'my-meet-changes';

export type Change = { sessionId: string | null };

let sender: BroadcastChannel | null = null;

export function announceChange(sessionId: string | null): void {
  sender ??= new BroadcastChannel(CHANNEL);
  sender.postMessage({ sessionId } satisfies Change);
}

export function onChange(listener: (change: Change) => void): () => void {
  const channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (e: MessageEvent<Change>) => listener(e.data);
  return () => channel.close();
}
