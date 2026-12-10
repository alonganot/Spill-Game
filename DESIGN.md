# DESIGN.md — Spill Visual Design System: "Cosmic Paint Workshop"

This file is the visual source of truth for everything in `src/ui/` (CSS and components), `index.html`, and any new UI pixel-art sprites in `src/data/sprites.ts`. Gameplay rules live in `RULES.md`; scope and progress live in `PLAN.md` (Milestone 11 in `docs/history/PLAN-v1.md` was the rollout of this design). The battle screen's reference picture is `docs/design/m11-battle-reference.webp`; the game keeps its own layout and wears it in the **Arcane crystal** finish below.

## 1. Theme & Atmosphere

Spill is played at an **alchemist-painter's workbench floating in a cosmic nebula**. Two ideas run through every screen:

- **Physical crafting tools.** Things you touch look like objects: stone and wood trays, an alchemical cauldron, glass potion vials, parchment spell cards, carved stone sockets, and a painter's palette with paint wells. They have weight: recessed where things sit in them, raised where you press them.
- **Cosmic magic.** Everything sits on deep space blue, in front of a pixel galaxy (dithered nebula, star field, spiral galaxies). Frames are **silver pixel-art borders set with cyan crystal gems** (the "Arcane crystal" finish). Paint is the only saturated thing on screen, and it glows when it is live (draggable, staged, ready to cast). Gold is kept for money (the gold counter, Gold paint).

Rules of thumb:
- **Paint is the hero.** Surfaces stay dark and low-saturation so the paint colors (five base, eight mixed) always read first.
- **Glow means "you can act on this".** A glow marks something draggable, a filled socket, a ready Cast, or the current target. Idle, locked, or disabled things don't glow.
- **Pixel-crisp, never blurry.** Hard edges, stepped corners, whole-pixel sizes. No soft drop shadows on cards, no gradients that look airbrushed (nebula backdrops may use soft gradients, but at low contrast and behind everything).
- **Calm backdrop, loud foreground.** Backdrops (sky, nebula, floor) never animate faster than a slow twinkle and never compete with fighters, floats, or intents.

## 2. Color Palette (CSS variables)

All colors are CSS custom properties on `:root` in `src/ui/global.css`. Components use tokens, never raw hex values (pixel sprite palettes are the exception, see §2.4).

### 2.1 Existing tokens, remapped

| Token | Old value | New value | Use |
|---|---|---|---|
| `--bg` | `#14121a` | `#0a0c16` | Page background, deepest space blue. |
| `--surface` | `#1f1c27` | `#0f1630` | Panels, cards, the workbench. |
| `--surface-2` | `#2a2635` | `#141c34` | Raised elements inside panels, empty bars, chips' backing. |
| `--border` | `#393446` | `#3e4a62` | Hairlines and quiet borders: dark steel. Frames use `--frame`. |
| `--text` | `#f2eef8` | `#eaf4ff` | Body and heading text: frosted white. |
| `--muted` | `#9a93ab` | `#8fa3bd` | Secondary text, hints, captions: misty steel. |
| `--accent` | `#f2c94c` | `#6be6ff` | Crystal cyan: selection, focus, primary buttons, the target ring, Essence. |
| `--hp` | `#4cc38a` | `#5ccf7e` | HP fill. |
| `--hp-low` | `#e5484d` | `#e8484a` | HP fill at low HP. |
| `--red` | `#e5484d` | `#ef4b4b` | Red paint (Fire). |
| `--blue` | `#3e7bfa` | `#3f86ff` | Blue paint (Water). |
| `--green` | `#3fb950` | `#45c95a` | Green paint (Nature/Poison). |
| `--purple` | `#9b5de5` | `#a663f0` | Purple paint. |
| `--cyan` | `#22c3d6` | `#2ed3e6` | Cyan paint. |
| `--orange` | `#f08a24` | `#ff9229` | Orange paint. |
| `--white` | `#f4f0e6` | `#f4f0e6` | White paint (Purity). |
| `--black` | `#2b2238` | `#2b2238` | Black paint (Shadow). Always drawn with `--black-rim` so it reads on dark surfaces. |
| `--black-rim` | `#8f86a8` | `#8f86a8` | The light outline of Black paint (drop outline, chip inset ring). |
| `--pink` | `#ff7eb6` | `#ff7eb6` | Pink paint (Heal). |
| `--grey` | `#9a96a8` | `#9a96a8` | Grey paint (Balance). |
| `--crimson` | `#b5173f` | `#b5173f` | Crimson paint (Vampiric). Darker than Red so the two stay apart. |
| `--blight` | `#8e9c1e` | `#8e9c1e` | Blight paint (Plague). Olive, so it stays apart from Green. |
| `--frost` | `#a6ecff` | `#a6ecff` | Frost paint (Chill). Paler than Cyan. |
| `--dirty` | (Issue #36) | `#5e573a` | Dirty paint, the grime an enemy's Stain puts on a die face: a murky tar olive, darker and browner than Blight. Never glows, since it can't be used. |
| `--dirty-rim` | (Issue #36) | `#a89c6a` | Dirty paint's light mud rim, so the murky paint reads on the dark UI (like `--black-rim`): its drop outline, chip and slot ring, its `glowHex`, the Stain intent's text, and the dashed tile of a Dirty face. |
| `--dirty-speck` | (Issue #36) | `#26220f` | The tar specks flecked over Dirty paint (drop, die face, chip, splat). |
| `--paint-gold` | (Issue #12) | `#d9a520` | Gold paint (Economy). Deeper and more metallic than `--accent`, warmer than `--orange`. Named `--paint-gold` so it never collides with the frame token `--gold` (§2.2). |
| `--paint-gold-shine` | (Issue #12) | `#fff1a8` | Gold paint's shine: the drop's highlight pixels, the chip's metallic gradient, and the `+Ng` float. |
| `--bounty` | (Issue #12) | `#ffd36b` | Bounty badge (`🎯 N`), Bounty float, and glow. |
| `--curse` | `#b58cff` | `#b58cff` | Curse badge, float, and glow. |
| `--silence` | `#c9c3d8` | `#c9c3d8` | Silence badge, float, and glow. |
| `--chill` | `#a6ecff` | `#a6ecff` | Chill badge, chilled intent, float, and glow. |
| `--heal` | `#7dea9a` | `#7dea9a` | Heal float and glow. |
| `--medal-bronze` … `--medal-chroma` | (Issue #26) | `#b07a45`, `#c9c3d8`, `var(--paint-gold)`, `#45c95a`, `#ff6ad5` | Floor medal tiers I–V: the numeral under a won medal and its soft drop-shadow glow (`--medal-color` per `.tier-N`). |
| `--rarity-primary` / `--rarity-cosmic` / `--rarity-secondary` | (Issue #18) | `var(--muted)`, `var(--accent)`, `var(--chroma-magenta)` | Repaint rarity tiers: the frame and faint tint of a `.rarity-badge` (`RarityBadge.tsx`) on a paint tube, the Spotlight Repaint card, and each Draft Repaint paint. The tag's text stays `--text` so every tier keeps its contrast; the Secondary tag adds a soft magenta glow (static). |

The six original paint colors get a small boost in brightness and saturation so they still pop against dark blue and silver; hues stay the same so players' color memory carries over. The White/Black paints and their mixes (Milestone 8) were picked for the new palette already and keep their values.

### 2.2 New tokens

| Token | Value | Use |
|---|---|---|
| `--bg-deep` | `#05060c` | Far space, vignettes, the darkest recesses. |
| `--surface-3` | `#1c2a4a` | Hover/active state of surfaces. |
| `--recess` | `#070a14` | Inside of trays, sockets, and wells (with an inset shadow). |
| `--stone` | `#3e4a62` | Stone faces: floor tiles, raised stone. |
| `--stone-dark` | `#26304a` | Stone shadows and floor grout. |
| `--stone-light` | `#56647a` | Stone highlights, the lit bottom edge of a recess. |
| `--frame` | `#9fb3c8` | Silver frame border on every panel and the arena. |
| `--frame-light` | `#e6f4ff` | The frame's highlight and the gems' rim. |
| `--frame-dark` | `#1a2638` | The frame's dark outer and inner line. |
| `--gem` | `#2ed3e6` | The cyan crystal gems at frame corners and HP bar ends. |
| `--spell` | `#2e7fd3` | A spell card's border at rest. |
| `--charged` | `#6be6ff` | A charged spell card's border and glow, its lit Cast button. |
| `--end-light` / `--end-dark` | `#c8f6ff` / `#2eaed0` | The frosted cyan of End turn and every `.btn-primary`, top to bottom. |
| `--ink` | `#06202a` | Text on cyan buttons and light tags. |
| `--coin` | `#f2c94c` | Money: the gold counter, the Victory heading, gold totals. |
| `--block` | `#7fb2ff` | Block badges, block floats, the block glow. |
| `--poison` | `var(--green)` | Poison badges and intents. |
| `--burn` | `var(--orange)` | Burn badges and intents. |
| `--danger` | `#e8484a` | Attack intents, destructive buttons, low HP. |
| `--drawback` | `#ff6b6f` | A pet's drawback text (Milestone 17): a lighter red than `--danger`, so body text keeps 4.5:1 on `--surface-2` tooltips. |
| `--extreme` | `#ff7a4d` | The Extreme achievements' accent (Milestone 16): a hot orange-red, apart from `--accent` gold and `--danger` red. Only on Trophy Room cards. |
| `--glow-size` | `6px` | Default glow radius; doubled on hover/drag. |
| `--px` | `2px` | The UI "pixel": border and bevel thickness. |

### 2.3 Glows

A glow is a hard-edged pixel halo plus a soft bloom, using the element's own color:

```css
--glow-color: var(--accent);           /* set per element, e.g. var(--red) on a red chip */
box-shadow:
  0 0 0 var(--px) var(--glow-color),
  0 0 var(--glow-size) color-mix(in srgb, var(--glow-color) 55%, transparent);
```

Use glows for: draggable paint drops (on hover/focus), the drag ghost, filled cost sockets, a charged spell card, the bowl's result, the vial, the current target, and the focused element. Paint drops use `filter: drop-shadow(...)` instead of `box-shadow` so the glow follows the drop's pixel outline.

### 2.4 Sprite palettes

Sprite colors live in `src/data/sprites.ts` and `src/ui/PaintDrop.tsx`/`PixelDie.tsx` palettes, not CSS. Keep them aligned with the tokens:
- `COLOR_HEX` in `src/ui/fx.ts` must use the same paint values as the CSS color tokens (update both together).
- Black paint's drop uses `--black-rim` as its outline instead of `--bg` (`dropPalette` in `PaintDrop.tsx`).
- Gold paint's drop is metallic: `--paint-gold-shine` as its highlight and a deep bronze shade (`dropPalette`); its chips and dots use a static diagonal gradient (shine → gold → bronze), so there is no animation to turn off for `prefers-reduced-motion`.
- Gold earned mid-fight floats `+N` and the pixel coin in `--paint-gold-shine`: off the hero for a Gold spell, off the defeated enemy for a Bounty payout. The player card's gold counter counts it up on that beat.
- Dirty paint's drop (Issue #36) is speckled grime, not a paint: `dropRows('dirty')` is `DIRTY_DROP_ROWS`, the same drop with a few tar specks (`x`, `--dirty-speck`), and `dropPalette` gives it `--dirty-rim` as its outline (like Black) and a dull highlight. Dice faces use the same speckled rows. `glowHex('dirty')` is `--dirty-rim`. Its chips and dots are `--dirty` with two `--dirty-speck` specks and a `--dirty-rim` inset ring (static).
- Sprite outlines (`k` in `dropPalette`) use `--bg`'s value (`#0f0d1a`).
- New UI sprites (cauldron, vial, icons, frames) draw from §2.1–2.2 values only.
- Floor medals (`MEDAL_SPRITE` in `sprites.ts`) take one palette per tier (`MEDAL_PALETTES`: ribbon, rim, face, shine, shade), every color a §2 value (paints, `--bronze`/`--gold`/`--gold-light` frames, `--nebula-1`/`--nebula-2`, Chroma Aura, `--medal-*`) and a thin `--stone-light` ring for an empty slot (`MEDAL_SOCKET_PALETTE`, open in the middle so a row of them stays light). Tier V mixes the Chroma Aura colors (§6.6) and stays static, so there is nothing to turn off for reduced motion.

### 2.5 Contrast

- `--text` on `--surface` and `--ink` on `--accent`/`--end-dark` must meet WCAG AA (4.5:1) for body text.
- `--muted` is for secondary text only and must still reach 4.5:1 on `--surface`.
- Never put text directly on a nebula backdrop without a panel or a text shadow behind it.
- Never rely on color alone: intents and badges keep their icons and numbers; spell slots keep their aria labels.

## 3. Typography

- **Pixel font:** [`Pixelify Sans`](https://fonts.google.com/specimen/Pixelify+Sans) (variable, weights 400–700), bundled with the game from `@fontsource-variable/pixelify-sans` (SIL Open Font License) and imported in `src/main.tsx`, so it works offline and the game asks no outside server for it. Its family name is `Pixelify Sans Variable`.
- **Tokens** in `global.css`:
  - `--font-pixel: 'Spill Digits', 'Pixelify Sans Variable', ui-monospace, 'Cascadia Mono', Consolas, monospace;`
  - `--font-body: system-ui, -apple-system, 'Segoe UI', sans-serif;`
- **Where the pixel font goes:** headings (`h1`–`h3`, card titles, section heads), fighter and spell names, the logo, and buttons.
- **Numbers never use the pixel font, anywhere.** `global.css` defines `Spill Digits`, an `@font-face` that covers only `0–9` (`unicode-range: U+0030-0039`) with the system font (`local()` Segoe UI / SF / Roboto / Arial / DejaVu / Noto / Liberation, regular and bold), and the bundled Inter (`@fontsource-variable/inter`, latin) where none of those is installed. It comes first in `--font-pixel`, so prices on buttons (`45g`), counts in headings (`Your dice (2/3)`), and numbers in titles (`+20 gold`, `Heal 8 HP`) show their digits in the body font while the letters stay pixel.
- **Small labels use the bold body font, not the pixel font:** at label sizes Pixelify Sans blurs (3 reads as S, 0 as O), so the stage line, turn counter, gold, HP numbers, badges, intents, tags (`Target`, `⚗ N mixes`), the Battle log button, and the gold breakdown are `--font-body` at weight 700, with tabular numbers. HP numbers, the stage line, and intents get a hard 1px black text shadow so they stay crisp over the galaxy and the bars.
- **Where the body font goes:** long running text: tooltips, the battle log, bowl notes, spell effect lines, settings hints, the Spellbook legend. These stay in a clean sans so dense text stays readable.
- **Sharpness:**
  - Use sizes on Pixelify Sans' grid: `12px`, `14px`, `16px`, `20px`, `24px`, `32px`, `48px` (title). Don't use fractional `rem` values for pixel text.
  - `-webkit-font-smoothing: none` is **not** used (it breaks on some displays); rely on whole-pixel sizes instead.
  - Numbers use `font-variant-numeric: tabular-nums` so HP and gold don't jitter.
- **Minimums:** 16px for any pixel-font text (headings, names, buttons); smaller text uses the body font. Phone-sized windows use the same sizes (no shrinking below the minimums).
- Text is not all-caps by default; short tags (`TARGET`, `ALL`) may be uppercase with `letter-spacing: 0.05em`.
- **Other scripts (Milestone 13):** Pixelify Sans covers Latin, Latin Extended (Spanish, Portuguese), and Cyrillic (Russian); the body font is the system UI font, which covers them all. Simplified Chinese gets its own font, chosen by `:root:lang(zh-Hans)` in `global.css` (`<html lang>` follows the language): `--font-pixel` adds **Fusion Pixel ZH** (Fusion Pixel Font, 12px, OFL) after Pixelify Sans, so Latin letters and digits keep their usual faces; `--font-body` adds the system Chinese fonts (Microsoft YaHei, PingFang SC, Noto Sans CJK SC) and Fusion Pixel ZH as the last resort. The font is a subset of only the characters the zh-Hans catalog uses: after changing that catalog, run `npm run font:subset` (`scripts/font.test.ts` fails until you do).
- **Text fit:** every label must survive a translation ~40% longer than English (the pseudo-locale in Developer settings shows it). Labels wrap (`text-wrap: balance`) rather than clip; rules text (tooltips, effects, the guide) never uses an ellipsis. Spell names on spell cards wrap to two lines (`.attack-name`). Only names in fixed-width rows (a huge Essence balance) may be cut with an ellipsis, with the full text in the element's label.

## 4. Borders & Depth

### 4.1 Pixel frames, not rounded cards

- **No soft `border-radius` on cards, panels, buttons, trays, or sockets.** Corners are square or **stepped** (a 1-pixel notch at each corner).
- Exceptions that stay round: paint drops and dice (they're sprites), the HP bar ends if drawn as pixel caps, and the target ring (a pixel circle sprite or stepped ring).
- Stepped corners use `clip-path` with a `--px` notch:

  ```css
  .px-frame {
    clip-path: polygon(
      var(--px) 0, calc(100% - var(--px)) 0, 100% var(--px), 100% calc(100% - var(--px)),
      calc(100% - var(--px)) 100%, var(--px) 100%, 0 calc(100% - var(--px)), 0 var(--px)
    );
  }
  ```

  Because `clip-path` clips outer shadows and outlines, glows and focus rings on clipped elements go on a wrapper or use `inset` shadows / `outline-offset` inside the box.
- **Frame utilities** (in `global.css`):
  - `.ornate-frame` — the Arcane crystal frame: a 3px `--frame` border with a 1px `--frame-dark` line inside and out and a faint cyan halo, plus a `--gem` crystal (a 7px diamond with a `--frame-light` rim and a small glow) on each corner, drawn by `<FrameGems />` (`components.tsx`). The arena, every workbench panel, dialogs.
  - `.px-frame` — a 2px `--border` frame, square corners, `--surface` fill. Plain cards and small panels.
  - `.px-recess` — recessed tray/socket: `--recess` fill, `box-shadow: inset 0 var(--px) 0 #000, inset 0 calc(var(--px) * -1) 0 var(--stone-light)`. The dice strip, the bowl, empty HP bars.
  - `.px-raised` — raised stone: `--stone` fill, light top bevel, dark bottom bevel.

### 4.2 Tactile buttons

Interactive buttons look like chunky pressable blocks with a **3D bottom-border bevel**:

| State | Look |
|---|---|
| Rest | Fill + a `4px` darker bottom edge (`box-shadow: inset 0 -4px 0 <dark>`) and a `--px` light top edge. |
| Hover / focus-visible | Fill lightens one step; cyan focus ring outside the frame (`outline: var(--px) solid var(--accent); outline-offset: 2px`). |
| Active (pressed) | `transform: translateY(2px)`, bottom bevel shrinks to `2px`. |
| Disabled | Flat (no bevel), desaturated, `opacity: 0.45`, `cursor: default`. No glow. |

Variants:
- `.btn-primary` (End turn, Continue, Buy, Pick): frosted cyan (`--end-light` → `--end-dark`), `--ink` text, a `--frame-dark` frame and a dark bottom bevel, with a soft cyan glow.
- `.btn.attack-cast` (Cast): a small dark steel button at rest; `--charged` fill with `--ink` text and a glow when the spell is charged.
- `.btn-secondary` / `.btn-mix`: `--surface-3` fill, `--frame` border, `--text` text.
- `.btn-danger` / `.btn-menu-danger`: `--danger` fill, dark red bevel.
- Icon buttons (☰, 📖 Spellbook, 📜 Battle log, ← Back): small stone blocks with the same bevel.
- Touch targets stay at least 44×44px (the current 48px `min-height` for `.btn` stays; Cast keeps a 44px hit area via padding even when drawn smaller).

## 5. Battle Arena (left on desktop, top on phones)

**Desktop proportions:** the battle screen is a fixed **50/50** two-column grid (`.run-screen.in-battle`): the arena on the left, the workbench on the right, both running the full window height, and neither changes size with the number of enemies. The top bar (☰, Spill, fight and act) sits **inside the top of the arena**, above the dice rack. "Spill" is the main menu's pixel logo (`<BrandLogo />` in `components.tsx`: `TITLE_SPRITE` at 3px per pixel, with a 2px drop shadow and a 1.5vh top margin so it sits level with the top bar), not gradient text. A black fade (`.arena-shade-top`) runs from the arena's top edge down 32% of its height (92% black at the top, easing out to clear), dark enough that the top bar, "Your dice" and the dice read over the galaxy with no box behind them. Fighters scale with the window (`fighterPixel` in `BattleScreen.tsx`, 4×–14×) at one size for every fight, picked so the hero plus three crowd-sized enemies fit across and a lone enemy fits under the top bar and dice rack; the hero's column is only as wide as its sprite, and the hero and the enemies sit between equal spacers, so they're always centered in the arena and evenly spaced (the spacers shrink first when room is tight). During a fight, **gold** sits in the player's card beside their name and turn, above the HP bar (`.card-meta`), not in the top bar.

- **Backdrop:** the generated pixel galaxy (`src/assets/ui/nebula.png`, Generated art below) covers the arena (`background-size: cover`, `image-rendering: pixelated`), with a few CSS cross-shaped sparkle stars on top that twinkle slowly (≥4s period, off under `prefers-reduced-motion`). No gradient seams: the sky runs behind the whole arena and the floor fades into it.
- **Floor:** the generated stone tile (`floor-stone.png`) laid in perspective (`perspective` + `rotateX` on a wide layer, `.arena-floor`) over the bottom half of the arena. Its top edge fades out with a mask so there is no horizon line, and the bottom third darkens (`.arena-shade`, under the fighters and over the floor) so the plates, HP bars, and intents read clearly.
- **Fighters:** the hero on the left facing right; **1–3 enemies in a row** on the right (`.enemy-row`). Each stands **on** the floor, not at its edge: their feet sit inside the floor band, with a dark elliptical contact shadow under them (`.fighter-shadow`). Enemy cards lose their opaque card background: each enemy is the sprite on the floor with its name, intent, badges, and HP under it.
- **Pet (Milestone 17):** the run's pet flies at the hero's back, up and to his left (heroes face right), behind him: `.hero-party` draws `PetStage` (in `Fighters.tsx`) first, absolutely placed (`.pet-tip`: 45% of the pet past his back, 10% above his top), so the hero covers it. It's about half the hero's pixel scale in whole pixels (`22 × max(2, floor(pixel / 2))` on desktop, 44px on phones), and the party reserves its overhang on the left (`--pet-size`), so `fighterPixel` budgets 5 more hero pixels across when there is a pet. It can't be hurt, so it has no HP, badges, or overlays: only its flight (`.pet-fly`: a 1.2s bob with a little drift), its blink, a hop with a bright flash on the beats it acts (`fx-petAct`: `petActed`, `petFed`, `petArmed`, `petGuardBack`), and its own floats in `--accent` (`float-pet`: Hum's `Charged!` and `+N` fed, Prism Beetle's `+N` drops, Scrape's `On guard` and `Ready`). Scrape's parry floats `Parried` off the hero (in `--block`'s float color); Gilt's gold rises off the defeated enemy like a Bounty's; Smear's Poison and Cinder's Bounty fly from the pet to their enemy as a bolt (Green / Gold paint). The pet is a focusable `Tip`: its name and kind, its effect and drawback as the same gem-marked green and red lines as the Vault's (§7), and Hum's meter or Scrape's state now. Hum's belly is its favorite color, and charged it glows in that color (a steady `drop-shadow`, no pulse).
  - **The pet's line** (`PetControls`, `.pet-row`, on the player card above the HP bar): Hum's meter is a recessed strip (`--recess`, `--frame-dark` edge) of 16px drops of its favorite color, filled ones full color and the rest faded grey wells, glowing when charged (`role="meter"`). Scrape's is a steel secondary button at its own width, 40px tall: **Arm Scrape** (aimed at the target), then **On guard** or **Used** with a dashed, flat look (`.pet-arm-spent`, `aria-disabled`); pressing it then shows the game's reason as the error toast. While armed, the guarded enemy wears a steel **Guarded** tag under its intent (`.guard-tag`, `--frame` fill, `--bg` text, in the card body's flow so it never covers a sprite). Other pets have no line.
- **HP bars:** a `--frame` silver border with a 1px `--frame-dark` line, a recessed `--recess` track, a flat `--hp` fill with a lighter top line (`--hp-low` under 30%; enemies' fill is `--danger`), and a small `--gem` diamond on each end. HP text (`12 / 30`) in the bold body font, centered, with a 1px dark text shadow.
- **Intents** (`.intent-attack`, `-block`, `-poison`, `-burn`, `-heal`, `-stain`): a line under the enemy's name, in the intent's color (`--danger`, `--block`, `--poison`, `--burn`, `--heal`, `--dirty-rim`) with the icon and number in the pixel font, between two small `--gem` diamonds. They must pop: the brightest thing on the enemy plate after the sprite. Multi-hit attacks show `6×2` style text. Stain's icon is a pixel splat of Dirty paint (`STAIN_SPRITE`, drawn at 2×), not an emoji.
- **Status badges** (`.badge-block`, `-poison`, `-burn`, and the enemy-only `-curse`, `-silence`, `-immune`, `-chill`): small square pixel gems with a colored frame, icon, and number. **Burn shows its stack count** (`🔥 2`) and gets brighter/hotter as stacks grow. Badges sit next to the HP bar, wrap onto a second row when there are many, and never cover the sprite.
- **Changed intents:** a Silenced enemy's intent is struck through and dimmed with `🤐` (`.intent-skipped`); a Chilled enemy's attack shows its reduced numbers in `--chill` with `❄` (`.intent-chilled`).
- **Targeting:** the selected enemy has an `--accent` **crystal ring** on the floor under its feet with a soft cyan glow, and a **"Target" tag** (`.target-tag`, `--accent` fill, `--ink` text). Hovering/focusing another living enemy shows a fainter ring. Defeated enemies are dimmed and can't be targeted; their ring and badges are hidden.
- **Feedback** (`fx.css`): floats use the pixel font with a 2px `--ink` outline; damage in `--danger`/white, block in `--block`, poison/burn in their colors. Paint bolts keep the paint color with a glow trail.
- **Battle log and Spellbook buttons:** small dark steel buttons with a `--frame` border (§4.2).

### 5.1 On-sprite status overlays (Issue #34)
While a status lasts, the fighter's sprite carries a small pixel-art overlay (`StatusOverlay.tsx`, `overlayLayers.ts`, the "Status overlays" section of `fx.css`). The badges are still the readable record of a status and still never cover the sprite. The overlays are decorative: `aria-hidden`, `pointer-events: none`, so tapping a sprite still targets the enemy through them.
- **Zones:** each status has its own place on the sprite, so several at once still leave the silhouette readable:

  | Status | Where | Look |
  |---|---|---|
  | Block (`block > 0`) | the silhouette, and low on the side facing the foe | a one-pixel translucent `--block` armor shell hugging the sprite's outline (a `filter` on the sprite, `.fighter-guarded`), plus a small shield with a sliding glint. Never a frame around the sprite box: that reads as a selection, not armor |
  | Chill (`chilled`) | the edges | 2–3 frost crystals, and a frost-blue rim on the sprite (a `filter` on `.fighter`, `.fighter-chilled`) |
  | Burn (`burn > 0`) | the feet | flickering pixel flames, one more per stack (up to 3) |
  | Poison (`poison > 0`) | the left half, rising | green droplets and bubbles drifting up |
  | Curse (`cursed`) | the right half, rising | `--curse` violet wisps with a crimson core drifting up |
  | Silence (`silenced`) | over the head | an indigo-rimmed sealed rune "X" |
  | Silence Immunity (`silenceImmune`, not silenced) | over the head | a faint white-and-gold ward spark |
  | Bounty (`bounty > 0`) | the top-right corner | a gold coin with a glint |

- **Pixels:** the particles are code-drawn sheets in `sprites.ts` (`OVERLAY_SPRITES`, §8), drawn by `PixelSprite` at the **fighter's own pixel scale** (`spritePixel` in `overlayLayers.ts`: `floor(size / 22)`, also set as `--fpx` on the stage), so their pixels line up with the sprite's. Each sheet has two frames (`a`/`b`) that CSS swaps with `steps()`, so nothing re-renders on a timer. With 3px pixels or fewer (phones, crowded fights), each layer draws at most 2 particles.
- **Opacity and layering:** layers sit at ~0.75 opacity, inside the bob wrapper (they bob with the sprite) but outside the beat-keyed `.fighter`, so their loops never restart on a new beat. Floats stay on top.
- **Flare:** on the beat a status is applied or ticks (`stageFxFor`: `poison`, `burn`, `guard`, `curse`, `silence`, `chill`, `bounty`), its layer flares to full opacity, brighter and a little larger, for ~0.4s. This replaces the old emoji puffs (`fx-cleanse` and `fx-gold` keep theirs). When the beat removes the status (a Burn tick, the last Poison stack, a Bounty paid out, a Silence spent on a skipped action, a Cleanse), the layer flares once and fades out. A layer keeps its key across beats, so a flare restarts only the layer's own flare animation and its particles keep looping. A defeated fighter shows only what its beat just removed (the Bounty coin fading as it pays out), never its leftover statuses, like the badges.
- **Heal:** a heal beat (the hero's or an enemy's) plays a burst over the sprite: pink-and-green pixel sparkles rising and a warm `--heal` glow, in the heal beat's 0.4s, beside the `+N` float.
- **Reduced motion:** overlays stay, still and at their first frame, so the state still reads; no loops, flares, or rising; the heal shows only its glow.

## 6. Workbench Panel (right on desktop, stacked under the arena on phones)

Each workbench section (Mixing bowl, Craftable spells, Color pool) is its own `.ornate-frame` panel on `--surface`, its title on the left and a muted hint on the right ("Drag two colors in", the Spellbook button, "2 / 10"). End turn sits under them.

### 6.1 Your dice (`DiceRack.tsx`, phone `.dice-tray`)
- On desktop the dice rack is a strip across the **top of the arena**, above the fighters (grid area `dice`), not in the workbench. Phones keep the tray in the footer.
- In the arena (PC), the dice stand straight on the dark top fade, with no box or border of their own (each die's steel edge frames it) and no dice count beside "Your dice": the rolled face big, the six faces small beside it, the unrolled ones dimmed (not hidden). On phones the footer `.dice-tray` stays a recessed strip.
- **Dark dice:** the die sprite keeps its shape and paint drop, but its face is dark navy (`#1c2440`, bottom shade `#111830`) with a light steel edge (`#6d84a8`) in place of the old light face (`dieSheet` in `PixelDie.tsx`). The drop keeps its own dark outline.
- Overflowed dice (pool full) look greyed and cracked; "away" dice (on the roll stage) leave an empty socket.
- **Stain (Issue #36):** the run's dice already carry a Stain when its action's beats start, so the rack and the phone tray show each die as it stood at the current beat (`diceAtBeat` in `timeline.ts`): a stained face keeps its old color until its `stained` beat. On that beat a splat of Dirty paint (`StainSplat`, the `STAIN_SPRITE` at 2× on the rack's small face, 3× over the phone tray's die) slaps onto it, settles, and fades within the 0.45s beat, with the `stain` sound (`.stain-splat` in `fx.css`). Under reduced motion the splat just shows, still, for the beat. Dirty faces are named "Dirty" in the die's tooltip and label.

### 6.2 Mixing bowl (`MixingBowl` in `workbench.tsx`)
- Two **cauldron** sprites (`CAULDRON_SPRITE` in `sprites.ts`, 18×15 at 4px: a round pot with an oval mouth seen from a little above, a neck under the rim, and a belly that bulges in the middle) are the two slots (`.bowl-slot-wrap`): an empty one shows a dark pool; a filled one holds the paint drop **inside** it, over a pool of its color. The drop sits between the `pot` frame and the `front` frame (only the near half of the rim and the belly, `.cauldron-front`), so the rim covers the bottom of the drop and it reads as sitting in the pot, not on top of it.
- `+` between them, then `=` and a **potion flask** (`FLASK_SPRITE`): empty glass while waiting (there is no `?` box), filled with the new color and gently glowing on a valid mix (pulse off with reduced motion), and cracked on `✕` (no recipe). A filled flask stays draggable and tappable exactly as today.
- The bowl note stays below in the body font. It never lists the recipes (those live in the Spellbook); when the bowl is empty it points there.

### 6.3 Craftable spells (`SpellCard` in `Spellbook.tsx`, `.attacks`)
- **Dark crystal cards:** `--recess`-dark fill, a 2px `--spell` border, square corners.
- **Cost sockets** (`.cost-slots .slot`): round recessed sockets with a ring of the needed color (every color has its `.slot-<color>` class; Black uses `--black-rim`, and `.slot-dirty` uses `--dirty-rim`, though no spell costs Dirty) and a faded drop of that color inside (`.slot-ghost`), so the cost reads at a glance. On a card you can't cast yet, only the name, text, and Cast button dim; the sockets stay clear. When a paint drop fills a socket it **lights up**: the socket rim glows in that color.
- **Cast** is a small button (§4.2). When every socket is full (`.attack-charged`) the card's border turns `--charged` and glows, and the Cast button lights up. With the Auto-cast setting on there's no Cast button: the spell casts itself as soon as its sockets fill.
- **Area spells** (Splash, Miasma, Spore Cloud, anything with an `area` effect) carry a visible **"hits all" marker**: a small `--accent`-rimmed tag with a multi-target icon (e.g. three pips) and the text `ALL`, next to the spell name. The effect line keeps "dmg all".
- **Silence warning** (`.attack-note` in `battle.css`): when the target is immune to Silence, a spell card that Silences shows a one-line note under its effects. A Silence-only spell (Hush) gets `.attack-note-blocked` (`🤐 Target is immune to Silence`, soft red) and its Cast button is disabled; a spell with other effects (Eclipse) gets a muted `Target is immune: no Silence` and can still be cast.
- **Needs a mix first** (`.attack-craftable`): the same dark crystal card with a dashed border (`--charged` mixed into `--spell`), never the old purple. Its `⚗ N mixes` tag (`.attack-mix-tag`) is a square `--charged` tag on a dark fill that fills solid `--charged` with `--ink` text on hover/focus; hovering it makes the drops it would mix pulse a cyan glow on the palette (still under reduced motion, as a steady glow). Locked/dim spells look faded, with dark sockets and no glow.
- **Rows grow with their cards** (`grid-auto-rows: max-content` on the PC spell list), so with more spells than fit, the list scrolls and the sockets never spill out of a card.

### 6.4 Color pool (`.pool` in `BattleScreen.tsx`)
- A **painter's palette** (`--palette-shape` mask on `.pool::before/::after`): an oval with a thumb notch cut into the upper right and a thumb hole beside it, like a real wooden palette. It keeps its own proportions (280:98, up to 480px wide, centered) rather than stretching across the panel. A raised silver rim (`--frame-light` → `--frame` → `--frame-dark`, a 4px drop shadow) runs around the galaxy image, which sits under a dark wash and a vignette so the paint colors read first.
- The places (filled and free) form a **ring around the rim**, the way paint is dabbed around a palette: from the top, down the left, along the bottom, and up the right to just below the thumb notch. `rimSpots()` in `src/ui/paletteRim.ts` spaces them evenly by distance along the rim (not by angle, which bunches them at the oval's narrow end) and sets each chip's `--x`/`--y`. The middle of the palette stays clear.
- Each color is a paint drop standing in a **puddle of its own paint** (an uneven oval in the drop's color with a wet highlight), as if dabbed onto the palette. Draggable drops glow on hover/focus; the lifted drop glows `--accent` and lifts 2px; hinted drops (from a spell that needs a mix) pulse a cyan glow.
- Empty places are clean round wells pressed into the palette, so the pool's capacity is readable.
- The drag ghost (`.drag-ghost`) is the drop with a strong glow and no well.
- **Dirty drops** (Issue #36, `.chip-dirty-stuck`) can't be mixed or spent, so they stay put: not draggable or tappable (`aria-disabled`, no handlers; `place()` in `staging.ts` refuses `dirty` too), no grab cursor (`not-allowed`), no hover, press, lift, or glow, just the speckled drop flat in its murky puddle. Their label and `title` say why (`battle.chipDirty`). They still pop in as their die lands.

### 6.5 Footer
- End turn is the largest `.btn-primary`, a frosted cyan bar across the bottom of the right column. During playback it is flat and disabled.

### 6.6 Chroma Aura (upgraded `+` spells, Milestone 9)
An upgraded spell must read as empowered at a glance, in the Workbench, Spellbook, Reward and Shop previews, and tooltips. It uses CSS only: no shaders, no images.
- **Border:** a 2px border whose color shifts through the cosmic paint hues: magenta `#ff6ad5`, cyan `#6be6ff`, gold `#f2c94c`, emerald `#5ff0a0`. Built with a pseudo-element whose `background` is a linear gradient of those hues, and moved with `background-position` in a `@keyframes chroma` loop of about 6s (ease-in-out, infinite).
- **Outer glow:** a `box-shadow` of 0 0 12px the current hue, cycling with the border. The card's own pixel frame stays on top.
- **Badge:** a `+` suffix on the spell title, in the pixel font, with a shimmer: a diagonal highlight sweeping across the badge once every 3s.
- **Numbers:** upgraded stat numbers on the card, in tooltips and in the Reward/Shop preview use `--gold` with a faint prismatic text-shadow; base numbers stay as they are, so the change is visible.
- **Casting:** a cast of an upgraded spell sends its paint bolt with a prismatic tint (the same gradient) instead of the flat color, and its floats use the gradient fill.
- **Reduced motion:** with `prefers-reduced-motion`, the loops stop and the aura keeps a static gradient, so the `+` is still visible.
- Token names: `--chroma-magenta`, `--chroma-cyan`, `--chroma-gold`, `--chroma-emerald`, plus `--chroma-gradient` (the four hues as a loop), defined on `:root` in `global.css`; dark mode defines the same values.
- Classes (`global.css`, `fx.css`): `.chroma-aura` (border and glow, on spell cards and the `+` row of an upgrade preview), `.plus-badge` (the `+`), `.stat-up` (changed numbers), `.projectile-prismatic` (the bolt), and `.cast-upgraded` on the arena while a `+` spell's action plays (gradient floats). Components: `SpellName`, `EffectLine`, `UpgradePreview` in `src/ui/SpellUpgrade.tsx`.

## 7. Consistency Across Screens

Every screen shares the same backdrop (nebula + stars, without the floor), frames, buttons, and type:

- **Backdrop:** a fixed layer behind the page (`body::before` in `theme.css`): the galaxy image under a dark wash and a vignette, so text reads on it. `<body>` is transparent (the page color stays on `<html>`). The battle arena draws its own sky and floor over it.
- **Panels and cards** (shop rows, die rows, Vault and character cards, the Floor detail, settings groups, the repaint dialog's face boxes): square corners, a 2px `--border` edge, a dark `--surface` fill, a faint top highlight, and a 3px drop shadow. What's picked (a character, a Floor, a die row, a swap pick, a die face) gets a `--charged` edge and glow.
- **Ornate panels** (`.ornate-frame` with `<FrameGems />`): reward cards, the Run End panel, confirm dialogs, the victory popup, the Spellbook sheet, and the New run hero carousel. The Spellbook keeps `position: fixed` and its gems sit just inside its corners, since it clips its edges. Overlays dim to `--bg-deep` at 72%.

- **Main Menu** (`MainMenu.tsx`, `menu.css`): the title scene on the nebula with a patch of the stone floor under the hero and an enemy (the arena's floor tile in the same perspective, their feet standing inside it, faded into the galaxy on every side, so there is no strip or hard edge); menu buttons are stacked tactile buttons (New run is the primary cyan). In the Windows app a **Quit** button closes the game, last in the stack as a plain menu button; browsers don't show it.
  - **Who's on it:** the hero is the selected character (the last one played). The enemy is the run in progress's current fight (in Reward or the shop, the next one), else the enemy the last finished run ended on (the one it lost to, or the Floor's final boss; `lastFoe` in `spill.meta.v1`), else a Puddle Slime. Of a group, the one with the most max HP (`runFoe`).
  - **Phones:** logo, tagline, then the two facing off on one floor patch, then the buttons.
  - **Desktop (900px and up):** a three-column grid. The logo and tagline span the top; the buttons (360px) fill the middle column alone; the hero stands in the left column and the enemy in the right, each centered on its own floor patch beside the buttons. **The menu never scrolls, and never cuts a button off:** it's exactly the window's height, the logo takes a quarter of it (`titleLogoPixel`: 8 to 20px per sprite pixel), and the fighters fit their column and 40% of the height (`titleFighterPixel`: 4 to 12). When something makes it taller than the window (the update notice, a translation wrapping a button), the logo steps down a pixel size at a time until it fits (`useLogoShrink`, down to 4). Only if even that isn't enough does the menu scroll, rather than clip. It fits the Windows app's smallest window (960×640) with all six buttons and the update notice.
- **Reward cards** (`RewardScreen.tsx`, `run.css` `.choice`): three `.ornate-frame` crystal cards; the icon stands on its own, centered, with no socket behind it; hover/focus glows `--accent`. After an elite win with **Quill**, an `.ornate-frame` notice sits above them (`.pet-upgrade`, `role="status"`): Quill's sprite at 44px, "Quill upgraded a spell for free!" in bold, and each spell it upgraded as an `UpgradePreview` (the Chroma Aura row). It comes from the `continue` action's `petUpgraded` events (`RunView.petUpgrades`), which a reload rebuilds by replaying the run, and it chirps (`pet`) with the `continue` action that made it (a restored Reward stays quiet).
- **Dice Shop** (`ShopScreen.tsx`): shop items are dark rows/cards in `--frame` borders; prices are the pixel coin and the number (`GoldPrice`, no "g"; screen readers hear "N gold"), also inside the Repaint, Replace, and Upgrade confirm buttons; Buy is primary; unaffordable items are flat and dim with their reason visible. With every dice slot full, a die's Buy button stays live with a "Swap a die" note and opens the **swap picker**: a confirm dialog showing the new die's faces, then your dice as selectable rows (`.swap-pick`, gold outline when picked), and **Replace · price**.
- **Repaint (Milestone 14, Issue #18)**: the Shop's right column is **Repaint**: a Spotlight Repaint row (its paint as a drop, name, and rarity badge, `.repaint-paint`) and a Draft Repaint row, both with Buy buttons like every shop row, then **Your dice** as read-only rows (`.shop-dice`: on desktop two per row with the die's name above its faces, so six dice take three rows and the shop still fits a 1280×768 window without hiding Spell upgrades). The Reward's paint tube card shows its drop as the card icon and its rarity badge before the detail line. Buying (or picking the tube) opens the **repaint dialog** (`RepaintDialog.tsx`, a confirm dialog widened to 440px): the given paint (if any), your dice, centered like the rest of the dialog: each die's name (muted, small) above a panel box (`.repaint-faces`) that holds only its six tappable faces and is as wide as they are (so they fit at 375px; the list never scrolls: the dialog grows with the dice, and six fit a 768px-high window; a shorter window scrolls the overlay, the dialog's top staying in view), no line under the title (the hint says what to do; a Draft's says that discarding gives no refund), the Draft's rolled paints (`.paint-picks`: one `.paint-pick` button each with the drop, the color name, and the rarity badge, in one row down to 375px, cyan when picked), and a hint line. A Draft's dialog has **Discard** instead of Cancel, and Escape does nothing there. Each face sits on a light square tile a shade above the panel (`--frame` at 8% fill, 22% 1px border, no shadow), lighter on hover, cyan when selected; dice elsewhere show bare drops with no tile. A **Dirty face** (Issue #36, `.face-dirty` from `DieFaces`) is the one to clean, so it stands out: a dashed `--dirty-rim` border on a mud tint (still cyan when selected), its label "Dirty. Repaint it to clean it" (`repaint.faceDirty`); static Dirty faces (the Shop's Your dice) get a faint mud tile.
- **Spellbook** (`Spellbook.tsx`): a large `.ornate-frame` sheet using the same spell cards, with every mix recipe listed under them as paint drops (`.recipe-list`). It takes the whole window height (24px margins on desktop); the title, the Unavailable-only toggle, and ✕ stay fixed at the top, and only the body (`.spellbook-body`: spells, mixes, legend) scrolls.
- **Battle Log** (`BattleLog.tsx`): a dark panel in a `--frame` border, body-font lines.
- **Settings** (`SettingsScreen.tsx`): grouped `.px-frame` panels. On PC (900px+) the panel is up to 1040px wide and the groups (`.settings-grid`, 12px apart, 8px between the parts of a box) form a symmetrical grid where every box in a row is as tall as the tallest in that row: three to a row; four make a 2×2; five (from the main menu) put three on top and two half-width boxes under them. Paused in a run there is no "Start a seeded run" box (a seeded run starts from the menus), so it's six boxes in two rows. The local-only Developer group is a full-width strip under the grid: its title and hint on one line, its five buttons in one row. Every version fits a 1024×768 or 1280×768 window without scrolling, in every language; button labels wrap to a second line when a translation needs it. The header holds the **language dropdown** (`.language-pick`, 🌐 then a `<select>` in the recessed-field style, at the header's right): "System (English)" first, then each language named in its own script; it applies at once, even mid-fight. Phones keep one column; the seed in the pixel font in a recessed field; danger actions use `.btn-danger`. Two-way choices (Display: Windowed / Fullscreen, Spells: Cast button / Auto-cast) are a row of two buttons, the chosen one primary with `aria-pressed`, plus a one-line hint. Local dev builds (`import.meta.env.DEV`) add a last **Developer** group (`.dev-tools`, `DevTools.tsx`): the Essence balance, **+1,000 ✦**, and **Reset progress** (`.btn-menu-danger`); release builds never render it.
- **Victory popup** (the battle's result overlay): after a non-seeded run's final fight, under the line about the win, the **Floor medal** it earns (`MedalAward` in `FloorMedals.tsx`, `.medal-award`): the tier medal at 50px beside "Gold medal earned!" in `--text` (the tier color is on the panel's frame and glow, since Bronze is too dim for body text) with an `--accent` **New** tag (or "Silver medal already earned" without the tag or glow), and "Floor N cleared with X" muted under it, in a panel tinted and outlined with the tier color. Then, a small gold list (`.gold-breakdown`): Victory gold, Unused paint (drops × gold, only when paint is left), Interest (`18g held → 3 × 1g`, only when there is any), and a ruled **Total** in gold.
- **Run End** (`RunEndScreen.tsx`): a large `.ornate-frame` panel, Victory in `--coin` / Defeat in `--danger`, stats in the pixel font. Below the stats, the Essence earned (a small breakdown like the Victory popup's gold list) and the new Essence total.
- **Run setup: Floor picker** (`CharacterSelect.tsx`, Milestone 10.7): the New run screen (titled "New run") starts with a **Floor** section above the character carousel: a row of five square buttons, one per Floor (`.floor-btn`, the number large, then a `✓` in `--hp` when cleared or a 🔒 when locked; locked ones disabled and dimmed; the picked one framed in `--accent` like a selected character card, with `aria-pressed`). On phones the five buttons share the width (no sideways scroll at 375px). Under them a framed detail card (`.floor-detail`) for the picked Floor: its name (and a "Cleared" tag), description, enemy HP/damage multipliers, the Essence multiplier in `--accent`, the boss's name, and what its first clear unlocks with a paint drop (`.floor-unlock`, muted once done). The sticky footer reads **Start Floor N as X** (or **Start Floor N as X with P** when a pet is picked). In the Vault, Healer/Demon cards and vault dice whose Floor is not cleared yet keep their dimmed look and show a disabled **Unlock · cost** with "Unlocks after clearing Floor N" as the reason. Multipliers are written `×1.25` (`formatMultiplier`).
- **Run End first-clear banner** (`RunEndScreen.tsx`, `.floor-clear-banner`): after the first win on a Floor, an `.ornate-frame`, softly glowing panel under the summary: "New Floor unlocked!" (or "You climbed the whole tower!" on Floor 5), then "Floor N is open" and, for Floors 2–4, the paint drop with "White paint unlocked: …". A win shows "Floor N cleared!" as the heading; the Essence breakdown gets a "Floor N bonus (×M)" line when the multiplier isn't ×1. The run's top bar label starts with the Floor ("Floor 2 · Fight 4/15 · Act 1"). The main menu shows Floors cleared in the Completion tooltip (Progression below).
- **New run: character carousel** (`CharacterSelect.tsx`, Issue #15): under the Floor picker, one framed panel (`.hero-carousel`) shows the selected character big in the middle (the idle hero sprite at 128px, 192px on desktop, gently bobbing), its name in a larger heading with ❤ max HP, an "N / M" count, then its description and starting dice (`DieFaces` rows) centered below. Only unlocked characters are in it. Arrow buttons (`.carousel-arrow`, no box: just a stepped pixel triangle in `--gem` with a `--frame-light` top (`.carousel-arrow-icon`, drawn with `clip-path`, mirrored by `.carousel-arrow-next`) on a 44×52px hit area that glows on hover, focusable, labelled with the character they go to) sit at the sides and wrap around; between them and the middle hero the previous and next heroes show small (56px) and dimmed/greyed (`.carousel-side`, clickable, hidden below 480px wide). With one character the arrows and neighbors are left out. Switching selects the character for good. A muted line under it says how many characters are left to unlock, with a text-styled **Vault** button (`.link-btn`) that opens the Vault. ← Back returns to the menu.
- **New run: pet step** (`PetCarousel` in `CharacterSelect.tsx`, Milestone 17): the New run screen has two steps, both under the same Floor picker. The first is the character carousel; once any pet is unlocked its footer button is **Choose a pet** (with none, it's **Start**, and a muted line counts the pets with a **Vault** link). **The screen never changes height between steps:** the two panels share one grid cell (`.step-stack`, the inactive one `.step-hidden`: `visibility: hidden`, `inert`, `aria-hidden`), each stretched to the taller; the "more to unlock" lines under them share a second cell, and the two footer buttons a third. The pet step is titled "Choose a pet" (← and Escape go back to the first step, keeping the picks; a trip to the Vault from it comes back to it, since `App` keeps the step) and is one `.hero-carousel` panel (`.pet-carousel`): the chosen hero big in the middle (176px, 132px on phones, bobbing) with the picked pet flying at his back (`.picker-party`, `.picker-pet`: half the hero's size, up and to his left, behind him, like in a fight), ◀ ▶ at the sides stepping through **No pet** and each unlocked pet in `PET_ORDER` (wrapping; each pick is remembered, `selectedPet` in the meta save), the pet's name with how it works (`.pet-kind`: Passive, Every turn, Fed, Tap), an "N / T" count, then its effect and drawback (`PetText`, below), or a muted "No pet" line. **Nothing moves when switching pets:** the content starts at the panel's top, the hero always keeps the pet's room on both sides (`.picker-party`, so he stays centered with or without a pet), and every choice's text sits in one stacked spot with only the picked one shown, so the panel is as tall as the longest and the arrows, hero, and page height never change. A muted Vault line counts pets still locked. Its footer is **Start Floor N as X with P**, focused on arrival.
- **A pet's effect and drawback** (`PetText`, `.pet-line` in `menu.css`; the Vault's pet cards and the New run pet step): two left-aligned strips, one per line, never labeled "Effect"/"Drawback" on screen. Each strip is recessed (`--recess` tinted 7% with its color), square-cornered, with a 1px edge in its color at 35% and a 3px left edge in full color, and starts with a 16px square gem (`.pet-mark`) filled with the color, holding a pixel-font `+` (effect, `--heal` green) or `-` (drawback, `--drawback` red) in `--recess`, with a soft glow; the text is in the same color. Screen readers hear "Effect: …" / "Drawback: …" from a hidden copy, since the color and mark alone can't tell them. The fight's pet tooltip shows the same two lines with 14px gems (`TipLine` tones `good`/`bad`, `.tip-good`/`.tip-bad`).
- **Vault** (`VaultScreen.tsx`, Issue #15): a main menu button (**Vault**, with the Essence balance in `--accent` beside its label, `.menu-btn-note`; the button never changes size, and a huge balance is cut with an ellipsis inside it, the full amount in its `aria-label` and `title`) opens it; it's the only place the main menu shows the balance; the New run screen links to it. Header like Character Select (← Back, "Vault", Essence balance). Three sections under plain headings (`.vault-title`), in this order: **Characters**, **Pets**, **Dice**. **Characters** (the three tier groups of character cards; an owned card shows an "Unlocked" tag instead of Select) and **Dice** (a muted note, then one card per vault die in the same card grid: "Name Die", the shop price (`60` then the coin, `in shop`) muted at the right, the six faces as `DieFaces` with a `dieTip` tooltip, the description, and the same **Unlock · cost** button or "Unlocked" tag). Locked dice dim only the description; their faces stay at full color so the paints read. Character cards are the old Character Select cards: hero sprite, the name, the max HP, the starting dice as small `DieFaces` rows, a one-line description, and an unlock button in the Essence cost (`.btn-buy` style, **Unlock · cost**, disabled when the balance is short). Locked cards are dimmed with their cost visible. Tier headings use the pixel font. Unlocking asks first in a confirm dialog. Each tier group and the Dice section is **one row** (`VaultRow`, `.vault-row`): three cards at a time on desktop, one on phones, with ◀ ▶ (`.carousel-arrow` style, 44px, `aria-label` "Previous/Next in <group>") at its sides that move it one card at a time and wrap around endlessly (both always available; after the last card comes the first), and a muted "N / T" count under it (the leftmost card's position). A group that fits (the Starter) shows no arrows; its cards keep the same width as a paged row's and sit centered. Cards in a row stack sprite on top, phones included, so a card fits between the arrows at 375px. A third section, **Pets** (a muted note, then one card per pet in one `VaultRow`, `.vault-pet-card`): the pet's sprite on top (66px, dimmed and greyed while locked, like a character's), the name with how it works at the right (`.pet-kind`), the effect and drawback (`PetText`, below), and the same **Unlock · cost** button or "Unlocked" tag; a locked card dims its effect and drawback. A pet not yet available shows a disabled button with the reason: "Earn the X achievement first" with that achievement's icon at the button's left (44px, its full height less a 4px padding, in color, `.btn-buy-icon`), so it's easy to find in the Trophy Room, then, for Cinder, "Needs Gold paint: clear Floor 4". Essence is written with the `✦` glyph (`formatEssence`, e.g. `1,250 ✦`) in `--accent`. The main menu shows the Completion bar in its top-right corner. A seeded run's Run End shows "Seeded run: no Essence" instead of the breakdown. Classes: `.character-card` (`.selected`, `.locked`), `.essence-balance`, `.menu-essence`, `.essence-earned` in `menu.css`.
- **Progression (Issue #26):** in the main menu's **top-right corner** (`.menu-progress`, 168px wide, right-aligned; pinned 16px/20px from the corner, or on a short phone-width window under 700px tall the menu's first row so it never covers the logo; after the buttons in tab order), **Completion N% (done/total)** with the percent in `--accent`, over a 10px recessed bar (`.progress-track`, `.progress-bar`: `--bg` well, 2px `--border` frame, inner shadow) whose fill runs gold → `--accent` → Chroma magenta → cyan with a soft gold glow; at 100% the fill is the full `--chroma-gradient`. The whole track is a focusable `Tip` with the breakdown as a list, one line each (Floors cleared, Characters unlocked, Dice unlocked, Medals earned, Achievements earned, Pets unlocked; `Tip` takes an array of lines and renders `.tip-list`) and has `role="progressbar"`. Every character shows **five Floor medals** (`CharacterFloorMedals` in `FloorMedals.tsx`, `.floor-medals`) in a row, each a small 8×10 pixel medal (a short ribbon over a round face) with a small, regular-weight roman numeral under it, 3px apart: won ones in their tier palette (I Bronze, II Silver, III Gold, IV Cosmic Emerald, V Prismatic) with a faint 2px glow in the tier color, the rest as thin empty rings with the numeral in plain `--muted` (no extra dimming, so it keeps 4.5:1). Each medal has a hover/tap `Tip` ("Cleared Floor 3 with Warrior" / "Floor 4 not yet cleared with Warrior"). The medal row is `aria-hidden` and not focusable; screen readers get one hidden sentence instead (`medalSummary`: "Warrior medals: Floors 1, 2, 3 cleared, 2 to go"), since the carousel and Vault rows are live regions that would otherwise read all five tips on every ◀ ▶. They sit under the name row: centered and 30px tall (20px on phones) on the New run carousel, left-aligned at 20px on Vault cards (dimmed with the rest of a locked card).
- **Tutorial (Issue #23)** (`TutorialScreen.tsx`, `TutorialGuide.tsx`, `tutorial.css`): the practice run uses the real battle, reward, and shop screens (topbar reads "Tutorial · Practice fight", then "Tutorial · Reward" and "Tutorial · Shop" with ❤ and the coin like a run's), narrated by the tower's final boss, **The Erasure** (its enemy sprite, idle, gently bobbing, a faint `--curse` glow), talking from a **speech bubble**: a `--surface` panel with a 2px `--accent` frame, a faint inset highlight, square corners, and a stepped tail pointing at the boss. "The Erasure" in `--curse` bold with the step count (`3 / 19`) muted at the right, the line in the body font, then **Skip tutorial** (`.link-btn`) and, on explain-only steps, **Next** (`.btn-primary`). The guide docks to the window corner that covers the least of what it points at (`chooseDock`; on phones a full-width strip at the top or bottom), and the boss stands at the screen edge.
  - **Spotlight:** while a step wants something, the whole screen dims (`.tutorial-dim`, `--bg` at 72%) except a hole around each spotlit element (`clip-path: path(evenodd, …)`); the dim also takes every click and drop outside the holes, so only the spotlit elements can be used. **Only the one thing to click next** gets the **holo frame** (`.tutorial-holo`): a 3px ring of the Chroma hues (§6.6) sweeping along it, a white sheen sliding around it, a pulsing magenta/cyan glow, and stepped corners. A drag destination (the bowl) is lit but unframed. Explain-only steps frame what they explain with a calmer holo (`.tutorial-holo-soft`: no pulse, no sheen, a slower sweep). The dim steps aside while beats play, the Spellbook is open, or a popup shows.
  - An off-script move (or a tap on the dim) swaps the line for the boss's retort for a moment, with the frame in `--red` and one short shake. During free play (the last step) there is no dim and the bubble is compact, in the arena under the dice rack (desktop) or a slim strip over the top bar (phones: no sprite or name, so the enemy stays in view). When the fight ends, the closing words sit centered over a scrim. After a win they come with **Start a run** / **Main menu** (first time) or **Back** (replay). After a loss there's a mocking line instead, with **Try again** (primary) and **Main menu** / **Back**. Using the ⚗ shortcut swaps the mix step's line for one noting that dragging works too.
  - A new player starting a new run anywhere (main menu, Run End, a typed seed) is asked first ("New to Spill?", **Skip** / **Play tutorial**, a `ConfirmDialog` with `cancelLabel`, shown by `App` over whatever screen is up). **Play tutorial** has focus first (`focusConfirm`), and Escape only closes the question (`onEscape`), since Skip is for good. Settings has a **How to play** group with **Replay tutorial**.
  - An explain-only step that follows an action (the opening roll, the end-turn recap) keeps its bubble hidden until the beats finish, so the guide never describes what hasn't played yet. A tap on the dim retorts on click, not on press, so a phone swipe to scroll doesn't. The bubble docks using its measured height. **Skip tutorial** is a text link with a 44×44px touch target. Escape leaves through Skip from anywhere in the tutorial (the result popup and closing words included), except that an open Spellbook or dialog (the shop's Swap a die, repaint, Targeted, and Draft pickers) handles it first. The bubble re-picks its corner once the page stops scrolling (not on every scroll event, nor for the battle log or Spellbook scrolling inside). An action refused by the game (e.g. not enough gold) shows the run's error text as the guide's retort ("Tsk. Not enough gold.").
  - Reduced motion: no pulse, sweep, sheen, shake, fade, or bob; the holo keeps a static gradient and glow.
- **Achievements (Milestone 16)** (`AchievementsScreen.tsx`, `AchievementToast.tsx`, `achievements.css`):
  - **Main menu:** an **Achievements** button between Vault and Settings, with `X / 29` beside its label (`.menu-btn-note`, like the Vault's Essence).
  - **Trophy Room:** header like the Vault (← Back, "Achievements", `X / 29` in `--accent`). Under it a wrapping row of filter chips (`.achievements-filter`: All, then the 7 categories; small square secondary buttons at their own width, 44px tall; the picked one gets the `--charged` border and glow, with `aria-pressed`). Then the cards (`.achievements-grid`: one column, two from 900px wide), each a square-cornered framed row (`.achievement-card`): the 64px icon, the name in the pixel font, the goal in the body font, and a status line: "Unlocked {date}" in `--accent` (the date in the current language, `Intl.DateTimeFormat`), or "Locked" in `--muted`. An achievement that unlocks a pet shows it at the card's right, vertically centered (`.achievement-pet`, at most 40% of the card): "Unlocks Quill pet" right-aligned beside the pet's 44px sprite, `--muted` (`--text` once earned); it fits within the icon's height, so the card (and its row neighbor) doesn't grow. On phones (one card per row, under 600px) the line sits under the sprite in a 76px column. An earned card's border warms toward `--accent`. Locked cards show their name and goal in full (nothing is hidden), greyed to `--muted` so earned ones stand out at a glance. **Extreme** cards get an `--extreme` 3px inner left stripe, an `--extreme` border (glowing once earned), and a small uppercase **Extreme** tag in the status line.
  - **Unlock toast:** top center, over every screen (`.achievement-toast-region`, `position: fixed`, `pointer-events: none`, `role="status"`): a square `--accent`-framed panel, 360px wide at most, with the 48px icon, "Achievement unlocked!" small and uppercase in `--accent`, and the name in the pixel font. One at a time from a queue; each slides in, holds, and fades over 4 s (one CSS animation), and plays `unlock`. While a fight's beats play, the next toast waits (`holdAchievementToasts`), so a toast never gives away a hit before it lands; one already on screen stays and finishes its 4 s, so it never shows (or sounds) twice. Reduced motion: no slide or fade, it just shows for 4 s.
- **Hero variants:** the selected character's hero sprite replaces the Apprentice in the battle arena and on the main menu's title scene. The five new sprites share the Apprentice's palette structure and size, so they sit on the same floor and frame.
- **Dialogs and overlays** (`ConfirmDialog.tsx`, pause panel, tooltips): `.ornate-frame` panels over a `--bg-deep` scrim at ~70% opacity. Tooltips are small `--frame`-bordered panels with body-font text.
- **Top bar** (`run.css` `.topbar`): a dark strip with a `--border` bottom rule; the pixel logo (`<BrandLogo />`), then stage, HP, and gold in the pixel font. It's a three-column grid (`1fr auto 1fr`), so the stage line (Floor · Fight · Act) is always centered, whether or not there are stats on the right. The gold counter (here and on the player card in a fight) is a focusable `Tip` that gives the interest the next win would pay.

## 8. Pixel-Art Sprites

- Gameplay sprites stay **code-drawn pixel grids** in `src/data/sprites.ts` (or beside their component, like `DROP_ROWS` in `PaintDrop.tsx`, the game's one 12×12 paint drop, also used on the dice faces), rendered by `PixelSprite`.
- **Heroes match the enemies' style:** 22×22 grids drawn at the same pixel scale as the enemies, with the same dark outline, a base/light/dark shade per material, and white eyes with dark pupils. They carry more detail than the old 16×16 heroes (hat band, hair, belt, paint stains, a two-pixel brush or weapon).
- **Pets** (`PET_SPRITES`, Milestone 17) are 22×22 like the fighters (11-wide left halves, mirrored), small creatures standing on the bottom rows, with the same dark outline and white eyes; frames `idle` and `blink`. Scrape: a steel pill bug with a palette-knife fin and a `--gem` brow. Quill: an ink-blue bird with a white quill crest and a gold nib. Hum: a gold bumble critter with frost wings and `--black` stripes, its belly (`F`) its favorite color (`petSprite(id, favorite)`; Purple where none is known, as in the Vault). Smear: a green slug with eyes on stalks and `--blight` spots. Cinder: an ember fox cub. Gilt: a round gold toad with a coin belly. Prism Beetle: a beetle whose shell runs through the Chroma Aura hues. Every color is a §2 value. They're drawn at 66px in the Vault and New run, 44px on the Reward notice and phones' arena, and half the hero's scale on desktop.
- Every frame in a sheet is a rectangle of the same size (`src/data/sprites.test.ts` checks this); add new sheets to that test.
- UI sprites for this theme: **cauldron**, **potion flask** (empty / filled / cracked), **status overlay particles** (`OVERLAY_SPRITES`: droplet, flame, frost, wisp, rune, ward, coin, sparkle, shield; two frames each, §5.1), the **Dirty splat** (`STAIN_SPRITE`, 10×10, Dirty's colors: the Stain intent icon and the splatter beat, §6.1), and optional icons where emoji read poorly.
- **The gold coin is a sprite, never an emoji** (`COIN_ICON`, 7×7, drawn by `CoinIcon.tsx`): the 🪙 emoji (Unicode 13) is missing from some Windows emoji fonts, where it showed as a blank box in the installed app. Gold is never written with a "g" unit. Counters and price tags put the coin first (the top bar and player card, shop prices via `GoldPrice`, the gold reward card). In text the coin takes the unit's place after the number: catalogs write `{coin}` (`+{amount}{coin}`), and `coinText()` draws it (`.coin-inline`) in tooltips, the battle log, the Victory lines, spell effects, gold floats, the Vault price, and the tutorial's lines, with the word for gold (`gold.word`) for screen readers. A `{coin}` message only goes where `coinText()` renders it, never into a label or `title`. `CoinIcon` is drawn at 2 CSS px per pixel beside text (`COIN_TEXT_SIZE`) and 5 on the reward card; it is `aria-hidden`, so the amount's label still says "gold". `scripts/coin-glyph.test.ts` fails if 🪙 comes back in `src/ui/` or a catalog. Prefer a sprite over any emoji newer than Unicode 6 for the same reason.
- **Achievement icons** (`AchievementIcon.tsx`, `ACHIEVEMENT_ICONS` in `src/data/achievements.ts`): built only from the game's own sprites, never new drawings per achievement. A main piece (a paint drop, a one-color die, a status particle, a Floor medal, a hero or enemy, the coin, or the cauldron) at 66% of the tile, and an optional smaller piece at 36% in the bottom-right corner, on a recessed tile (`--recess`, `--frame-dark` border). The corner piece is often **`FORBID_SPRITE`** (9×9, a `--danger` ring and slash) for a "without" challenge. Locked icons are the same art in greyscale at 65% brightness. `npm run achievement:art` captures them at 256×256, unlocked and locked, as Steam's icons (`docs/steam/achievements/`).
- Palettes use the values in §2. Outlines use a near-black. Fill colors that depend on paint (flask liquid, cauldron pool) are passed in at render time, as `dropPalette` does.
- Scale by whole pixels only. Desktop fighters scale with the window, 4× to 14× (`fighterPixel`, §5); UI sprites pick a fixed whole-pixel scale per breakpoint.

### 8.1 Generated art

Textures too big to draw as grids come from `scripts/gen-art.mjs` (`npm run art`), a seeded generator whose PNGs are committed in `src/assets/ui/` and imported through Vite:
- `nebula.png` (140×160): value-noise nebula in a 7-step dark-blue/violet palette with 4×4 ordered dithering, a sprinkle of star pixels, and three small spiral galaxies. The arena's sky and the color pool's palette fill.
- `floor-stone.png` (48×36): a 3×3 block of stone tiles with dark grout, a lit top edge, and a few chips.
- They render with `image-rendering: pixelated`. The generator is deterministic; `scripts/art.test.ts` checks that the committed files match what it makes, so re-run `npm run art` after changing it.

## 9. Motion

- Motion is short and physical: buttons press down, drops lift, the vial pulses, stars twinkle slowly.
- Everything new must respect `prefers-reduced-motion: reduce`: no pulses, bobs, or twinkles; state changes become instant. Follow the existing `@media (prefers-reduced-motion: reduce)` blocks in `battle.css` and `fx.css`, and `useReducedMotion` in `anim.ts` for JS-driven motion.
- No motion blocks input or changes timing of the event playback (`usePlayback.ts`).
- The Stain splat (§6.1) plays inside its 0.45s beat and is still under reduced motion.
- The pet flies (`.pet-fly`, a 1.2s bob with a little drift, in the fight and on the New run pet step) and hops once (0.3s) on the beats it acts; under reduced motion it stays still and Hum's charged glow stays (it never pulsed).
- Status overlays (§5.1) loop gently (0.3–2.4s, `transform`/`opacity` only) and flare inside their beat; under reduced motion they stay visible but still.

## 10. Technical Constraints

- **Where changes go:** `src/ui/` (CSS and components), `src/data/sprites.ts` (new UI sprites), and `index.html` (font loading). No changes to `src/engine/` or gameplay data; the redesign is visual only.
- **Keep all interaction working:** drag-and-drop (`useDrag.ts`, `data-drop` targets), click/tap-to-place, keyboard (Enter to lift/place, Escape to go back, focusable tooltips), and all `aria-*` labels. Decorative sprites and backdrops are `aria-hidden`.
- **Tutorial anchors:** the tutorial finds battle elements by `data-tutorial` (`dice`, `pool`, `chip:<i>`, `bowl`, `bowl-slot:<i>`, `bowl-result`, `spell:<id>`, `slot:<id>:<i>`, `cast:<id>`, `mix-tag:<id>`, `intent:<i>`, `spellbook`, `end-turn`, `enemy:<i>` (an enemy's card), `target:<i>` (the button that aims at an enemy), `player` (the player's card); after the fight `reward:<i>` (each reward card that can be picked, in `RewardScreen`; the reward step frames them all) and, in `ShopScreen`, `shop`, `shop-dice`, `shop-services`, `shop-repaint` (the Repaint and your dice column), `shop-upgrades`, `leave-shop`; `ANCHOR_KINDS` in `src/ui/tutorial.ts`). Keep them on the same elements when restyling the battle screen.
- **Keep the responsive breakpoints:** `useDesktop` (`min-width: 900px`) in `useMediaQuery.ts` and the matching CSS `@media` blocks; desktop fighter sizes come from the window size (`useWindowSize`, `fighterPixel`). The desktop battle screen still fills the window with no scrolling; phones keep the single column.
- **Performance:** backdrops are CSS gradients or small tiled sprites, not large images; no heavy shaders or canvas effects.
- **Tokens first:** new colors are added as tokens in §2 before use. Update this file when a token, utility, or rule changes.

## 11. Audio (Milestone 12)

Code lives in `src/audio/` (no React); `src/ui/useAudio.ts` wires it to the page. Credits: `CREDITS.md`.

- **Tone:** soft chiptune that matches the pixel art. Square, triangle, and sine waves, plus filtered noise for hits, fire, and dice. Sounds are short and dry, with no reverb, and bright waves go through a low-pass so nothing is harsh.
- **Sound effects are generated:** each one is a recipe of one to three voices in `sfxPresets.ts`, played by the small synth in `synth.ts` (envelope, pitch slide, vibrato, arpeggio, low-pass). No sound files ship. To add a sound, add an `SfxId` and its recipe. The test keeps every voice at volume ≤ 0.5 and every sound under 1.5 s.
- **Loudness:** UI clicks are quietest (≈ 0.06), combat beats are in the middle (0.15–0.35), and only big moments (heavy hits, victory) are louder. Music sits under the effects: its slider defaults to 60% against 80% for effects. Sliders are squared to gain, so they feel even. At most 3 copies of one sound ring at once.
- **Which events make sounds** (`sfxFor`, `runActionSfx`, `clickSfx`):

| Event | Sound |
|---|---|
| Roll, then each die landing | `roll`, `dieLand` (timed with `dieLandMs`) |
| Mix | `mix` |
| Spell cast | By its first cost color: fire (red, orange), water (blue, cyan), frost, nature (green, blight), light (white, pink), shadow (black, grey, crimson), arcane (purple, or 3+ colors), gold |
| Damage | `hit` (enemy), `hitBig` (10+), `hurt` (player), `blockedHit` (all soaked by Block), `poisonTick`, `burnTick` |
| Block, status, heal, gold, cleanse | `block`, `status`, `heal`, `gold`, `cleanse` |
| Enemy acts / is Silenced or resists | `enemyAct` / `resisted` |
| A Stain lands / fizzles (Issue #36) | `stain` (a wet noise slap over a low sinking blip) / `resisted` |
| The pet acts / is ready to guard again (Milestone 17) | `pet` (a soft two-note chirp); its results sound as usual after it. Arming Scrape and Prism Beetle's drops add nothing to the chirp |
| Scrape absorbs an action / Hum eats its color / Hum's sting | `parry` (a bright metal ring) / `feed` (a soft rising blip) / `hurt` |
| Quill's free upgrade appears on the Reward | `pet` |
| Victory, defeat | `victory`, `defeat` |
| Buttons | `click`; `back` for Back buttons; `data-sfx="<id>"` picks another, `data-sfx="none"` silences one. Buy and reward buttons stay quiet: their action plays `buy` / `reward` |
| Shop purchase, reward pick, refused action, Vault unlock, achievement toast | `buy`, `reward`, `error`, `unlock`, `unlock` |

- **Music** (`musicFor`): menu, Character Select, Vault, and the Trophy Room play `menu`; the tutorial and normal fights play `fight`; elites play `elite`; bosses play `boss`; Reward and Shop play `calm`; the run end plays `end`. Settings keeps the music of the screen under it. A mood with no file plays its stand-in (elite and boss → fight, end → menu). Tracks loop and crossfade over 0.8 s.
- **Lifecycle:** audio starts on the first key or pointer press (Electron allows it at launch). It holds, with the music paused, while the tab is hidden or the window is out of focus. Sound off silences everything without moving the sliders.
- **Reduced motion:** beats still make their sounds, but the dice-landing ticks are skipped.

