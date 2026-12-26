import type { EventChoice, EventDefinition, EventOutcome } from '../engine/types';

// Mystery Events (Milestone 22.3, RULES.md §4 Mystery Events): an Event node draws one the run hasn't met yet.
// Ids and numbers only; each event's text is `event.<id>.*` in the catalogs. Every event has a choice that
// costs nothing and can't be blocked, so no event is a trap, and none can knock you out (an HP cost needs
// more HP than it takes, and an outcome's HP loss stops at 1 HP).
// `paint` paints a Secondary color drawn on arrival; only the Spillmaster's names its own (Rainbow, Milestone 30).
// Brush rewards (22.4): the Lost Brush, and the Abandoned Workshop's rummage. Numbers are first drafts, tuned in 22.4 Stage 3.

/** A choice with one sure outcome. */
function sure(id: string, cost: EventChoice['cost'], effects: EventOutcome['effects']): EventChoice {
  return { id, cost, outcomes: [{ id, weight: 1, effects }] };
}

/** Walking away: free, and nothing happens. */
const LEAVE: EventChoice = sure('leave', {}, []);

export const EVENTS: readonly EventDefinition[] = [
  // A tipped vat of paint: a rare color, but the splash dirties a face.
  { id: 'spilled_vat', choices: [sure('dip', {}, [{ type: 'paint' }, { type: 'dirty', faces: 1 }]), LEAVE] },
  // A tutor teaches for gold, or for sweat (a random spell).
  {
    id: 'wandering_tutor',
    choices: [
      sure('lesson', { gold: 30 }, [{ type: 'upgrade', pick: 'choose' }]),
      sure('drill', { hp: 8 }, [{ type: 'upgrade', pick: 'random' }]),
      LEAVE,
    ],
  },
  // Coins at the bottom of a stinging puddle.
  { id: 'coin_puddle', choices: [sure('wade', { hp: 6 }, [{ type: 'gold', amount: 30 }]), LEAVE] },
  // A cursed easel: even odds of a free upgrade or a Dirty face.
  {
    id: 'cursed_easel',
    choices: [
      {
        id: 'touch',
        cost: {},
        outcomes: [
          { id: 'blessed', weight: 1, effects: [{ type: 'upgrade', pick: 'random' }] },
          { id: 'cursed', weight: 1, effects: [{ type: 'dirty', faces: 1 }] },
        ],
      },
      LEAVE,
    ],
  },
  // A moonlit spring: drink to heal, or wash your dice clean.
  { id: 'moon_spring', choices: [sure('drink', {}, [{ type: 'healShare', share: 0.25 }]), sure('bathe', {}, [{ type: 'cleanAll' }])] },
  // A paint peddler buys and sells.
  {
    id: 'paint_peddler',
    choices: [
      sure('buy', { gold: 20 }, [{ type: 'paint' }]),
      sure('sell', {}, [{ type: 'gold', amount: 25 }, { type: 'dirty', faces: 1 }]),
      LEAVE,
    ],
  },
  // Pigment mixed with your own blood: a spell of your choice, for a little max HP.
  { id: 'blood_pigment', choices: [sure('sign', { maxHp: 5 }, [{ type: 'upgrade', pick: 'choose' }]), LEAVE] },
  // An imp's dice game: double or nothing, roughly.
  {
    id: 'dice_imp',
    choices: [
      {
        id: 'bet',
        cost: { gold: 20 },
        outcomes: [
          { id: 'win', weight: 1, effects: [{ type: 'gold', amount: 45 }] },
          { id: 'lose', weight: 1, effects: [] },
        ],
      },
      LEAVE,
    ],
  },
  // A shooting star grants a wish, not always the one you wanted.
  {
    id: 'shooting_star',
    choices: [
      {
        id: 'wish',
        cost: {},
        outcomes: [
          { id: 'healed', weight: 1, effects: [{ type: 'healShare', share: 1 }] },
          { id: 'riches', weight: 1, effects: [{ type: 'gold', amount: 40 }] },
          { id: 'burned', weight: 1, effects: [{ type: 'hp', amount: -10 }] },
        ],
      },
      LEAVE,
    ],
  },
  // An abandoned workshop: a careful search, or a risky rummage.
  {
    id: 'abandoned_workshop',
    choices: [
      sure('search', {}, [{ type: 'gold', amount: 20 }]),
      {
        id: 'rummage',
        cost: {},
        outcomes: [
          { id: 'found', weight: 3, effects: [{ type: 'upgrade', pick: 'random' }] },
          { id: 'brush', weight: 1, effects: [{ type: 'brush' }] },
          { id: 'trapped', weight: 2, effects: [{ type: 'hp', amount: -10 }] },
        ],
      },
    ],
  },
  // A well of thick ink: it toughens you, and it stains.
  { id: 'ink_well', choices: [sure('drink', {}, [{ type: 'maxHp', amount: 6 }, { type: 'dirty', faces: 1 }]), LEAVE] },
  // A mirror pool shows a color you don't have, for a sting.
  { id: 'mirror_pool', choices: [sure('reach', { hp: 7 }, [{ type: 'paint' }]), LEAVE] },
  // A fine brush stuck in a puddle of ink: pulling it out splashes a face (Milestone 22.4).
  { id: 'lost_brush', choices: [sure('pull', {}, [{ type: 'brush' }, { type: 'dirty', faces: 1 }]), LEAVE] },
];

/** The Spillmaster (Milestone 30): a free Rainbow face. Outside `EVENTS`, since he comes by a roll of his own, at most once a run. */
export const SPILLMASTER: EventDefinition = {
  id: 'spillmaster',
  choices: [sure('accept', {}, [{ type: 'paint', color: 'rainbow' }]), LEAVE],
};

/** The chance that an Event node is the Spillmaster's, until the run has met him (RULES.md §4, Mystery Events). */
export const RAINBOW_EVENT_CHANCE = 0.05;
