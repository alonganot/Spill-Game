import { describe, expect, it } from 'vitest';
import { applyAction, createBattle, previewTicks, type BattleConfig, type BattleState } from '../engine';
import { noopRng, patchEnemy, testConfig } from '../engine/testUtils';
import { listenForPreview, NO_SOURCES, previewedSpell, stillToTick, type PreviewSources } from './spellPreview';
import { buildTimeline } from './timeline';

/** Something on the page: inside a card, on an enemy, on a button, or nowhere in particular. */
function element({ card = null as string | null, enemy = false, button = false, ring = false } = {}) {
  return Object.assign(new EventTarget(), {
    closest: (selector: string) =>
      (selector === '[data-preview]' && card !== null) || (selector === '.enemy' && enemy) || (selector === 'button' && button)
        ? { getAttribute: () => card }
        : null,
    matches: (selector: string) => selector === ':focus-visible' && ring,
  });
}

const fire = element({ card: 'fire' });
const splash = element({ card: 'splash' });
const elsewhere = element();

function page() {
  const target = new EventTarget();
  let sources: PreviewSources = NO_SOURCES;
  let lifted = false;
  const stop = listenForPreview(target, () => lifted, (change) => (sources = change(sources)));
  const send = (type: string, on: EventTarget, extra: object) => {
    const event = Object.assign(new Event(type), extra);
    Object.defineProperty(event, 'target', { value: on });
    target.dispatchEvent(event);
  };
  const press = (on: EventTarget, pointerType: string) => {
    send('pointerover', on, { pointerType });
    send('pointerdown', on, { pointerType });
    send('click', on, { detail: 1 });
  };
  return {
    stop,
    sources: () => sources,
    lift: () => (lifted = true),
    hover: (on: EventTarget, pointerType = 'mouse') => send('pointerover', on, { pointerType }),
    leave: () => send('pointerout', fire, { pointerType: 'mouse', relatedTarget: null }),
    tap: (on: EventTarget) => press(on, 'touch'),
    click: (on: EventTarget) => press(on, 'mouse'),
    keyClick: (on: EventTarget) => send('click', on, { detail: 0 }),
    focus: (on: EventTarget) => send('focusin', on, {}),
    blur: () => send('focusout', fire, { relatedTarget: null }),
  };
}

describe('previewedSpell', () => {
  const all = { hovered: 'a', tapped: 'b', focused: 'c' };

  it('goes by the mouse, then the tapped card, then focus, then the keyboard cursor', () => {
    const listed = ['a', 'b', 'c', 'd'];
    expect(previewedSpell(all, 'd', listed)).toBe('a');
    expect(previewedSpell({ ...all, hovered: null }, 'd', listed)).toBe('b');
    expect(previewedSpell({ ...NO_SOURCES, focused: 'c' }, 'd', listed)).toBe('c');
    expect(previewedSpell(NO_SOURCES, 'd', listed)).toBe('d');
    expect(previewedSpell(NO_SOURCES, null, listed)).toBeNull();
  });

  it('skips a card that is no longer in the list', () => {
    expect(previewedSpell(all, 'd', ['c', 'd'])).toBe('c');
    expect(previewedSpell(all, null, [])).toBeNull();
  });
});

describe('stillToTick', () => {
  const foe = (id: string) => ({ id, maxHp: 60, intents: [{ type: 'block' as const, amount: 1 }] });
  const config: BattleConfig = testConfig({ enemies: [foe('a'), foe('b')], mastery: { backdraft: 2 } });

  it('counts down to the HP the turn leaves, tick by tick, then shows the next turn without the Curse', () => {
    let state: BattleState = createBattle(config, noopRng).state;
    state = patchEnemy(state, { statuses: { poison: 5, burn: 2 }, ignite: 2, cursed: true }, 0);
    state = patchEnemy(state, { statuses: { poison: 3, burn: 0 } }, 1);
    const ended = applyAction(state, { type: 'endTurn' }, config, noopRng);
    if (!ended.ok) throw new Error(ended.error);
    const promised = previewTicks(state.enemies[0]!, config).remainingHp;
    const steps = buildTimeline(state, ended.events, ended.state, config.status);
    const own = ended.events.flatMap((e, i) => (e.type === 'damaged' && e.enemy === 0 ? [i] : []));
    // Poison, then Burn three times.
    expect(own).toHaveLength(4);
    const at = (index: number) => {
      const { enemy, burned } = stillToTick({ ...state.enemies[0]!, ...steps[index]!.enemies[0] }, 0, ended.events, index);
      return previewTicks(enemy, config, burned);
    };
    expect(own.map((index) => at(index).remainingHp)).toEqual([promised, promised, promised, promised]);
    const next = at(ended.events.findIndex((e) => e.type === 'damaged' && e.enemy === 1));
    expect(next).toMatchObject({ poisonDamage: 4, burnDamage: 0, curseBonusDamage: 0, remainingHp: promised - 4 });
  });
});

describe('listenForPreview', () => {
  it('follows the mouse from card to card and out of the window', () => {
    const p = page();
    p.hover(fire);
    expect(p.sources().hovered).toBe('fire');
    p.hover(splash);
    expect(p.sources().hovered).toBe('splash');
    p.hover(elsewhere);
    expect(p.sources().hovered).toBeNull();
    p.hover(fire);
    p.leave();
    expect(p.sources().hovered).toBeNull();
  });

  it('never takes a touch for a hover, and a touch ends the hover', () => {
    const p = page();
    p.hover(fire, 'touch');
    expect(p.sources().hovered).toBeNull();
    p.hover(fire);
    p.tap(splash);
    expect(p.sources()).toEqual({ hovered: null, tapped: 'splash', focused: null });
  });

  it('shows a tapped card until it, or anything but an enemy, is tapped', () => {
    const p = page();
    p.tap(fire);
    p.tap(element({ enemy: true, button: true }));
    expect(p.sources().tapped).toBe('fire');
    p.tap(splash);
    expect(p.sources().tapped).toBe('splash');
    p.tap(splash);
    expect(p.sources().tapped).toBeNull();
    p.tap(fire);
    p.tap(elsewhere);
    expect(p.sources().tapped).toBeNull();
  });

  it("keeps a card's preview when the tap was for one of its buttons, or placed a lifted drop", () => {
    const p = page();
    const slot = element({ card: 'fire', button: true });
    p.tap(slot);
    p.tap(slot);
    expect(p.sources().tapped).toBe('fire');
    p.lift();
    p.tap(fire);
    expect(p.sources().tapped).toBe('fire');
  });

  it('never keeps a card a mouse or a key clicked', () => {
    const p = page();
    p.click(fire);
    p.keyClick(fire);
    expect(p.sources().tapped).toBeNull();
  });

  it("follows the keyboard's focus, not a clicked button's", () => {
    const p = page();
    p.focus(element({ card: 'fire' }));
    expect(p.sources().focused).toBeNull();
    p.focus(element({ card: 'fire', ring: true }));
    expect(p.sources().focused).toBe('fire');
    p.focus(element({ ring: true }));
    expect(p.sources().focused).toBeNull();
    p.focus(element({ card: 'fire', ring: true }));
    p.blur();
    expect(p.sources().focused).toBeNull();
  });

  it('stops listening', () => {
    const p = page();
    p.stop();
    p.hover(fire);
    expect(p.sources()).toEqual(NO_SOURCES);
  });
});
