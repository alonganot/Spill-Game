// Who you meet at each Mystery Event (Milestone 25, DESIGN.md §7 Mystery Event), and how they take each outcome.
// Looks only: the events themselves are in events.ts. Names and lines are `eventFigure.<id>` and `event.<id>.*`
// in the catalogs, the sprites in sprites/eventFigures.ts.

export const EVENT_FIGURE_ORDER = ['master', 'undine', 'inkling', 'imp', 'peddler', 'star'] as const;
export type EventFigureId = (typeof EVENT_FIGURE_ORDER)[number];

/** A figure's reaction, from its own side: the Imp is glad when you lose the bet. */
export type EventMood = 'glad' | 'sour';

export interface EventCast {
  figure: EventFigureId;
  /** Outcome id → the figure's reaction (Leave has none). */
  moods: Readonly<Record<string, EventMood>>;
}

/** Event id → its cast. */
export const EVENT_CAST: Readonly<Record<string, EventCast>> = {
  spilled_vat: { figure: 'inkling', moods: { dip: 'glad' } },
  wandering_tutor: { figure: 'master', moods: { lesson: 'glad', drill: 'glad' } },
  coin_puddle: { figure: 'undine', moods: { wade: 'glad' } },
  cursed_easel: { figure: 'master', moods: { blessed: 'glad', cursed: 'sour' } },
  moon_spring: { figure: 'undine', moods: { drink: 'glad', bathe: 'glad' } },
  paint_peddler: { figure: 'peddler', moods: { buy: 'glad', sell: 'glad' } },
  blood_pigment: { figure: 'imp', moods: { sign: 'glad' } },
  dice_imp: { figure: 'imp', moods: { win: 'sour', lose: 'glad' } },
  shooting_star: { figure: 'star', moods: { healed: 'glad', riches: 'glad', burned: 'sour' } },
  abandoned_workshop: { figure: 'master', moods: { search: 'glad', found: 'glad', brush: 'glad', trapped: 'sour' } },
  ink_well: { figure: 'inkling', moods: { drink: 'glad' } },
  mirror_pool: { figure: 'undine', moods: { reach: 'glad' } },
  lost_brush: { figure: 'inkling', moods: { pull: 'glad' } },
  // The Old Master stands in for him until he has his own figure (Milestone 30, Stage 4).
  spillmaster: { figure: 'master', moods: { accept: 'glad' } },
};
