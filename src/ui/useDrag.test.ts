import { describe, expect, it } from 'vitest';
import { createClickGate } from './useDrag';

describe('createClickGate', () => {
  it('lets plain taps through', () => {
    const gate = createClickGate();
    gate.press();
    expect(gate.allowClick()).toBe(true);
    gate.press();
    expect(gate.allowClick()).toBe(true);
  });

  it('swallows the click a drag leaves behind when it ends over the chip', () => {
    const gate = createClickGate();
    gate.press();
    gate.dragEnded();
    expect(gate.allowClick()).toBe(false);
    // Only that one.
    expect(gate.allowClick()).toBe(true);
  });

  it("doesn't eat the next tap when the drag ended off the chip (no click came to swallow)", () => {
    const gate = createClickGate();
    // Drag a chip onto the bowl: released there, so the chip gets no click.
    gate.press();
    gate.dragEnded();
    // The next tap on a chip is a real one.
    gate.press();
    expect(gate.allowClick()).toBe(true);
  });
});
