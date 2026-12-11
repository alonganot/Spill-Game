# RULES.md — Spill Core Combat & Turn Rules

## 1. Color Pool & Carry-Over
- Rolling dice at the start of a turn adds rolled colors to the active **Color Pool**.
- Unspent colors in the Color Pool **carry over** to subsequent turns (up to `MAX_POOL_SIZE` configured in `src/data/`).
- Whenever a color is consumed—either to **mix** a new color or to **trigger** an attack/ability—it is immediately **removed** from the Color Pool.
- If a roll would overflow the pool, colors are added in dice order until the pool is full; the rest are **discarded** (reported in the `rolled` event).
- A die can roll a **secondary color** (a vault die, §4 Vault): it goes into the pool as it is, exactly like a mixed color, and pays for spells that cost it with no mixing.
- **Dirty paint** (Issue #36): a face an enemy has **Stained** (§3) rolls a **Dirty** drop. It enters the pool like any rolled drop: it takes a slot toward `MAX_POOL_SIZE` and carries over between turns. But it **can't be mixed or spent** on any spell. Nothing removes it from the pool, so it clogs a slot until the fight ends (the pool resets each fight, §4).

## 2. Base Colors, Mixing & Triggering Attacks
- **Base Dice Colors:**
  - `Red` — Fire
  - `Blue` — Water
  - `Green` — Nature / Poison
  - `White` — Purity: cleansing, holy protection
  - `Black` — Shadow / Curse: silencing enemies, making them take more damage
  - `Gold` — Economy: gold for the run mid-fight, and Bounty on enemies
- Starter dice stay Red/Blue/Green. White and Black arrive through themed shop dice and Repaint (§4). **Gold comes from Repaint** (a Reward paint tube, or a Shop Spotlight or Draft repaint) **or the Golden Die** (all six faces Gold, a vault die, §4 Vault): no starter, character, or regular shop die has a Gold face.
- Secondary colors come from **mixing**, or rolled straight from a **vault die** (§4 Vault). Either way they can't be mixed again.
- **Mixing:** Consumes specified input colors from the Color Pool and adds one resulting secondary color to the Color Pool:
  - `Red + Blue -> Purple`
  - `Blue + Green -> Cyan`
  - `Red + Green -> Orange`
  - `Red + White -> Pink` — Heal
  - `White + Black -> Grey` — Balance: heavy defense and neutralizing
  - `Red + Black -> Crimson` — Vampiric: damage plus heal
  - `Green + Black -> Blight` — Plague: amplifies Poison
  - `Blue + White -> Frost` — Chill: weakens enemy attacks
- Mixing order doesn't matter (`Blue + Red` = `Red + Blue`). Pairs with no recipe (e.g. `Red + Red`, `Blue + Black`, `Green + White`, anything with Gold, anything with a secondary color, or anything with Dirty) are invalid. Gold has no mixes: it is spent as it is. Dirty is neither a base nor a secondary color: no recipe and no spell uses it.
- **Gold spells** (`src/data/attacks.ts`):
  - `Mint` (Gold): +2 gold (`GOLD_SPELL_PAYOUT`). Mint+: +3.
  - `Bounty` (Gold + Green): 1 Bounty stack on the target, then 3 damage. Bounty+: 2 stacks, then 4 damage. The Bounty lands first, so a killing hit pays it out too.
  - `Gilded Ward` (Gold + Blue): 5 Block and +1 gold. Gilded Ward+: 7 Block and +2 gold.
  - Gold from a spell (or a Bounty) goes **straight into the run's gold**, mid-fight. It stays even if the fight is lost, and it counts as gold held for that fight's interest (§4).
- **Triggering Attacks / Abilities:** Consumes required colors or combinations from the Color Pool to apply effects such as direct damage, block/shield, status effects, or multi-color/stack combos.
  - Damage, Poison, Burn, Curse, Silence, Chill, and Bounty hit the **target** enemy. Block, Heal, Cleanse, and Gold go to the player.
  - **Targeting:** the player picks which living enemy a spell is aimed at (by default, the first living one). Aiming at a defeated or missing enemy is invalid.
  - **Area spells** (e.g. Splash, Miasma, Spore Cloud, Radiant Burst) apply their enemy effects to **every living enemy** instead.
  - A spell's effects resolve in their listed order (so a Block that depends on the player's statuses sees any Cleanse listed before it).
  - Attacks can be triggered any number of times per turn while colors remain.
  - Poison stacks add up. **Burn stacks add up too:** each application adds 1 Burn stack.
  - Enemies are checked for defeat right after each attack. A defeated enemy stays in its place at 0 HP and does nothing more.
- **Heal:** restores player HP, capped at max HP. Healing at full HP does nothing (the spell still resolves its other effects).
- **Cleanse:** removes Poison and Burn stacks from the player — all of them, or up to a set number of each (e.g. Radiant Burst removes 1 Poison and 1 Burn stack).
- Invalid actions (unknown attack, missing colors, no recipe, invalid target, battle already over) change nothing.

### Enemy statuses (from White/Black spells)
Enemies can carry Poison and Burn (above) plus these. All values (`curseBonus`, `chillMultiplier`, durations) live in `STATUS_CONFIG` in `src/data/`. None of them stack; applying one again just keeps it on.
- **Curse:** every instance of damage the enemy takes gets `+curseBonus` (default `3`): each spell damage effect (area included) and each Poison or Burn tick. The bonus is added before Block absorbs damage. Curse **clears at the end of the status step** of the turn it was applied (§3, step 3), so it lasts the rest of the player's turn plus that turn's status ticks.
- **Silence:** the enemy **skips its next action** (no attack, block, or status on the player). The skipped intent counts as used, so its intent cycle moves on. Silence then clears and the enemy gains **Silence Immunity**, which lasts until the end of its next action, so it always acts on the turn after a silence. Hush+ (Milestone 9) silences without granting this immunity. Silence aimed at an immune enemy does nothing: a spell whose only effect is Silence (Hush, Hush+) **can't be cast** on an immune target (its card says "Target is immune to Silence"), while a spell with other effects (Eclipse) can, and only its Silence is resisted. An enemy can therefore be silenced at most every other turn. **Stain can't be Silenced** (Issue #47): an enemy whose next action is a Stain resists Silence the same way, so Hush can't be cast on it (its card says "Stain can't be Silenced") and an area Silence skips it.
- **Chill:** the enemy's next action, if it is an Attack, deals `chillMultiplier` (default `0.5`) damage per hit, rounded down. Chill clears after the enemy's next action, whatever that action is. A silenced enemy keeps its Chill until the action it actually takes.

### Bounty (from Gold spells)
- **Bounty** is a stacking enemy status: each application adds its stacks (two Bounty casts = 2 stacks). It **never decays**; it lasts until the enemy is defeated or the fight ends.
- When an enemy with Bounty is **defeated** (drops to 0 HP), the player immediately gains `stacks × bountyGold` gold (`BOUNTY_GOLD_PER_STACK`, default `3`, in `src/data/balance.ts`): 2 stacks pay 6 gold. It pays once, whatever the killing blow: spell damage, area damage, a Poison tick, or a Burn tick. An enemy with no Bounty pays nothing.

### Spell upgrades (`+`) (Milestone 9)
- A spell with an `upgrade` config in `src/data/attacks.ts` can be upgraded once per run to its `+` form (e.g. Inferno -> Inferno+). Spells without an `upgrade` config can never be upgraded (every one of the 27 starting spells has one, the 3 Gold spells included).
- An upgrade changes the spell's numbers or effects, never its color cost, so a dice setup that already cast the spell still works.
- Upgraded stats are roughly +30% to +50% on the numeric value. Area spells are the exception: they cost two colors and hit every enemy, so their upgrades roughly double (up to +100%). Where it fits, an upgrade adds a stack instead (e.g. a second Burn effect: Burn 1 -> 2 stacks).
- Upgrades last for the rest of the run: `upgradedSpells` in `RunState` lists them, and every later fight resolves them with the `+` effects.
- The upgraded spell is shown as `Name+` everywhere the spell appears (workbench, Spellbook, previews, tooltips, the battle log).
- Upgrades are offered at Reward stops and Shop stops (§4). Every choice drawn from the run RNG is part of the action log, so saves replay exactly.
- The `+` forms (`upgrade` in `src/data/attacks.ts`) add a second Burn to Inferno+ and Wildfire+, Chill to Prism+, make Hex+ curse every enemy, and make Hush+ silence without granting Silence Immunity (so the enemy can be silenced again right after its skipped action).

## 3. Turn Structure & Resolution Order
1. **Start of Player Turn:** The player's Block from the previous turn expires (resets to `0`). Roll dice and add resulting colors to the Color Pool (respecting `MAX_POOL_SIZE`). Then an **Every turn** pet acts (Smear's Poison, §4 Pets).
2. **Player Action Phase:** The player may perform any valid sequence of mixes and attack triggers using available colors in the Color Pool, then end the turn. Heal, Cleanse, Curse, Silence, and Chill take effect immediately when their spell is cast. A **Tap** pet is used here too (arming Scrape), and a charged **Fed** pet fires with the spell it doubles (Hum, §4 Pets).
3. **End of Turn / Status & Enemy Phase:**
   - Resolve status effects (each living enemy in order, then the player; Poison before Burn):
     - **Poison:** Deals damage equal to current stack count, then decreases stacks by `1` (removed when reaching `0`).
     - **Burn:** Deals the configured burn damage **per stack** (e.g. 2 stacks × 4 = 8), then every stack is **removed** (cleared).
     - A **Cursed** enemy takes `+curseBonus` on each of these ticks (once for its Poison tick, once for its Burn tick).
     - An enemy a tick defeats pays its **Bounty** right then, before the victory check.
     - Status damage **ignores Block** and goes straight to HP.
   - **Curse clears** from every enemy once the status step is done.
   - Each living enemy acts in order, left to right, on its own intent:
     - An enemy's own Block resets right before it acts (Silenced or not), so Block it gains lasts through the player's next turn.
     - **Silenced:** the enemy skips this action; Silence clears and Silence Immunity starts. Otherwise it acts:
     - **Attack:** deals damage `hits` times (default once), each hit reduced by **Chill** if the enemy is chilled. Each hit reduces **Block** first, then **HP**; hits stop once the player is down. If **Scrape** guards against this enemy (§4 Pets), its first hit (or its Poison, Burn, or Stain) is absorbed instead.
     - **Block:** the enemy gains Block.
     - **Poison:** adds Poison stacks to the player.
     - **Burn:** adds 1 Burn stack to the player.
     - **Stain** (Issue #36, buffed in Issue #47): turns **N random faces** of the player's dice **Dirty** (§1), for the **rest of the run**. N is the Floor's **Stain count** (Floors below: 1 on Floors 1–2, 2 on Floors 3–4, 3 on Floor 5). Each face is drawn from the run RNG (one draw per face), evenly among every face of every die that isn't Dirty yet, so the N faces are all different. It changes the run's own dice, so the very next roll (this fight's next turn) already uses it, and so does every later fight, until the face is repainted (§4). If fewer than N faces are clean, it stains those that are; if every face is already Dirty, the Stain does nothing. Stain deals no damage, isn't scaled by Act 3, and **can't be Silenced** (§2). Ink Blob (Act 1 elite) and Grand Smudge (Act 2 boss) Stain as their second action, and so do Floor 4's Solvent Wraith and Solvent Leech and Floor 5's Void Painter and The Erasure.
     - **Heal:** the enemy restores HP, each heal capped at max HP, to one of:
       - **itself** (`self`, the default);
       - **every hurt enemy** (`all`), itself included;
       - **the hurt enemy with the lowest HP** (`lowest`), itself included; ties go to the leftmost. Bosses use this to keep their weakest ally (or themselves) up.
       Only living enemies missing HP are healed; defeated enemies stay down. Chill doesn't weaken a heal (it only softens attacks), but a Silenced enemy skips it like any action. Tougher enemies (Act 3, higher Floors) heal for more, the way their Block grows.
   - **Heals only when needed:** at the start of each player turn (fight 1's included), an enemy whose next intent is a Heal that would heal no one (everyone it could heal is at full HP) skips it and moves on to its next intent, so the intent shown is always a real action. The intent is then fixed for the turn: hurting an enemy during your turn doesn't swap a shown Attack for a Heal, and a shown Heal still happens (healing whoever is hurt by then). An enemy whose only intents are such Heals keeps showing its Heal.
     - After an enemy really acts (not Silenced), its **Chill** and **Silence Immunity** clear.
     - Each enemy's intents run in their listed order and loop. Every enemy's next intent is shown to the player, marked when it will be skipped (Silenced) or weakened (Chilled).
   - Check victory/defeat conditions after each resolution step. The battle is won the moment **every** enemy is defeated. If the player is defeated, no new turn starts.

## 4. Run Loop
- A run is **15 fights in 3 acts of 5**. Fights 1–3 have one enemy; from fight 4 on, every fight has 2–3. Elites are fights 3, 8, and 13; act bosses (with minions) are fights 5, 10, and 15. Act 3 reuses earlier enemies, tougher.
- **The seed picks the fights.** Each fight has a few possible enemy groups (`src/data/encounters.ts`, one table per Floor), and a new run draws one group per fight from the run RNG before fight 1. The same seed always meets the same fights; a different seed usually meets different ones. Fight 15 is always the Floor's own boss.
- **After every fight but the last:** a free **Reward** pick, then a **Shop**, then the next fight. Beating the final boss wins the run; losing any fight ends it.
- **HP carries over** between fights (including HP healed during a fight). Block, all statuses (player and enemy), and the Color Pool reset at the start of each fight.
- Each won fight pays **gold** (elites and bosses pay more), plus a **leftover paint bonus**: 1 gold for every color still in the Color Pool when the fight is won (**Dirty drops pay nothing**, and with Gilt no drop does, §4 Pets). Unspent gold carries over.
- **Gold interest:** every won fight (the final boss included) also pays **+1 gold for every 5 gold held**, rounded down, up to **+5** (reached at 25 gold). It is counted on the gold held when the fight is won, before that fight's own gold is added (e.g. winning with 18 gold held pays +3). Gold earned during that fight (Gold spells, Bounty) is already held, so it counts. `INTEREST_GOLD_STEP` and `MAX_INTEREST_GOLD` in `src/data/economy.ts`.
- The Victory popup shows the base gold, the leftover paint bonus, the interest (when there is any), and the total. Hovering or tapping the gold counter (top bar, or the player card in a fight) tells you the interest your next win would pay.
- **Dice:** a run starts with the dice and max HP of the character it was started with (see Characters below). Every character starts with a **dice cap** of 3. Regular shop dice have base-color faces only (Red, Blue, Green, White, Black, Gold); vault dice (Vault below) also have secondary-color faces. Most starting dice are base-color only too, but Pyro, Support, and Plaguemancer each start with a vault die (Magma, Rose, Void).
- **Reward stops:** pick 1 of 3 offers: Gold, Heal (can't go above max HP), and one more that the run RNG picks between a **Free paint tube** and a **Free Spell Upgrade**, at even odds (`upgradeRewardChance`; always the paint tube with Quill, §4 Pets). A paint tube names its color up front (e.g. `Free Black paint`) with its rarity badge, drawn by the run RNG with the **paint rarity** weights (Repaint below); taking it paints **one face** of your choice to that color. Free Spell Upgrade is left out once no spell can be upgraded. A Free Spell Upgrade offer names its spell up front (e.g. `Upgrade Inferno -> Inferno+`) with a preview of the `+` form (its new numbers highlighted). Elite and boss rewards are bigger.
- **Shop stops** (leave whenever you like):
  - **Repaint,** two options, each painting **one face** of any owned die (like spell upgrades below), each **once per visit**:
    1. **Spotlight Repaint** (cheapest, 12g): one paint drawn with the paint rarity weights (below) on arrival at the shop, shown with its rarity badge. You choose the face.
    2. **Draft Repaint** (15g, +5g for each repaint bought in a shop earlier in the run, Spotlight included, and a discarded Draft counts too since it was paid for; a Reward paint tube doesn't count): you pay first, then the run RNG draws **3 distinct paints** with the rarity weights, each shown with its badge. You pick one and a face. Unlike a Draft Upgrade you may **discard** the paints instead (no refund). Until you pick or discard, nothing else in the shop can be done, leaving included, and the pick comes back after a reload.
  - **Heal:** restore a fixed amount of HP for gold (not allowed at full HP).
  - **+1 dice cap:** price rises after each purchase; the cap can't go above 6.
  - **Spell upgrades:** three options while an upgradable spell is left, each with its own price (see §2). Each can be bought **once per visit**:
    1. **Spotlight Upgrade** (cheapest, 25g): one spell, picked by the run RNG on arrival at the shop (after the reward, so never the spell just upgraded), at a discount.
    2. **Draft Upgrade** (35g): you pay first, then the RNG draws up to 3 upgradable spells, and you **must** pick one: the pick can't be cancelled, comes back after a reload, and you can't leave the shop until you pick.
    3. **Targeted Upgrade** (60g, +10g for each spell upgrade bought in a shop earlier in the run; a free reward upgrade doesn't count): pick any upgradable spell.
- **Dice for sale:** 2 random themed dice per visit; each can be bought once. With a free slot under the cap, it's added to your dice; you can instead **replace** one of your dice with it (the new die takes the old one's place), and with every slot full, replacing is the only way to buy. Once White and Black are unlocked (Floors below), the pool includes White/Black dice (e.g. Cleric: White/Red/Blue, Occult: Black/Green/Red, Monochrome: White/Black). Vault dice unlocked with Essence join the pool too (Vault below).
- **Repaint** (Reward paint tube, Spotlight, or Draft) paints one face at a time, to an unlocked **base** color or a **Secondary** color whose recipe's base colors are both unlocked (Purple, Cyan, and Orange from the start; Pink and Frost with White; Grey, Crimson, and Blight with Black too). A painted Secondary face rolls into the pool as it is, like a vault die's (§1). Any face can be repainted, a vault die's secondary faces and **Dirty faces** included (repainting is the only way to clean a Dirty face), but not to the color it already has. No repaint ever draws or paints Dirty.
- **Paint rarity** (Issue #18, `PAINT_TIERS` in `src/data/colors.ts`): every Repaint draw rolls a tier by weight, then one of its colors at even odds:
  - **Primary**, weight 60: Red, Blue, Green.
  - **Cosmic**, weight 30: White, Black, Gold (only the unlocked ones).
  - **Secondary**, weight 5: the mixed colors above (only those whose base colors are unlocked).
  - With every tier in play that's about 63% / 32% / 5%. Only colors that some face of your dice lacks are drawn, so a drawn paint can always be used (if none fits, every unlocked one is in play). A tier left with no color shares its weight out among the others in proportion (e.g. Floor 1, with no Cosmic paint: Primary 60/65, Secondary 5/65). A Draft draws again for each paint, without the ones already drawn.
  - The tube, the Spotlight, and each Draft paint show their tier as a badge.
- Prices, rewards, and gold amounts live in `src/data/economy.ts`.

### Characters & Essence (Milestone 10)
- **Characters:** the run starts with the chosen character's dice and max HP. Every character starts with a dice cap of 3. The default is Apprentice.

| Character | Tier | Cost | Starting dice | Max HP |
|---|---|---|---|---|
| Apprentice | Starter (free) | — | Standard ×2 (Red ×2, Blue ×2, Green ×2) | 40 |
| Warrior | 1 | 500 Essence | Ember ×2 (Red ×4, Blue, Green) | 44 |
| Tank | 1 | 500 Essence | Lagoon (Blue ×3, Green ×3) + Standard | 42 |
| Venom | 1 | 500 Essence | Moss (Green ×4, Red, Blue) + Tide (Blue ×4, Red, Green) | 40 |
| Demon | 2 | 2,000 Essence | Standard + Shade (Black ×4, Red, Green) | 40 |
| Healer | 2 | 2,000 Essence | Standard + Halo (White ×4, Red, Blue) | 28 |
| Pyro | 1 | 1,000 Essence | Standard + Magma (Orange ×2, Purple, Red ×2, Green) | 40 |
| Support | 2 | 2,500 Essence | Standard + Rose (Pink ×2, Frost, White, Red, Blue) | 35 |
| Plaguemancer | 2 | 2,500 Essence | Standard + Void (Crimson, Blight, Grey, Black, Red, Green) | 35 |

- Shade and Halo are starting dice only; the shop doesn't sell them.
- Pyro, Support, and Plaguemancer (Issue #17) start with a vault die (§4 Vault), so they roll pre-mixed secondary colors from fight 1. Buying one of them doesn't unlock its die for the shop: Magma, Rose, and Void are still unlocked separately in the Vault.
- Prices vary within a tier; each character's price is on its Vault card.

- **Choosing and unlocking:** New run opens the New run screen (after the abandon confirmation, if a run is in progress): the Floor picker, then the unlocked characters, one at a time, with ◀ ▶ to switch. Characters are unlocked with Essence in the **Vault** (main menu, Vault below). Continue skips the New run screen and resumes the saved run with its own character. Unlocks are permanent and can be bought in any order, except that some characters also need a Floor cleared first: Pyro Floor 1 (like its Magma die), the Healer and Support Floor 2 (White), the Demon and Plaguemancer Floor 3 (Black) (Floors below).
- **Essence** is a permanent currency, kept apart from run saves (in `spill.meta.v1`). It is earned once, when a run is won or lost (abandoning or restarting a run pays nothing):
  - Remaining gold ÷ 5, rounded down.
  - +3 per fight won.
  - +30 for winning the run.
  - Example: a win with 60 gold left pays 12 + 45 + 30 = 87 Essence. A loss in fight 8 with 20 gold left pays 4 + 21 = 25 Essence.
- **Seeded runs** (started from a seed typed in Settings) pay no Essence, so a shared seed can't be farmed for it. Replaying or restarting a random run's own seed still pays.
- The run saves its character, so a saved run replays with the same starting dice and HP. A run saved before this milestone is treated as the Apprentice.

### Floors (Milestone 10.7)
- The tower has **5 Floors** (difficulty tiers). Every Floor is a full 15-fight run (3 acts of 5); the player picks an unlocked Floor before a new run. Only Floor 1 is open at first; **winning a run on Floor N opens Floor N+1** for good.
- Higher Floors scale every enemy (on top of Act 3's own toughening, using the same rule: Block and Poison scale like damage, Burn doesn't), and multiply the run's Essence (rounded down). Each Floor also sets how many faces one Stain turns Dirty (its **Stain count**, §3). Values in `src/data/floors.ts`:

| Floor | New enemies (elite) | Final boss | Enemy HP | Enemy attack/Block/Poison/Heal | Stain count | Essence | First clear unlocks |
|---|---|---|---|---|---|---|---|
| 1 | the original 11 | The Blot (all-rounder) | ×1.00 | ×1.00 | 1 | ×1.00 | Floor 2 |
| 2 | Turp Bat, Lacquer Beetle (Glaze Golem) | Varnish Colossus (tanky: huge HP and Block) | ×1.05 | ×1.05 | 1 | ×1.25 | Floor 3 and **White** paint |
| 3 | Spore Moth, Ember Newt (Mildew Knight) | Mildew Queen (heavy Poison) | ×1.12 | ×1.10 | 2 | ×1.50 | Floor 4 and **Black** paint |
| 4 | Leech Drip, Thinner Slug (Solvent Wraith, Stains) | Solvent Leech (heals its weakest, Stains) | ×1.16 | ×1.14 | 2 | ×1.75 | Floor 5 and **Gold** paint |
| 5 | Shard Golem, Crackle Hound (Void Painter, Stains) | The Erasure (heavy hits, Burn, Poison, Stain, heals its weakest) | ×1.18 | ×1.15 | 3 | ×2.00 | — |

- Each Floor's fights mix its new enemies with earlier Floors' ones (never later ones). Its final boss appears only on that Floor, at fight 15. Fights 1–5 keep to lighter enemies; a Floor's new elite shows up from fight 8. Most of a higher Floor's difficulty comes from its enemies; the scaling adds a little on top.

- **Paint unlocks** are permanent and apply on every Floor. Until a paint is unlocked it never appears in Repaint (Reward or Shop), in shop dice (a die is sold only if every paint it needs is unlocked: Cleric needs White, Occult Black, Monochrome both, and a vault die's mixed faces need their recipe's paints), or in the run's spells and mixes (a spell is in the run only if every color it costs can be rolled, or mixed from colors that can). So spell upgrades never offer a spell the run can't cast.
- A character's own starting dice count as unlocked for its spells and mixes (not for Repaint or the shop).
- **Characters:** the Healer (2,000 Essence) and Support (2,500) can be bought only once White is unlocked (Floor 2 cleared); the Demon (2,000) and Plaguemancer (2,500) only once Black is (Floor 3 cleared); Pyro (1,000) once Floor 1 is cleared.
- A run keeps the Floor and the unlocked paints it started with, even if another run unlocks more meanwhile.
- **Seeded runs** (typed in Settings) open no Floors, as they pay no Essence. A typed seed is always played on **Floor 1 with Red, Blue, and Green** (as the selected character), whatever is unlocked, so the same seed gives everyone the same run. Replay seed and Restart keep the run's own Floor and paints.
- **Picking a Floor:** New run opens one screen with the Floor picker above the characters. A Floor is open once the one below it is cleared. After a first clear, the newly opened Floor is selected for the next run. A run that ends in the won final fight counts even if it's left before Finish run is pressed (like its Essence).
- **Players from before Floors** keep their Essence. Anyone who had already bought the Healer counts as having cleared Floor 2 (White unlocked), and the Demon as Floor 3 (White and Black unlocked).
- Example: a Floor 3 win with 60 gold left pays (12 + 45 + 30) × 1.5 = 130 Essence.

### Vault (Issue #15)
- The **Vault** (main menu) holds every Essence unlock: the characters (above) and the **vault dice**. It only unlocks; the character for a run is picked on the New run screen.
- Vault dice have pre-mixed secondary colors on their faces (the Golden Die is all Gold). Each is unlocked once, for good, with Essence. Values in `src/data/vault.ts`:

| Die | Faces | Essence | Shop price | Can be unlocked after |
|---|---|---|---|---|
| Alchemist | Purple, Cyan, Orange, Red, Blue, Green | 300 | 60g | Floor 1 cleared |
| Storm | Cyan ×2, Purple, Blue ×2, Green | 300 | 60g | Floor 1 cleared |
| Magma | Orange ×2, Purple, Red ×2, Green | 300 | 60g | Floor 1 cleared |
| Rose | Pink ×2, Frost, White, Red, Blue | 750 | 70g | Floor 2 cleared (White) |
| Void | Crimson, Blight, Grey, Black, Red, Green | 750 | 70g | Floor 3 cleared (Black) |
| Golden | Gold ×6 | 1,000 | 70g | Floor 4 cleared (Gold) |

- Every vault die needs **Floor 1 cleared**. A die whose faces need a locked paint (its own base faces, or the paints its mixed faces are made from: Pink needs White) also needs the Floor that unlocks that paint.
- Unlocking a vault die never gives it for free: it joins the shop's **Dice for sale** pool in every later run (bought, or swapped in for one of your dice, like any shop die), as long as every paint it needs is unlocked for that run. The only vault dice a run starts with are a character's own (Pyro: Magma, Support: Rose, Plaguemancer: Void); owning that character doesn't unlock its die for the shop.
- A run keeps the vault dice that were unlocked when it started (like its paints), so its save replays the same. Runs from a typed seed have none.

### Pets (Milestone 17)
- A **pet** is a small paint creature that fights beside you. A run has **one pet or none**, picked on the New run screen with the Floor and character, and keeps it all run (the run saves it, so a saved run replays with the same pet). Seeded runs use the pet selected, like the character: the seed, character, and pet together reproduce a run.
- Pets **can't be hurt:** they have no HP, and enemies never target them.
- Pets **don't grow** in a run: no levels, no `+` form.
- Every pet has an **effect** and a **cost** (its drawback), so playing without a pet stays a real choice.
- **Unlocking:** a pet's **achievement** (Milestone 16) makes it available in the **Vault**, where it's bought with Essence, like a character. A pet whose effect needs a paint also needs that paint unlocked (Cinder: Gold). Unlocks are permanent. The New run screen offers **No pet** and every unlocked pet, and remembers the last pick (`selectedPet` in `spill.meta.v1`; saves from before pets have none picked).
- Every pet works in one of four ways: **Passive** (an always-on rule change), **Every turn** (acts by itself at a set moment), **Fed** (spending its favorite color fills a meter; it acts when full), or **Tap** (you use it, a limited number of times).
- Pet effects count toward achievements like your own spells do (e.g. Smear's Poison toward Toxic Overload, Cinder's Bounty toward Wanted Dead).
- Values live in `src/data/pets.ts`; the numbers below are the ones tuned in Milestone 17's balance stage.

| Pet | Works | Effect | Cost | Unlocked by | Essence |
|---|---|---|---|---|---|
| Scrape | Tap, twice per fight | Guards you from one enemy action (below) | Arming it eats 1 random drop | Untouchable | 750 |
| Quill | Passive | A free spell upgrade after each elite win | Rewards never offer a Free Spell Upgrade | Tower Climber | 500 |
| Hum | Fed | Charged, it doubles your next spell | Stings you for 1 HP when it fires | Palette Overflow | 750 |
| Smear | Every turn | 1 Poison on a random enemy each turn | You start each fight with 1 Poison | Toxic Overload | 750 |
| Cinder | Passive | Burn that ignites an enemy (one not Burning) also puts 1 Bounty on it | Burn ticks deal 2 less per stack | Trial by Fire (and Gold unlocked) | 1,000 |
| Gilt | Passive | +1 gold for each enemy defeated; Bounty pays +1 gold per stack | No leftover paint bonus | Penny Pincher | 750 |
| Prism Beetle | Passive | Your first mix each fight makes 2 drops | Max pool size −4 | Double Trouble | 1,000 |

- **Scrape:** twice per fight (one guard at a time), during your turn, you arm Scrape on one living enemy whose shown intent is an **Attack, Poison, Burn, or Stain** (not its own Block or Heal). Arming eats **1 random drop** from the pool (never a Dirty one); it can't be armed without one. When that enemy acts, Scrape absorbs the action: for an Attack, **one hit only** (the first, before Block; a multi-hit's other hits still land); a Poison, Burn, or Stain does nothing. If that enemy doesn't act (it was Silenced or defeated first, by a spell or a tick), the guard **comes back** when its turn to act comes (`petGuardBack`), for a later turn of this fight, but the eaten drops stay spent. The guard can't be moved once armed. Scrape is ready again (two uses) at the start of each fight. The drops it eats aren't paint spent on a spell or a mix (they don't break an Abstinence).
- **Quill:** after winning an elite fight (fights 3, 8, 13), before the Reward, one random upgradable spell is upgraded for free (drawn from the run RNG), like a Free Spell Upgrade; nothing happens if none is left. Its cost: the Reward's third offer is always a Free paint tube.
- **Hum:** at the start of a run, Hum's favorite color is drawn from the run RNG among the **secondary colors** the run can make (both recipe colors among the run's paints or the character's dice); it is never a base color, and it's shown with Hum all run. Each drop of that color spent on a spell fills Hum's meter by 1; at **1** Hum is charged and stops filling. The **next spell** you cast while charged has every number doubled: damage, Block, Heal, Cleanse amounts, Poison/Burn/Bounty stacks, and gold, area spells included (Silence, Chill, Curse, and a Cleanse of everything have no number and don't change; a Poison multiplier adds twice the stacks it would, so ×2 becomes ×3). Right after that spell, Hum stings you for **1 HP** (it ignores Block and can't take you below 1 HP; it counts as HP lost, so it costs Untouchable), and the meter starts again from 0 (the firing spell's own drops don't fill it). The meter and charge reset at the start of each fight.
- **Smear:** at the start of each of your turns, right after the roll, it puts **1 Poison** on a random living enemy (drawn from the fight's RNG). You start each fight with **1 Poison** on you (it ticks in the status step and can be Cleansed).
- **Cinder:** Burn you put on an enemy that isn't Burning yet (it ignites it) also puts **1 Bounty** stack on it; more Burn on an already Burning enemy adds none (an area Burn checks each enemy, and a doubled Burn from Hum ignites once). Burn ticks on enemies deal **2 less per stack** (Burn on you is unchanged).
- **Gilt:** each enemy you defeat pays **+1 gold** right then (like a Bounty, whatever the killing blow), and each Bounty stack pays **+1 gold**. Won fights pay **no leftover paint bonus**.
- **Prism Beetle:** the first mix of each fight adds **two** drops of the result to the pool (the second is lost if the pool is full). The pool holds **four fewer** drops (`MAX_POOL_SIZE` − 4).

### Progression (Issue #26)
- **Completion** (main menu) counts every item there is to finish, all weighted the same: each **Floor cleared** (out of 5), each **character unlocked** with Essence (out of every character except the free starter, 8 today), each **vault die unlocked** (out of 6 today), each **Floor medal earned** (5 per character, the starter included: 9 × 5 = 45 today), each **achievement earned** (every one but Workshop Completionist, which is earned by reaching 100% and so can't count toward it: 28 today; Milestone 16), and each **pet unlocked** (7 today; Milestone 17). That's 99 items today, and the total grows on its own when characters, dice, pets, or Floors are added.
  - Completion % = items done ÷ items total × 100, **rounded down**, so it reads 100% only once everything is done, every character's five medals, every achievement, and every pet included. Example: 3 Floors, 2 characters, 1 die, 8 medals, 4 achievements, and 1 pet = 19/99 = **19%**.
  - Its tooltip breaks it down, one line each: Floors cleared X/5, Characters unlocked Y/8, Dice unlocked Z/6, Medals earned W/45, Achievements earned V/28, Pets unlocked U/7.
- **Floor medals:** every character has five medals, one per Floor (I Bronze, II Silver, III Gold, IV Cosmic Emerald, V Prismatic). Winning a run on Floor N as a character earns that character's Floor N medal for good; winning there again changes nothing. Like Floor clears, only random (not seeded) runs count, and a run whose final fight is won counts even if it's left before Finish run is pressed. Medals show on the New run carousel and the Vault's character cards; Floors not yet won with that character are empty rings. The final fight's Victory popup shows the medal the win earns (marked **New** the first time, "already earned" after that); seeded runs show none.
- Medals are kept in `spill.meta.v1` (`characterFloorClears`). Saves from before medals keep everything else and start with **no medals**: the game can't tell which character cleared those Floors.

### Achievements (Milestone 16)
- **29 achievements in 7 categories** (`src/data/achievements.ts`), all shown from the start, name and goal included: none are hidden. Each one, once earned, is kept for good in `spill.meta.v1` (`achievements`: id → when it was earned), and an unlock shows a short toast. The main menu's **Achievements** button opens the Trophy Room (earned X / 29, a filter per category, the date each was earned).
- **Seeded runs unlock nothing,** like Essence, Floor clears, and medals. A random run's replayed or restarted seed still counts. The tutorial counts for nothing either.
- The goals (the numbers below) live in `ACHIEVEMENT_GOALS`. The ids are also the Steam API names, so they never change. In the Steam version each unlock is mirrored to Steam (`docs/steam/achievements.md`).
- **Progress** (checked after every change to the meta save, and once on launch, so progress from before achievements counts):
  - **Tower Climber:** clear Floor 1. **Pure Light / Dark Abyss / Golden Touch:** unlock White / Black / Gold paint (clearing Floors 2 / 3 / 4). **Master of the Spectrum:** clear Floor 5.
  - **Full Roster:** every character unlocked (all 9). **Workshop Completionist:** Completion at 100%, which takes every other achievement too (they count toward Completion); it comes in the same change as the last of them. **Chroma Champion:** all five Floor medals on one character.
  - **Essence Millionaire** (Extreme): 25,000 **lifetime Essence**, every Essence a run has paid, before any is spent. Saves from before achievements start it at their Essence plus the cost of the characters and vault dice they've bought.
- **In a fight** (checked after every action of a random run):
  - **Palette Overflow:** a turn starts (the roll) with the Color Pool at its maximum size, Dirty drops not counted (they fill slots by themselves).
  - **Trial by Fire:** 5 or more Burn stacks put on one enemy in one turn (counted from your casts since the last roll).
  - **Toxic Overload:** an enemy dies to a Poison tick while it had 40 or more Poison. A Burn tick that finishes it doesn't count.
  - **Double Trouble:** one cast of an area spell defeats 3 or more enemies.
  - **Clean Slate:** one spell removes 5 or more Poison and Burn, combined, from you.
  - **Fortress:** 50 or more Block at once.
  - **Wanted Dead:** an enemy is defeated with 4 or more Bounty on it.
  - **By a Thread:** a fight is won with exactly 1 HP.
  - On a **Boss** win: **Untouchable** (no HP lost in that fight, from hits, Poison, Burn, or Hum's sting; Block soaking a hit, or Scrape absorbing it, is fine), **One-Color Wonder** (every face of every die is one and the same color, Dirty excepted), **The Hard Way** (Extreme; no `+` spell cast and no mix in that fight).
  - **Monochrome Obsession:** a repaint (a reward, Spotlight, or Draft repaint) finishes a die whose faces are now all one color. A die bought or unlocked that way (the Golden die) doesn't count, and neither does cleaning a Dirty face off a die that was one color besides it.
- **On winning a run** (the final fight won), from the run's own stats:
  - **Minimalist:** no die and no dice slot bought. **Penny Pincher:** holding 200 gold or more.
  - **Crimson / Sapphire / Emerald Abstinence:** not one Red / Blue / Green paint spent on a spell or put into a mix all run. **Primary Purist:** no mix all run.
  - Extreme: **Glass Cannon** (no Block gained all run, from any source) and **Broke Champion** (no gold spent in shops; free rewards are fine).
- **Run stats** (`src/engine/stats.ts`) are kept in the run state and built from each action, so a reloaded run rebuilds them exactly from its seed and actions (the run save format is unchanged). Per run: paint spent by color (spells and mix inputs), mixes, Block gained, shop gold spent, dice and dice slots bought. Per fight (reset when a fight starts): HP lost, mixes, `+` casts, and Burn put on each enemy this turn.
- Earning an achievement again changes nothing. An achievement can be earned in a fight that's later lost: it was still done.

### Tutorial (Issue #23)
- A new player is offered a short practice run (Play tutorial or Skip) the first time they start a new run, from wherever they start it: the main menu's **New run**, Run End's **New run**, or a typed seed in Settings. Afterwards they carry on to what they were starting. Play or Skip marks it done for good; Escape only closes the question (`tutorialCompleted` in `spill.meta.v1`; saves from players who already have Essence, a cleared Floor, a bought character, or a paid-out run count as done). **Settings → Replay tutorial** plays it again any time, even over a paused run.
- The practice fight (`src/data/tutorial.ts`) is scripted: four Standard dice that roll Red, Red, Blue, Green on turn 1 and Red, Blue, Red, Green on turn 2 (then repeat), Red/Blue/Green spells only, 40 HP, against an 18 HP **Practice Slime** (Attack 4, Poison 2, Attack 3) and a 3 HP **Practice Blob** beside it (Attack 1). It runs on the normal combat rules but **outside any run**: it pays no gold or Essence, clears no Floor, earns no medal, and never touches the run save.
- Turn 1 shows damage, **aiming**, **Block**, and **Poison** before any mixing: cast Ember on the slime (4 damage), read both enemies' intents, tap the Blob to aim at it and Ember it (one Ember finishes it), then Ripple (4 Block) and Thorn (2 Poison on the slime), then end the turn. The Poison ticks for 2 (1 stack left), the slime's 4 hit lands entirely on the Block, and the Block is gone when turn 2 starts; the guide then points at both cards to sum it up. Turn 2 teaches mixing: the ⚗ hint and the Spellbook (opening the Spellbook on that step gets it explained), Red + Blue → Purple, and Steam Burst (7 damage, 3 Block).
- Until then only the step's own action is accepted; after Steam Burst it's free play until the slime falls (Ember and ending the turn, so the last Poison stack finishes it, is one way).
- Tapping a spell's ⚗ tag during the hint step fills the bowl in one go. That's allowed: the tutorial moves straight to the mix step and says that dragging paint in (or tapping a drop, then a bowl slot) works too.
- After the win comes a short practice **reward and shop**: the tutorial is a two-fight practice run (`tutorialRunConfig`) that starts with a **20 gold loan**, so the Victory popup shows real winnings (10 for the fight, 1 per unused drop, and interest on the 20 held: +4). The guide explains them, then the player picks one **free reward** (Gold, Heal, or the third prize, which in a run is a Free Spell Upgrade or a Free paint tube; the guide mentions both, and here it's always the upgrade), then tours the **shop** (dice for sale, services, Spotlight and Draft repaints, spell upgrades) and may buy anything they can afford before **Leave shop** ends the tutorial (the second fight is never played). The reward and shop are drawn from a fixed seed, so they're the same every time (with the gold reward, 55 gold for: the Dusk and Ember dice, a Spotlight upgrade on Inferno, repaints). None of it touches the player's real run, gold, or Essence. Every number the guide quotes (spell values, enemy hits, Poison decay, win gold, leftover paint gold, interest, reward amounts, shop prices, Draft choices) comes from the game data (`TUTORIAL_NUMBERS`), so a balance change updates the tutorial too.
- Losing the practice fight is possible (ending turns without casting): the guide mocks the loss instead of congratulating it, and **Try again** restarts the fight from the first step. Either ending marks the tutorial done.

## 5. Balancing & Configuration Rule
- Numerical values (damage, block, heal, status values, pool limits, dice faces) live in `src/data/` configs rather than hardcoded inside `src/engine/`.
- When gameplay rules change, update `RULES.md` alongside `src/data/` and `src/engine/` unit tests.
