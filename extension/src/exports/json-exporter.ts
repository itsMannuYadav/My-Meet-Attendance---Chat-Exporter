import { PRODUCT_NAME } from '../shared/constants';
import type { SessionBundle } from '../shared/types';

/** Everything stored, unmodified, with corrections listed separately from the original data. */
export function backupJson(bundles: SessionBundle[], now: number): string {
  return JSON.stringify({ product: PRODUCT_NAME, format: 1, exportedAt: new Date(now).toISOString(), meetings: bundles }, null, 2);
}
