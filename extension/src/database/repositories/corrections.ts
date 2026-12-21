import type { Correction } from '../../shared/types';
import { database } from '../indexeddb';

/** An empty name removes the correction and restores what Meet showed. */
export async function setCorrection(sessionId: string, target: Correction['target'], name: string, at: number): Promise<void> {
  const db = await database();
  if (name.trim()) await db.put('corrections', { sessionId, target, name: name.trim(), at });
  else await db.delete('corrections', [sessionId, target]);
}
