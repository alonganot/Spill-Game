import { expect, it, vi } from 'vitest';
import { playHaptic } from './haptics';

const mocks = vi.hoisted(() => ({ app: true, impact: vi.fn(async () => undefined) }));
vi.mock('./platform', () => ({ isMobileApp: () => mocks.app }));
vi.mock('@capacitor/haptics', () => ({ Haptics: { impact: mocks.impact }, ImpactStyle: { Light: 'LIGHT', Heavy: 'HEAVY' } }));

it('taps only in the app, and only when there is something to feel', () => {
  playHaptic(null);
  mocks.app = false;
  playHaptic('light');
  expect(mocks.impact).not.toHaveBeenCalled();
  mocks.app = true;
  playHaptic('heavy');
  expect(mocks.impact).toHaveBeenCalledExactlyOnceWith({ style: 'HEAVY' });
});
