# RULES.md — Spill Core Combat & Turn Rules

## 1. Color Pool & Carry-Over
- Rolling dice at the start of a turn adds rolled colors to the active **Color Pool**.
- Unspent colors in the Color Pool **carry over** to subsequent turns (up to `MAX_POOL_SIZE` configured in `src/data/`).
- Whenever a color is consumed—either to **mix** a new color or to **trigger** an attack/ability—it is immediately **removed** from the Color Pool.
- If a roll would overflow the pool, colors are added in dice order until the pool is full; the rest are **discarded** (reported in the `rolled` event).
- A die can roll a **secondary color** (a vault die, §4 Vault): it goes into the pool as it is, exactly like a mixed color, and pays for spells that cost it with no mixing.
- **Dirty paint** (Issue #36): a face an enemy has **Stained** (§3) rolls a **Dirty** drop. It enters the pool like any rolled drop: it takes a slot toward `MAX_POOL_SIZE` and carries over between turns. But it **can't be mixed or spent** on any spell. Nothing removes it from the pool, so it clogs a slot until the fight ends (the pool resets each fight, §4).
- **Rainbow paint** (Milestone 30): a face painted **Rainbow** rolls a **Rainbow** drop, which stands in for any one base color when you mix or pay for a spell (§2). Otherwise it's a clean drop like any other: it takes a slot, carries over, pays 1 gold when left over (§4), and Scramble, Reroll, and Scrape can take it. Only a Stain can't touch it (§3). **It unlocks with the first clear of Floor 10** (§4, Floors); from then on it comes from a lucky repaint or the Spillmaster (§4, Repaint and Mystery Events): no starter, shop, or vault die has a Rainbow face.

## 2. Base Colors, Mixing & Triggering Attacks
- **Base Dice Colors:**
  - `Red` — Fire
  - `Blue` — Water
  - `Green` — Nature / Poison
  - `White` — Purity: cleansing, holy protection
  - `Black` — Shadow / Curse: silencing enemies, making them take more damage
  - `Gold` — Economy: gold for the run mid-fight, and Bounty on enemies
- Starter dice stay Red/Blue/Green. White and Black arrive through themed shop dice and Repaint (§4). **Gold comes from Repaint** (a Reward paint tube, or a Shop Spotlight or Draft repaint) **or the Golden Die** (all six faces Gold, a vault die, §4 Vault): no starter, character, or regular shop die has a Gold face.
- Secondary colors come from **mixing**, or rolled straight from a **vault die** (§4 Vault) or a repainted face. The only mixes a Secondary color goes into are the **Tertiary** recipes below (Milestone 18).
- **Mixing:** Consumes specified input colors from the Color Pool and adds one resulting color to the Color Pool:
  - `Red + Blue -> Purple`
  - `Blue + Green -> Cyan`
  - `Red + Green -> Orange`
  - `Red + White -> Pink` — Heal
  - `White + Black -> Grey` — Balance: heavy defense and neutralizing
  - `Red + Black -> Crimson` — Vampiric: damage plus heal
  - `Green + Black -> Blight` — Plague: amplifies Poison
  - `Blue + White -> Frost` — Chill: weakens enemy attacks
  - `Blue + Black -> Navy` — Control: silencing (Hush) and confusing enemies (Milestone 18). Like every Secondary color, it's open once both its paints are (Black: Floor 3).
  - `Green + White -> Jade` — Purity and nature: cleaning your dice (Milestone 23). Open with White (Floor 2).
- **Tertiary colors** (Milestone 18) are mixed in **two steps**: a Secondary color plus a base paint. Each one opens on the first clear of a Floor (§4 Floors), and a run can mix it only if it was open when the run started and both its inputs can be made in that run:
  - `Orange + White -> Yellow` — Time and nerve: Slow, Scare, Amp up (Floor 5)
  - `Blight + Blue -> Teal` — Contagion and recycling: Pandemic, Tidal Recycle (Floor 6)
  - `Crimson + Gold -> Amber` — Molten fire: Pyroclasm, Steam Forge (Floor 7)
  - `Purple + White -> Violet` — Chance and echoes: Reroll, Echo Cast (Floor 8)
  - `Grey + White -> Silver` — Armor and sanctuary: Spike Chestplate, Sanctuary, Scapegoat (Floor 9)
  - Tertiary colors are **mix only:** no die face, vault die, or Repaint ever has one, so a Tertiary drop exists only after you mix it in a fight. They can't be mixed again. The ⚗ hint and Auto-cast plan both steps (`⚗ 2 mixes`).
- **Rainbow** (Milestone 30) is neither a base nor a Secondary color. It stands in for **one base color** at a time (Red, Blue, Green, White, Black, or Gold):
  - **In a mix** it takes the place of a base paint, in a Tertiary mix too (`Blue + Rainbow -> Purple`, `Orange + Rainbow -> Yellow`). When several colors fit (Red + Rainbow can be Purple, Orange, Pink, or Crimson), you pick one; when only one fits, that's what you get. It makes only what the run's own mixes can make, so it opens nothing new.
  - **A mix takes exactly the drops you put in it.** Two Rainbows never mix, and neither do Rainbow + Gold (Gold has no mix with a base color), Rainbow and a Tertiary color, or Rainbow and Dirty.
  - **In a spell's cost** it pays for a base color, never a Secondary or Tertiary one. The exact colors are spent first, and Rainbow only for the base colors still missing, one drop each.
  - **It isn't the color it stands in for:** it doesn't feed Hum (§4 Pets) and doesn't break an Abstinence (§4 Achievements). A mix with it is still a mix, so it breaks Primary Purist.
  - **What it makes is ordinary paint:** a Purple mixed with Rainbow is a Purple like any other.
  - The ⚗ hint finds the fewest mixes, Rainbow included, and among equally short ways the one that uses the fewest Rainbows.
- Mixing order doesn't matter (`Blue + Red` = `Red + Blue`). Pairs with no recipe (e.g. `Red + Red`, `White + White`, anything with Gold, two Secondary colors, anything with a Tertiary color, or anything with Dirty) are invalid. Gold has no mixes of its own (it is spent as it is, or goes into Amber). Dirty is neither a base nor a secondary color: no recipe and no spell uses it.
- **Gold spells** (`src/data/attacks.ts`):
  - `Mint` (Gold): +2 gold (`GOLD_SPELL_PAYOUT`). Mint+: +3.
  - `Bounty` (Gold + Green): 1 Bounty stack on the target, then 3 damage. Bounty+: 2 stacks, then 4 damage. The Bounty lands first, so a killing hit pays it out too.
  - `Gilded Ward` (Gold + Blue): 5 Block and +1 gold. Gilded Ward+: 7 Block and +2 gold.
  - Gold from a spell (or a Bounty) goes **straight into the run's gold**, mid-fight. It stays even if the fight is lost, and it counts as gold held for that fight's interest (§4).
- **Cleanse Die** (Milestone 23) costs **Jade**: 4 Block, and clean 1 Dirty face of your dice, exactly as Sanctuary cleans (below). Cleanse Die+: 6 Block, clean 2 faces. With no Dirty face, it's Block only. Amped and a charged Hum double its Block, not the faces it cleans; an Echo Cast copy cleans again.
- **Hush** (Milestone 18) costs **Navy** (was Black + Blue), Hush+ too; its effects are unchanged.
- **Bleed and Ignite spells** (Milestone 27, `src/data/attacks.ts`): 3 new, 44 in all, each with a `+` form, and Pyroclasm (below) now Ignites too. The statuses are under "Bleed and Ignite" below. Each spell deals its damage **before** its Bleed lands, so a cast never boosts itself.

| Spell | Cost | Effect | `+` form |
|---|---|---|---|
| Rend | Purple ×2 | 8 damage, then Bleed 1 | 11 damage, Bleed 2 |
| Bloodletting | Crimson + Red | 8 damage, heal 4, then Bleed 1 | 11 damage, heal 6, Bleed 2 |
| Stoke | Orange ×2 | 1 Burn stack, Ignite 1 | 2 Burn stacks, Ignite 1 |

- **Milestone 18 spells** (`src/data/attacks.ts`), 13 new, each with a `+` form. Starting numbers, tuned in the balance stages. The new statuses they use are under "Enemy statuses" and "Your statuses" below.

| Spell | Cost | Effect | `+` form |
|---|---|---|---|
| Slow | Yellow | **Slows** the target: it skips its next action, and its intent stays (it does it next turn instead) | also 4 damage |
| Scare | Yellow + Black | **Scared 1**: the target skips its next action and can't be hit or given statuses until then | Scared 2 |
| Confuse | Navy + Pink | **Confuses** the target: its next action is turned against someone else | also 5 damage |
| Amp up | Yellow + Blue | You're **Amped**: your next spell's numbers are ×2 | also 4 Block |
| Pandemic | Teal | Every other living enemy gains as much Poison as the target has | first 2 Poison on the target |
| Tidal Recycle | Teal + Blue | 8 damage, then 2 drops back in the pool, each a random Green, Black, or Blue | 11 damage, 3 drops |
| Pyroclasm | Amber | 2 Burn stacks and 1 Ignite on every enemy (area; Ignite since Milestone 27) | 3 Burn stacks, 1 Ignite |
| Steam Forge | Amber + Blue | 6 damage, then the target's Burn becomes your Block: 3 Block per stack, and its Burn is removed | 9 damage, 4 Block per stack |
| Reroll | Violet | Throws away every clean drop in the pool, then rolls all your dice again | also 4 Block |
| Echo Cast | Violet + White | Casts the last spell you cast this turn again, free | the copy is cast in its `+` form |
| Spike Chestplate | Silver | You have **Spikes** until your next turn | also 5 Block |
| Sanctuary | Silver + Pink | Cleanse all, heal 6, and clean 1 Dirty face of your dice | heal 9, clean 2 faces |
| Scapegoat | Silver + Red | Marks the target as **Scapegoat** for this enemy phase | also Curses it |

  - **Slow:** unlike Silence (whose skipped intent counts as used), a Slowed enemy's intent cycle **doesn't move on**: next turn it shows the same intent again. It then has **Slow Immunity** until the end of its next real action, like Silence Immunity. Like Hush and Eclipse, Slow can't be cast on an immune enemy or one about to Stain, but Slow+ can (its damage lands; only its Slow is resisted).
  - **Scare:** while Scared the enemy skips its actions (each skipped intent counts as used, like Silence), and it is **untouchable**: single-target spells can't be aimed at it, area spells pass it by, and nothing new lands on it (damage, statuses, Bounty). Its Poison and Burn still tick, Curse already on it still adds, and a tick that defeats it still pays its Bounty. Scared N lasts N of its actions (Scare doesn't stack: a longer one replaces a shorter one). Then it has **Scare Immunity** until the end of its next real action. Spells with only effects on you (Block, Heal), or only area effects, can still be cast while every enemy is Scared, and the default target is the first enemy that isn't. Smear's Poison never picks a Scared enemy.
  - **Skips together:** an enemy with more than one of Scare, Silence, and Slow skips one action for the first of them in that order; the rest wait for its next action. A Stain goes through all three (each is used up, and it counts as one of a Scare's actions).
  - **Confuse:** the target's next action goes elsewhere. An Attack, Poison, or Burn hits a **random other living enemy** (fight RNG), or itself if it's alone. A Block or Heal goes to **you** (you gain that Block, or heal that amount). A Stain **fizzles**, and the enemy takes 1 damage. A Drag or Scramble fizzles. Hide and Thorns happen as normal (they're about itself). Confuse clears after that action; a Silenced, Slowed, or Scared enemy keeps it until the action it really takes. The random enemy is drawn only among those spells can touch (not Scared), with no draw when there's one choice. A Confused action never reaches you as itself, so Scrape doesn't absorb it (its guard comes back).
  - **Amped:** your next spell has its numbers doubled (`ampMultiplier` in `STATUS_CONFIG`), the same way a charged Hum doubles one (§4 Pets). If Hum is charged too, both are used on that spell (×4). Amp up doesn't double itself, and Amped lasts until you cast (across turns), or the fight ends. Amp up cast while already Amped uses that Amped up (doubling Amp up+'s Block), then Amps you again.
  - **Pandemic** copies the Poison the target has at that moment (after Pandemic+'s 2 stacks), adding it to each other enemy's own Poison (not a Scared one).
  - **Amped and a charged Hum** double Steam Forge's Block per Burn stack, but not Scare's length, Tidal Recycle's drops, or Sanctuary's faces (counts of things, not amounts), and Slow, Confuse, Pandemic, Scapegoat, Reroll, and Spikes have no number to double.
  - **Tidal Recycle** draws its drops from the fight RNG among Teal's base paints (Green, Black, Blue), up to the max pool size. They're new paint, not a refund of the paint spent.
  - **Steam Forge:** the damage lands first, then the Burn left on the target (if it lived) becomes Block. A Cursed target's Burn counts the same. It uses up the Burn, never the target's Ignite.
  - **Reroll** keeps Dirty drops (nothing removes them, §1), throws away every other drop, then rolls every die as at the start of a turn (drops that don't fit are lost, §1). A Drag on you doesn't apply to it. It's not a new turn: no Block resets, no pet acts, and Palette Overflow isn't checked.
  - **Paint spent:** only a spell's cost counts as paint spent (the Abstinence achievements, §4): the drops Reroll throws away and the drops Tidal Recycle adds don't.
  - **Echo Cast** copies the last spell *you* cast earlier this turn, upgraded or not as you cast it (Echo Cast+ always casts the copy's `+` form), at the target you pick for Echo Cast. It can't be cast before any other spell this turn, and it never copies Echo Cast (a second Echo Cast copies the same spell again). The copy's own rules decide where Echo Cast can be aimed (not at a Scared enemy for a single-target spell, not Hush at an immune one, and so on). The copy spends no drops, so it feeds no pet meter (Echo Cast's own cost is what's spent); it counts as a cast (it uses up Amped, a charged Hum fires on it, and it's a `+` cast if it's in its `+` form, which costs The Hard Way).
  - **Spikes:** until the start of your next turn, each enemy Attack hit on you is **dealt back** to that enemy: the hit's damage after Chill and before your Block, reduced by the enemy's own Block like any hit. A hit Scrape absorbs is not dealt back. A hit that defeats you isn't dealt back (the fight is lost). A kill by Spikes pays the enemy's Bounty, and its other hits stop there. A Confused or redirected Attack never reaches you, so it isn't dealt back. Spikes don't stack.
  - **Sanctuary** cleans Dirty faces of your **run's dice** (so it lasts after the fight, like a repaint): each face is drawn from the run RNG among your Dirty faces, and goes back to the color it had before it was Stained (the run remembers each Dirty face's earlier color; a face repainted or replaced before then isn't Dirty anymore, so there's nothing to restore). With no Dirty face, that part does nothing.
  - **Scapegoat** can be cast only with 2 or more living enemies. During that turn's enemy phase, every **other** enemy's Attack, Poison, or Burn hits the marked enemy instead of you (an Attack goes through its Block; a kill pays its Bounty). Its own action, and other enemies' Stain, Drag, and Scramble, still reach you. If the marked enemy dies (or is Scared), the rest come back to you. The mark clears at the end of the enemy phase. Only one enemy is marked at a time: casting Scapegoat on another moves the mark. A redirected action isn't absorbed by Scrape (its guard comes back). A Confused enemy's action goes where Confuse sends it, not to the Scapegoat.
- **Triggering Attacks / Abilities:** Consumes required colors or combinations from the Color Pool to apply effects such as direct damage, block/shield, status effects, or multi-color/stack combos.
  - Damage, Poison, Burn, Curse, Silence, Chill, Bounty, Bleed, and Ignite hit the **target** enemy. Block, Heal, Cleanse, and Gold go to the player.
  - **Targeting:** the player picks which living enemy a spell is aimed at (by default, the first living one). Aiming at a defeated or missing enemy is invalid.
  - **Area spells** (e.g. Splash, Miasma, Spore Cloud, Radiant Burst) apply their enemy effects to **every living enemy** instead.
  - A spell's effects resolve in their listed order (so a Block that depends on the player's statuses sees any Cleanse listed before it).
  - Attacks can be triggered any number of times per turn while colors remain.
  - Poison stacks add up. **Burn stacks add up too:** each Burn effect adds 1 Burn stack. A spell's Burns on one enemy land **together**, as one application of that many stacks (Pyroclasm's 2, Inferno+'s 2, a doubled Burn): so an enemy with no Burn is ignited once (Cinder's Bounty, §4 Pets), and it's one log line.
  - Enemies are checked for defeat right after each attack. A defeated enemy stays in its place at 0 HP and does nothing more.
- **Heal:** restores player HP, capped at max HP. Healing at full HP does nothing (the spell still resolves its other effects).
- **Cleanse:** removes Poison and Burn stacks from the player — all of them, or up to a set number of each (e.g. Radiant Burst removes 1 Poison and 1 Burn stack).
- Invalid actions (unknown attack, missing colors, no recipe, invalid target, battle already over) change nothing.

### Enemy statuses (from White/Black spells)
Enemies can carry Poison and Burn (above) plus these. All values (`curseBonus`, `chillMultiplier`, durations) live in `STATUS_CONFIG` in `src/data/`. None of them stack; applying one again just keeps it on.
- **Curse:** every instance of damage the enemy takes gets `+curseBonus` (default `3`): each spell damage effect (area included) and each Poison or Burn tick. The bonus is added before Block absorbs damage. Curse **clears at the end of the status step** of the turn it was applied (§3, step 3), so it lasts the rest of the player's turn plus that turn's status ticks.
- **Silence:** the enemy **skips its next action** (no attack, block, or status on the player). The skipped intent counts as used, so its intent cycle moves on. Silence then clears and the enemy gains **Silence Immunity**, which lasts until the end of its next action, so it always acts on the turn after a silence. Hush+ (Milestone 9) silences without granting this immunity. Silence aimed at an immune enemy does nothing: a spell whose only effect is Silence (Hush, Hush+) **can't be cast** on an immune target (its card says "Target is immune to Silence"), while a spell with other effects (Eclipse) can, and only its Silence is resisted. An enemy can therefore be silenced at most every other turn. **Stain can't be Silenced** (Issue #47): an enemy whose next action is a Stain resists Silence the same way, so Hush can't be cast on it (its card says "Stain can't be Silenced") and an area Silence skips it. The same holds for **Slow and Scare** (Milestone 18): neither can be cast on an enemy about to Stain. Only **Confuse** stops a Stain (it fizzles, §2).
- **Hidden** (Milestone 18, the enemy's **Hide** intent): until its next action the enemy is untouchable, exactly like a Scared one (no hits, no new statuses; its ticks still run), but it doesn't skip anything: its next action happens as normal. Like a Scared enemy, it can't be marked as Scapegoat, a Confused action never picks it, Smear's Poison never picks it, and a Scapegoat that Hides stops taking the others' actions (they come back to you).
- **Thorns** (Milestone 18, the enemy's **Thorns** intent): until its next action, each damage effect of your spells that hits this enemy deals **a share of that damage back to you** (`thornsShare` in `STATUS_CONFIG`, starting at 50%, rounded down), through your Block, then your Armor. An area spell is dealt back by each Thorned enemy it hits. Poison and Burn ticks, and Spikes, aren't dealt back.
  - The share is of the damage effect's amount after Curse and Bleed (and Amped or a charged Hum), before the enemy's Block, so a hit its Block soaks up is still dealt back. Echo Cast's copy is a spell like any other. Each damage effect counts on its own (one per effect, not per spell).
  - A hit that **defeats** the Thorned enemy isn't dealt back (its Thorns go with it).
  - If Thorns take you to 0 HP, the spell stops there: its other effects (and an area spell's hits on the enemies after that one) don't happen, and the fight is lost.
  - Only your spells are dealt back: a Confused or redirected enemy Attack on a Thorned enemy isn't.
- **Slowed, Scared, Confused, and Scapegoat** come from the Milestone 18 spells (§2 table). Like the others, none of them stack.
- **Chill:** the enemy's next action, if it is an Attack, deals `chillMultiplier` (default `0.5`) damage per hit, rounded down. Chill clears after the enemy's next action, whatever that action is. A silenced enemy keeps its Chill until the action it actually takes.

### Your statuses (Milestone 18)
Besides Poison and Burn, you can carry two statuses from your own spells (§2 table). Neither stacks, and both end with the fight.
- **Amped:** your next spell's numbers are ×2 (Amp up).
- **Spikes:** enemy Attack hits on you are dealt back to the attacker until the start of your next turn (Spike Chestplate).
- **Dragged** (an enemy's **Drag**, §3): your next roll has one die fewer per Drag. It's shown on you from the Drag until that roll, which uses it all up.
- **Armor** (Milestone 27, from Blue's Paint Mastery, §4): a second layer under your Block. A hit takes **Block first, then Armor, then HP**. Unlike Block, Armor doesn't reset at the start of your turn: what's left lasts until the fight ends. Poison, Burn, and Hum's sting ignore it, as they ignore Block. Armor isn't Block: it doesn't count toward Fortress or cost Glass Cannon (§4 Achievements).

### Bounty (from Gold spells)
- **Bounty** is a stacking enemy status: each application adds its stacks (two Bounty casts = 2 stacks). It **never decays**; it lasts until the enemy is defeated or the fight ends.
- When an enemy with Bounty is **defeated** (drops to 0 HP), the player immediately gains `stacks × bountyGold` gold (`BOUNTY_GOLD_PER_STACK`, default `3`, in `src/data/balance.ts`): 2 stacks pay 6 gold. It pays once, whatever the killing blow: spell damage, area damage, a Poison tick, or a Burn tick. An enemy with no Bounty pays nothing.

### Bleed and Ignite (Milestone 27)
Two stacking enemy statuses that, like Bounty, have **no cap** and **never decay**: they last until the enemy is defeated or the fight ends.
- **Bleed:** each stack adds `bleedBonus` (`1`, in `STATUS_CONFIG`) to **every damage effect of your spells** the enemy takes, area hits and Echo Cast's copy included. Like Curse (both add up), the bonus comes before the enemy's Block and isn't doubled by Amped or a charged Hum, and Thorns deal back a share of it too. Bleed adds nothing to Poison and Burn ticks, Spikes, Snare, or another enemy's hits.
- **Ignite:** in the status step, the enemy's Burn ticks **1 + Ignite** times instead of once. Each is a whole tick at the full stack count, with everything that changes a Burn tick (Curse's bonus, Charcoal Brush, Cinder) applied to each. The Burn clears after the last tick; the Ignite stays for the next Burn. An Ignited enemy with no Burn takes nothing.
  - Example: 2 Burn stacks and Ignite 1 deal 8, then 8 again. If the enemy is Cursed, 11 and 11.
  - The ticks stop as soon as the enemy is defeated, and its Bounty pays once.
- Amped and a charged Hum multiply the stacks a spell puts on, as they do Bounty's (an Amped Stoke: 2 Burn and Ignite 2).
- Neither lands on an untouchable enemy (Scared or Hidden), but what an enemy already has keeps working: its Burn still ticks 1 + Ignite times.
- Enemies never put Bleed or Ignite on you.

### Spell upgrades (`+`) (Milestone 9)
- A spell with an `upgrade` config in `src/data/attacks.ts` can be upgraded once per run to its `+` form (e.g. Inferno -> Inferno+). Spells without an `upgrade` config can never be upgraded (every one of the 44 spells has one).
- An upgrade changes the spell's numbers or effects, never its color cost, so a dice setup that already cast the spell still works.
- Upgraded stats are roughly +30% to +50% on the numeric value. Area spells are the exception: they cost two colors and hit every enemy, so their upgrades roughly double (up to +100%). Where it fits, an upgrade adds a stack instead (e.g. a second Burn effect: Burn 1 -> 2 stacks).
- Upgrades last for the rest of the run: `upgradedSpells` in `RunState` lists them, and every later fight resolves them with the `+` effects.
- The upgraded spell is shown as `Name+` everywhere the spell appears (workbench, Spellbook, previews, tooltips, the battle log).
- Upgrades are offered at Reward stops and Shop stops (§4). Every choice drawn from the run RNG is part of the action log, so saves replay exactly.
- The `+` forms (`upgrade` in `src/data/attacks.ts`) add a second Burn to Inferno+ and Wildfire+, Chill to Prism+, make Hex+ curse every enemy, and make Hush+ silence without granting Silence Immunity (so the enemy can be silenced again right after its skipped action).

## 3. Turn Structure & Resolution Order
1. **Start of Player Turn:** The player's Block from the previous turn expires (resets to `0`), and so do Spikes; Armor stays (§2). Roll dice (one die fewer for each Drag on you, at least 1 die: Milestone 18, below) and add resulting colors to the Color Pool (respecting `MAX_POOL_SIZE`). Then an **Every turn** pet acts (Smear's Poison, Tock's Slow, §4 Pets).
2. **Player Action Phase:** The player may perform any valid sequence of mixes and attack triggers using available colors in the Color Pool, then end the turn. Heal, Cleanse, Curse, Silence, and Chill take effect immediately when their spell is cast. A **Tap** pet is used here too (arming Scrape), and a charged **Fed** pet fires with the spell it doubles (Hum, §4 Pets).
3. **End of Turn / Status & Enemy Phase:**
   - Resolve status effects (each living enemy in order, then the player; Poison before Burn):
     - **Poison:** Deals damage equal to current stack count, then decreases stacks by `1` (removed when reaching `0`).
     - **Burn:** Deals the configured burn damage **per stack** (e.g. 2 stacks × 4 = 8), then every stack is **removed** (cleared). On an enemy with **Ignite** (§2) this tick happens 1 + Ignite times, and the stacks clear after the last.
     - A **Cursed** enemy takes `+curseBonus` on each of these ticks (once for its Poison tick, once for each Burn tick).
     - An enemy a tick defeats pays its **Bounty** right then, before the victory check.
     - Status damage **ignores Block** (and your Armor) and goes straight to HP.
   - **Curse clears** from every enemy once the status step is done.
   - Each living enemy acts in order, left to right, on its own intent:
     - An enemy's own Block resets right before it acts (Silenced or not), so Block it gains lasts through the player's next turn.
     - **Silenced:** the enemy skips this action; Silence clears and Silence Immunity starts.
     - **Scared** (Milestone 18): the enemy skips this action (its intent counts as used) and its Scare goes down by 1; at 0 it clears and Scare Immunity starts.
     - **Slowed** (Milestone 18): the enemy skips this action, but its intent **doesn't** count as used, so it shows the same one next turn; Slow clears and Slow Immunity starts.
     - With **Snare** (§4 Pets), an enemy that skips its action (Silenced, Scared, or Slowed) then takes Snare's damage.
     - **Confused** (Milestone 18): the action happens, turned against someone else (§2, Confuse).
     - **Scapegoat** (Milestone 18): while an enemy is marked, every other enemy's Attack, Poison, or Burn hits it instead of you (§2, Scapegoat).
     - Otherwise it acts:
     - **Attack:** deals damage `hits` times (default once), each hit reduced by **Chill** if the enemy is chilled. Each hit reduces **Block** first, then **Armor** (§2), then **HP**; hits stop once the player is down. If **Scrape** guards against this enemy (§4 Pets), its first hit (or its Poison, Burn, or Stain) is absorbed instead.
     - **Block:** the enemy gains Block.
     - **Poison:** adds Poison stacks to the player.
     - **Burn:** adds 1 Burn stack to the player.
     - **Stain** (Issue #36, buffed in Issue #47): turns **N random faces** of the player's dice **Dirty** (§1), for the **rest of the run**. N is the Floor's **Stain count** (Floors below: 1 on Floors 1–2, 2 on Floors 3–4, 3 on Floors 5–9, 4 on Floor 10). Each face is drawn from the run RNG (one draw per face), evenly among every face of every die that isn't Dirty yet, so the N faces are all different. **Rainbow faces can't be Stained** (Milestone 30): they're never drawn. It changes the run's own dice, so the very next roll (this fight's next turn) already uses it, and so does every later fight, until the face is repainted (§4). If fewer than N faces can be stained, it stains those that can; if every face is Dirty or Rainbow, the Stain does nothing. Stain deals no damage, isn't scaled by Act 3, and **can't be Silenced, Slowed, or Scared** (§2; a Confused Stain fizzles). Ink Blob (Act 1 elite) and Grand Smudge (Act 2 boss) Stain as their second action, and so do Floor 4's Solvent Wraith and Solvent Leech and Floor 5's Void Painter and The Erasure. In Arena 2 every elite and boss Stains, never as its first action.
     - **Drag** (Milestone 18): your next roll uses **one die fewer** (each Drag adds one, never below 1 die). The dice left out are drawn from the fight RNG before the roll (one draw each, evenly among the dice not left out yet); the others roll as usual. Shown on you until that roll. Reroll (§2) isn't that roll: it rolls every die and leaves the Drag for the next turn's roll.
     - **Hide** (Milestone 18): the enemy becomes **Hidden** until its next action (§2): your spells can't touch it, but its Poison and Burn still tick.
     - **Scramble** (Milestone 18): up to **2** clean drops in your pool (drawn from the fight RNG) each turn into a different base paint of the run (also drawn). Dirty drops are left alone.
       - It happens in the enemy phase, so it changes the drops you carry over; your next roll comes after it. The drops are drawn without repeats, evenly among the clean ones (Secondary and Tertiary drops included). Each turns into one of the run's **unlocked base paints** (the ones Repaint uses, §4), drawn evenly among those other than its own color. With fewer clean drops than its count, it scrambles them all; with none, it does nothing.
     - **Thorns** (Milestone 18): the enemy has **Thorns** until its next action (§2): part of your spell damage on it comes back to you.
     - Drag, Hide, Scramble, and Thorns can be Silenced, Slowed, or Scared like any action except Stain (a skipped Hide or Thorns gives the enemy no Hidden or Thorns). Scrape (§4 Pets) can guard against a Drag or Scramble too: it absorbs it, so it does nothing. Hide and Thorns aren't guardable.
       - **Chill** changes none of the four (it only softens Attacks), and like any real action they use it up. A Confused Drag or Scramble **fizzles** (no damage, unlike a Stain); a Confused Hide or Thorns happens as normal. All four are the enemy's own, so Scapegoat never takes them: a Drag or Scramble still reaches you.
     - **Heal:** the enemy restores HP, each heal capped at max HP, to one of:
       - **itself** (`self`, the default);
       - **every hurt enemy** (`all`), itself included;
       - **the hurt enemy with the lowest HP** (`lowest`), itself included; ties go to the leftmost. Bosses use this to keep their weakest ally (or themselves) up.
       Only living enemies missing HP are healed; defeated enemies stay down. Chill doesn't weaken a heal (it only softens attacks), but a Silenced enemy skips it like any action. Tougher enemies (Act 3, higher Floors) heal for more, the way their Block grows.
   - **Heals only when needed:** at the start of each player turn (fight 1's included), an enemy whose next intent is a Heal that would heal no one (everyone it could heal is at full HP) skips it and moves on to its next intent, so the intent shown is always a real action. The intent is then fixed for the turn: hurting an enemy during your turn doesn't swap a shown Attack for a Heal, and a shown Heal still happens (healing whoever is hurt by then). An enemy whose only intents are such Heals keeps showing its Heal.
     - After an enemy really acts (not Silenced, Scared, or Slowed), its **Chill**, **Silence Immunity**, **Slow Immunity**, and **Scare Immunity** clear. Its **Hidden** and **Thorns** clear when its turn to act comes, whether it acts or not.
     - Each enemy's intents run in their listed order and loop. Every enemy's next intent is shown to the player, marked when it will be skipped (Silenced) or weakened (Chilled).
   - Check victory/defeat conditions after each resolution step. The battle is won the moment **every** enemy is defeated. If the player is defeated, no new turn starts (unless they revive, §4 Reviving).
- **Fury** (Milestone 22.4): a fight can't last forever. From **turn 30** of a fight, every enemy **Attack** hit deals **+1** damage, **+2** on turn 31, and so on (+1 more each turn; `furyFromTurn` and `furyDamagePerTurn` in `STATUS_CONFIG`). It adds to each hit before Chill halves it and before your Block, and the intent shows the raised amount. The battle log says so as each such turn starts. It stops a fight neither side can win, such as a pool clogged with Dirty drops (§1) facing an enemy whose hits your Block always soaks.

## 4. Run Loop
- A run is **3 Acts of 9 steps, 27 steps** in all, taken on a branching **map** (Map below, Milestone 22): one node a row, each a Fight, Elite, Event, Rest, or the Act's Boss. A run meets about 17–18 fights. Act 3 reuses earlier enemies, tougher.
- **The encounter tables** (`src/data/encounters.ts`, one per Floor) still have five slots an Act: three normal fights, an elite, and a boss with minions, each with a few possible enemy groups. A Fight node takes its slot from its row (`MAP_SLOTS.fightByRow` in `src/data/map.ts`: row 1 the Act's first slot, rows 2–3 its second, rows 4–7 its fourth), so Act 1's single-enemy fights stay at its start; an Elite node takes the Act's elite slot, and the Boss its boss slot. **Each node draws its own group** from the run RNG when it's chosen, so a slot met twice can differ. Act 3's Boss is always the Floor's own boss.
- **After a won fight:** a free **Reward** pick, then a **Shop**, then back to the map: every won fight, Elites and Bosses included, so the map has no Shop nodes. After an Act's Boss, leaving its Shop opens the next Act's map. Beating Act 3's Boss wins the run, which can then finish or go on in **Endless Mode** (below); losing any fight ends it, unless you revive (Reviving below).
- **HP carries over** between fights (including HP healed during a fight). Block, Armor, all statuses (player and enemy), and the Color Pool reset at the start of each fight.
- Each won fight pays **gold** (elites and bosses pay more), plus a **leftover paint bonus**: 1 gold for every color still in the Color Pool when the fight is won (**Dirty drops pay nothing**, and with Gilt no drop does, §4 Pets). The same drops also count toward **Paint Mastery** (below), which has its own limit. Unspent gold carries over.
- **Gold interest:** every won fight (the final boss included) also pays **+1 gold for every 5 gold held**, rounded down, up to **+5** (reached at 25 gold). It is counted on the gold held when the fight is won, before that fight's own gold is added (e.g. winning with 18 gold held pays +3). Gold earned during that fight (Gold spells, Bounty) is already held, so it counts. `INTEREST_GOLD_STEP` and `MAX_INTEREST_GOLD` in `src/data/economy.ts`.
- The Victory popup shows the base gold, the leftover paint bonus, the interest (when there is any), and the total. Hovering or tapping the gold counter (top bar, or the player card in a fight) tells you the interest your next win would pay.
- **Dice:** a run starts with the dice and max HP of the character it was started with (see Characters below). Every character starts with a **dice cap** of 3. Regular shop dice have base-color faces only (Red, Blue, Green, White, Black, Gold); vault dice (Vault below) also have secondary-color faces. Most starting dice are base-color only too, but Pyro, Support, and Plaguemancer each start with a vault die (Magma, Rose, Void).
- **Reward stops:** pick 1 of 3 offers: Gold, Heal (can't go above max HP), and one more that the run RNG picks between a **Free paint tube** and a **Free Spell Upgrade**, at even odds (`upgradeRewardChance`; always the paint tube with Quill, §4 Pets). A paint tube names its color up front (e.g. `Free Black paint`) with its rarity badge, drawn by the run RNG with the **paint rarity** weights (Repaint below); taking it paints **one face** of your choice to that color. Free Spell Upgrade is left out once no spell can be upgraded. A Free Spell Upgrade offer names its spell up front (e.g. `Upgrade Inferno -> Inferno+`) with a preview of the `+` form (its new numbers highlighted). Elite and boss rewards are bigger, and they add a **fourth offer, a Brush** (Brushes below), while the run lacks any.
- **Shop stops** (after every won fight's Reward; leave whenever you like):
  - **Repaint,** two options, each painting **one face** of any owned die (like spell upgrades below), each **once per visit**:
    1. **Spotlight Repaint** (cheapest, 12g): one paint drawn with the paint rarity weights (below) on arrival at the shop, shown with its rarity badge. You choose the face.
    2. **Draft Repaint** (15g, +5g for each repaint bought in a shop earlier in the run, Spotlight included, and a discarded Draft counts too since it was paid for; a Reward paint tube doesn't count): you pay first, then the run RNG draws **3 distinct paints** with the rarity weights, each shown with its badge. You pick one and a face. Unlike a Draft Upgrade you may **discard** the paints instead (no refund). Until you pick or discard, nothing else in the shop can be done, leaving included, and the pick comes back after a reload.
  - **Heal:** restore a fixed amount of HP for gold (not allowed at full HP).
  - **+1 dice cap:** price rises after each purchase; the cap can't go above 6.
  - **Spell upgrades:** three options while an upgradable spell is left, each with its own price (see §2). Each can be bought **once per visit**:
    1. **Spotlight Upgrade** (cheapest, 25g): one spell, picked by the run RNG on arrival at the shop (never a spell already upgraded), at a discount.
    2. **Draft Upgrade** (35g): you pay first, then the RNG draws up to 3 upgradable spells, and you **must** pick one: the pick can't be cancelled, comes back after a reload, and you can't leave the shop until you pick.
    3. **Targeted Upgrade** (60g, +10g for each spell upgrade bought in a shop earlier in the run; a free reward upgrade doesn't count): pick any upgradable spell.
  - **A Brush** (Brushes below): one drawn on arrival, 60g, once per visit (none once the run has them all).
- **Dice for sale:** 2 random themed dice per visit; each can be bought once. With a free slot under the cap, it's added to your dice; you can instead **replace** one of your dice with it (the new die takes the old one's place), and with every slot full, replacing is the only way to buy. Once White and Black are unlocked (Floors below), the pool includes White/Black dice (e.g. Cleric: White/Red/Blue, Occult: Black/Green/Red, Monochrome: White/Black). Vault dice unlocked with Essence join the pool too (Vault below).
- **Repaint** (Reward paint tube, Spotlight, or Draft) paints one face at a time, to an unlocked **base** color or a **Secondary** color whose recipe's base colors are both unlocked (Purple, Cyan, and Orange from the start; Pink, Frost, and Jade with White; Grey, Crimson, Blight, and Navy with Black too), or, rarely, **Rainbow** (Paint rarity below). Tertiary colors never go on a face (§2). A painted Secondary face rolls into the pool as it is, like a vault die's (§1). Any face can be repainted, a vault die's secondary faces and **Dirty faces** included (a repaint cleans a Dirty face, as Sanctuary, Cleanse Die, and Suds do), but not to the color it already has. No repaint ever draws or paints Dirty.
- **Paint rarity** (Issue #18, `PAINT_TIERS` in `src/data/colors.ts`): every Repaint draw (the paint tube, the Spotlight, each of a Draft's paints, and a Rest's Polish) first has a **2.5% chance to be Rainbow** (Milestone 30, `RAINBOW_REPAINT_CHANCE`), once Rainbow is unlocked (Floor 10 cleared, Floors below); before that nothing rolls for it. Otherwise it rolls a tier by weight, then one of its colors at even odds:
  - **Primary**, weight 60: Red, Blue, Green.
  - **Cosmic**, weight 30: White, Black, Gold (only the unlocked ones).
  - **Secondary**, weight 5: the mixed colors above, Navy and Jade included (only those whose base colors are unlocked). Never a Tertiary color.
  - With every tier in play that's about 63% / 32% / 5%. Only colors that some face of your dice lacks are drawn, so a drawn paint can always be used (if none fits, every unlocked one is in play). A tier left with no color shares its weight out among the others in proportion (e.g. Floor 1, with no Cosmic paint: Primary 60/65, Secondary 5/65). A Draft draws again for each paint, without the ones already drawn.
  - A Draft has **at most one Rainbow**: once it has one, its other paints don't roll for it. Nothing rolls for Rainbow while every face of your dice is Rainbow already.
  - The tube, the Spotlight, each Draft paint, and Polish show their tier as a badge. Rainbow's is **Mythic**.
- Prices, rewards, and gold amounts live in `src/data/economy.ts`.

### Reviving (Milestone 31, the mobile app only)
A lost fight can go on instead of ending the run. The offer is on the Defeated popup, beside See results.
- **How to pay:** watch an ad to revive with **5 HP**, or spend **10 Gems** (Gems & Purchases below) to revive with **6 HP** (never above max HP). Each works **once per run**, even both in the same fight, and Endless shares the run's uses. With too few Gems the offer shows the balance and can't be pressed: nothing is sold there. The Gems are charged once a run, whatever interrupts it: a game closed between paying and reviving comes back to the offer already paid. The ways to revive, with their HP and uses, are `REVIVES` in `src/data/run.ts`; the engine knows each only by its id (`RunConfig.revives`, `RunState.revivesUsed`).
- **What it does,** in order, the same wherever you fell (an enemy, your own Poison or Burn, or Thorns during your turn):
  1. Your HP is set, and your **Poison and Burn are removed**.
  2. The enemies that hadn't acted yet **lose that action**: each keeps its intent, Block, and statuses for its next one.
  3. **Curse and Scapegoat clear**, as they would have by the end of that turn, and an armed Scrape's guard comes back (§4 Pets).
  4. **A normal new turn starts** (§3, step 1): your Block and Spikes expire, a Drag is used up, the dice roll, and an every-turn pet acts.
- Everything else stays: the pool, Armor, Amped, Hum's meter, and what the enemies carry. A charge or Amped that the spell you fell on used is spent.
- **Where:** Campaign runs and their Endless. Never the Daily Challenge, runs on a typed seed, or the tutorial.
- **A revived run earns everything** a run does: Essence, Chroma, its Floor clear and medal, Endless bests, and achievements. The HP lost before the revive still counts as lost in that fight (Untouchable).
- **Nothing is paid until you give up:** the loss counts only with See results, or when the run is left from there. Closing the game on the offer comes back to it.
- The Windows, Steam, and browser versions have no ads and no Gems, so they never offer it.

### Map (Milestone 22)
A run moves through one map per Act (`src/engine/map.ts`, numbers in `MAP_RULES` and `RUN_MAP`, `src/data/map.ts`). The whole Act's map shows from its start.
- **Each Act is a map of 9 rows,** so a run of 3 Acts is **27 steps**. You take one node per row: any row 1 node at the Act's start, then one the node just cleared leads to. A node counts as a **step cleared** once it's done: a fight won, a Rest choice made, an Event taken (the Shop after a fight is part of that fight's step). After the Act's Boss, its Reward, and its Shop, the next Act's map opens.
- **Node kinds:** Fight, Elite, Event (`?`), Rest, and Boss. There are no Shop nodes: a Shop follows every won fight (Run Loop above).
- **Row 1** is 3 Fights. **Row 9** is the Act's single Boss. **Row 8** holds only Rests and Events (even odds each), at least one Rest, so every path can heal before the Boss.
- **Rows 2–8** have 2–4 nodes each. Rows 2–7 are drawn by weight: Fight 50, Event 27, Elite 13, Rest 10. Elites come from row 3 on, at most 3 an Act. Rests come only in rows 4–6 (and 8), and an Elite or Rest never leads straight to another of the same kind.
- **Paths:** every node can be reached from row 1 and leads to the Boss, and paths never cross. Every Act has a path that avoids every Elite (if the draw blocks them all, the Elites on the path with the fewest become Fights).
- **The same seed gives the same maps,** daily and typed seeds included: each Act's map comes from its own RNG stream (the seed and the Act number), apart from the run's draws, so nothing the player does changes it. The run save doesn't store the map: it's drawn again from the seed.
- **Fight, Elite, and Boss nodes** start their fight (encounter slots above). An Elite or Boss pays and rewards as elites and bosses always have.
- **Rest nodes** offer one choice (`ECONOMY.rest`, `src/data/economy.ts`):
  - **Heal:** restore 30% of max HP, rounded up (never above max HP).
  - **Polish:** paint one face of your choice to a paint drawn on arrival (like a Spotlight Repaint's, with the paint rarity weights below), for free. A Dirty face can be Polished, which cleans it.
- **Event nodes (`?`)** hold a **Mystery Event** (below); taking a choice and leaving clears the step.
- **The tutorial** stays outside the map: its practice fight, Reward, and shop are a fixed list.

### Mystery Events (Milestone 22.3)
An Event node holds one of **13 events**, or, rarely, the **Spillmaster** (`EVENTS` and `SPILLMASTER` in `src/data/events.ts`; rules in `src/engine/events.ts`), each a character with something to say (`EVENT_CAST` in `src/data/eventFigures.ts`, looks only) and 2–3 choices, every one a risk against a reward.
- **Which event:** drawn from the run RNG when the node is chosen, evenly among the events the run hasn't met; once it has met them all, among all but the last one met. Endless maps keep drawing the same way.
- **The Spillmaster** (Milestone 30): once Rainbow is unlocked (Floor 10 cleared), and until the run has met him, each Event node first has a **5% chance** (`RAINBOW_EVENT_CHANCE`) to be his instead, so he comes **at most once a run**, Endless included. He paints one face you pick **Rainbow** for free, or you Leave (which still counts as meeting him). He never comes while every face of your dice is Rainbow already. He counts as a Mystery Event met.
- **Choices** have a **cost** paid up front (gold, HP, or max HP) and an **outcome**. A gamble has several outcomes, drawn by weight from the run RNG when it's taken, with its odds shown. What an outcome can do: gain or lose gold, gain or lose HP, heal a share of max HP (rounded up), gain max HP (and as much HP), upgrade a spell to its `+` form (one you pick, or a random one), **paint** a face you pick to the event's paint, turn random faces **Dirty** (never a Rainbow one, like a Stain), clean every Dirty face back to its color before the Stain, or give a random **Brush** you don't have.
- **The event's paint** is drawn when you arrive, so the choice shows it: a **Secondary** color some face of your dice lacks (only those whose base colors are unlocked), never Rainbow. Only the Spillmaster's is Rainbow, with nothing drawn. A face just painted is never the one the same choice turns Dirty.
- **A choice is blocked**, with its reason, when you can't pay it or it couldn't work: not enough gold; an HP or max HP cost of all you have (at least 1 must be left); no spell left to upgrade; no paint; no Dirty face to clean; no Brush left to get.
- **No event can end a run:** an HP cost needs more HP than it takes, and an outcome's HP loss stops at 1 HP. Every event has a choice that costs nothing and can't be blocked (usually **Leave**, which changes nothing and goes back to the map after a goodbye you close with Continue; nothing is saved until then).
- **After a choice** its result shows (what it gave and took) until you leave the event; a reload returns to the same event, before or after the choice.
- **Brushes** (Brushes below) are rewards too: the **Lost Brush** event gives one (with a Dirty face), and the Abandoned Workshop's rummage can turn one up. A choice that gives a Brush is blocked once you have them all.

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

- **Choosing and unlocking:** New run asks **Campaign** or **Daily Challenge** (then whether to end the run in progress, if there is one; the Daily Challenge is below). Campaign opens the New run screen: the Floor picker, then the unlocked characters, one at a time, with ◀ ▶ to switch. Characters are unlocked with Essence in the **Vault** (main menu, Vault below). Continue skips the New run screen and resumes the saved run with its own character. Unlocks are permanent and can be bought in any order, except that some characters also need a Floor cleared first: Pyro Floor 1 (like its Magma die), the Healer and Support Floor 2 (White), the Demon and Plaguemancer Floor 3 (Black) (Floors below).
- **Essence** is a permanent currency, kept apart from run saves (in `spill.meta.v1`). It is earned once, when a run is won or lost (abandoning or restarting a run pays nothing, except in Endless Mode, below; a Daily Challenge pays once a day, below):
  - Remaining gold ÷ 5, rounded down.
  - +3 per **step cleared** (any node, Map above), so the path taken never changes it: a won run clears all 27.
  - +30 for winning the run.
  - Example: a win with 60 gold left pays 12 + 81 + 30 = 123 Essence. A loss on step 8 (7 steps cleared) with 20 gold left pays 4 + 21 = 25 Essence.
- **Seeded runs** (started from a seed typed in Settings) pay no Essence, so a shared seed can't be farmed for it. Replaying or restarting a random run's own seed still pays.
- The run saves its character, so a saved run replays with the same starting dice and HP. A run saved before this milestone is treated as the Apprentice.

### Endless Mode (Milestone 20)
- **Going on:** winning the final Boss (step 27) offers two ways on: **finish the run** as always, or **continue to Endless**. Continuing gives the Boss's normal Reward and its Shop, then a new map, and so on until a fight is lost or the player ends the run. HP, gold, dice, and upgrades carry over.
- **Endless maps:** every 9 Endless steps is a newly generated map with the same rules as an Act's (Map above, 9 rows), drawn from the run's seed like the Acts' (so Act 4, 5, … of the same stream). Endless's first step is step 28.
- **The win is safe.** Continuing pays the final Boss's win right then, exactly as finishing would: its Essence (counted on the gold held then, which the run keeps), Floor clear, medal, and the achievements for winning a run. Losing in Endless never takes it back: the run still counts as a Victory, with the Endless fight reached.
- **The fights:** Endless has five slots in Act 3's pattern (normal, normal, elite, normal, boss), and its map nodes draw from them like an Act's (Map above). Each slot holds every Act 3 group of its kind on this Floor and the earlier Floors of its Arena, never a later one, and a node draws its group from the run RNG when it's chosen. Floors 1 and 6, the first of their Arenas, have a single Act 3 boss, so their Act 2 boss joins it with Act 3's toughening.
- **Scaling:** enemies take this Floor's scaling and Stain count, and then climb with every Endless step, with no cap: a fight on the Nth Endless step (step 27 + N) multiplies max HP by 1 + N × 0.1 and Attack, Block, Poison, and Heal by 1 + N × 0.08 (`ENDLESS_SCALING` in `src/data/endless.ts`). An Endless map's Boss is boosted: it climbs as if 3 steps later (`bossExtraSteps`). The Stain count and Burn don't climb. Gold, rewards, and shop prices keep the normal rules. (Tuned for the 15-fight run; Milestone 22.4 kept them, since a typical winning run's Endless still ends within its first two maps.)
- **Endless Essence:** when Endless ends, it pays +3 per Endless step cleared × the Floor's multiplier, rounded down, and nothing more for gold. Example: losing on step 31 on Floor 3 (steps 28, 29, and 30 cleared) pays 9 × 1.5 = 13 Essence, on top of the win's.
- **Leaving pays out:** ending the run, restarting it, or starting another one all end Endless and pay the same. A fight that's won but not confirmed yet counts as a step cleared.
- **Personal best:** the highest Endless step **reached** (a fight's, saved as it starts), kept per character with the Floor it was set on (`bestEndless` in `spill.meta.v1`); the overall best is the highest of them. Quitting never loses it, and reaching the same step again keeps the older best. Bests set before the map were saved as Endless fight numbers (16 and up, after a Floor's 15 fights): each is read as the step it stands for (fight 16 is step 28).
- **Achievements** for winning a run are checked once, on the final Boss's win, never again when Endless ends. Feats in a fight still count in Endless.
- **Seeded runs** can go Endless too, but pay nothing and set no best. The tutorial has no Endless.

### Daily Challenge (Milestone 20)
- **One run per day,** the same for everyone and worked out offline from the PC's **local date**: the date as `YYYYMMDD` is the run's seed, and picks its **character**, **modifier**, and **pet** (drawn apart from the run's own draws). The weekday sets the **Floor**: Monday Floor 1, climbing to Sunday Floor 7. Pick it from **New run** (main menu or Run End); it starts right away, since everything is fixed. A seed typed in Settings is always a Campaign run.
- **Fixed setup:** the paints and Tertiary colors are the ones reaching that Floor opens, whatever the player has unlocked (the character and pet needn't be unlocked either). No vault dice in the shop. Every daily has a pet, at even odds among those that fit: Cinder only comes from Floor 5 up (it needs Gold), and Prism Beetle never comes with Small Palette (the pool would hold 5).
- **Modifiers** change only the run's starting numbers (`DAILY_NUMBERS` in `src/data/daily.ts`). Results are rounded to the nearest whole number, except Thin Canvas's HP, which rounds up:

| Modifier | Change |
|---|---|
| **Thin Canvas** | Half max HP, one extra Standard die, and the dice cap starts at 4 (it still can't go above 6) |
| **Ink Storm** | Every enemy also Stains 1 face (on every Floor) as the last action of its cycle, and you get one extra Standard die. Enemies that already Stain don't change |
| **Boom Town** | Won fights' base gold and Gold rewards ×2, every shop price ×1.5 (dice and price steps included). Interest, leftover paint, Gold spells, and Bounty don't change |
| **Head Start** | Start with 80 gold; won fights pay half their base gold (5 / 12 / 15 for normal / elite / boss). Gold rewards don't change |
| **Brittle** | Enemies have 35% less HP, and their Attack and Poison are 35% stronger. Block and Heal don't change |
| **Thick Paint** | Enemies have 30% more HP, and their Attack and Poison are 20% weaker. Block and Heal don't change |
| **Wildfire** | Each Burn stack deals 8 instead of 4, on enemies and on you |
| **Small Palette** | The Color Pool holds 7 instead of 10, and you get one extra Standard die (the dice cap stays 3, so it starts full) |

- **No Endless:** a daily ends at its final Boss (step 27) for everyone. Its maps come from its seed, the day, so everyone gets the same ones. It clears no Floor and earns no medal, but achievements count, as in any random run.
- **Attempts:** retries are free, on the same run. Only the day's first **finished** attempt, won or lost, pays its Essence; abandoning a fight in progress isn't finishing (a fight already won or lost counts, as in any run).
- **Dailies cleared:** the day is cleared on its first win, and each day cleared adds 1 to a count that never goes down: missing a day costs nothing.
- **Past midnight:** a run counts for the day it started. A past day's run can be finished, but not restarted.
- **The clock:** winning or finishing an earlier day than the last one recorded (a clock set back) adds nothing to the count and pays nothing. But a recorded day **later than tomorrow** is taken as a clock that ran ahead and is ignored (the count stays), so a wrong clock never blocks the dailies once it's right.

### Floors (Milestone 10.7)
- The tower has **10 Floors** (difficulty tiers; 5 until Milestone 18) in two **Arenas**: **Arena 1** is Floors 1–5 (the cosmic nebula and stone floor), **Arena 2** is Floors 6–10 (the Molten Crucible: a warm crimson and amber nebula and a basalt-gold floor). Every Floor is a full run (3 Acts of 9 steps, Map below); the player picks an unlocked Floor before a new run. Only Floor 1 is open at first; **winning a run on Floor N opens Floor N+1** for good.
- Higher Floors scale every enemy (on top of Act 3's own toughening, using the same rule: Block and Poison scale like damage, Burn doesn't), and multiply the run's Essence (rounded down). Each Floor also sets how many faces one Stain turns Dirty (its **Stain count**, §3). Values in `src/data/floors.ts`:

| Floor | New enemies (elite) | Final boss | Enemy HP | Enemy attack/Block/Poison/Heal | Stain count | Essence | First clear unlocks |
|---|---|---|---|---|---|---|---|
| 1 | the original 11 | The Blot (all-rounder) | ×1.00 | ×1.00 | 1 | ×1.00 | Floor 2 |
| 2 | Turp Bat, Lacquer Beetle (Glaze Golem) | Varnish Colossus (tanky: huge HP and Block) | ×1.05 | ×1.05 | 1 | ×1.25 | Floor 3 and **White** paint |
| 3 | Spore Moth, Ember Newt (Mildew Knight) | Mildew Queen (heavy Poison) | ×1.12 | ×1.10 | 2 | ×1.50 | Floor 4 and **Black** paint |
| 4 | Leech Drip, Thinner Slug (Solvent Wraith, Stains) | Solvent Leech (heals its weakest, Stains) | ×1.16 | ×1.14 | 2 | ×1.75 | Floor 5 and **Gold** paint |
| 5 | Shard Golem, Crackle Hound (Void Painter, Stains) | The Erasure (heavy hits, Burn, Poison, Stain, heals its weakest) | ×1.18 | ×1.15 | 3 | ×2.00 | Floor 6 (Arena 2) and **Yellow** |
| 6 | Dust Scarab, Sand Wisp (Sandstorm Djinn) | Pharaoh of the Shifting Sands (Hides and Scrambles, heals its weakest) | ×1.19 | ×1.16 | 3 | ×2.25 | Floor 7 and **Teal** |
| 7 | Magma Crab, Ember Mite (Molten Sentinel) | Ignis, the Crucible King (heavy Burn behind Thorns) | ×1.21 | ×1.17 | 3 | ×2.50 | Floor 8 and **Amber** |
| 8 | Hourglass Mite, Aether Jelly (Chrono Weaver) | Aether Archon (Drags, Hides, heals the whole group) | ×1.23 | ×1.18 | 3 | ×2.75 | Floor 9 and **Violet** |
| 9 | Brass Automaton, Coin Mimic (Gilded Bastion) | The Iron Sovereign (Arena 2's tankiest: huge Block, Thorns, Drag) | ×1.25 | ×1.19 | 3 | ×3.00 | Floor 10 and **Silver** |
| 10 | Quicksilver Ooze, Prism Shade (The Grand Alchemist) | Chroma Leviathan (the summit: all four new intents) | ×1.28 | ×1.21 | 4 | ×3.50 | **Rainbow** paint |

- Floors 6–10 (Milestone 18): every enemy a Floor brings uses the new intents (Drag, Hide, Scramble, Thorns, §3) along with the old ones; every Arena 1 enemy keeps to the old ones. Each Floor leans on some: Floor 6 Hide and Scramble, Floor 7 Thorns and Burn, Floor 8 Drag, Floor 9 Thorns and Block, Floor 10 all four. Fight 3 keeps to a light Arena 1 elite (Ink Blob or Glaze Golem) and fight 5 to the Rust Golem with one minion, as on Floor 5, so Arena 2's opening act isn't a wall (18.3 Stage 4). Arena 2's scaling climbs gently: most of its difficulty comes from its enemies and their intents.

- Each Floor's fights mix its new enemies with earlier Floors' ones (never later ones). Its final boss appears only on that Floor, as Act 3's Boss. Act 1 keeps to lighter enemies; a Floor's new elite shows up from Act 2's Elites. Most of a higher Floor's difficulty comes from its enemies; the scaling adds a little on top.

- **Paint unlocks** are permanent and apply on every Floor. Floors 5–9 open a **Tertiary color** (§2) instead of a base paint: from then on, runs can mix it (if they have its inputs), and spells that cost it join the run. Floor 10 unlocks **Rainbow** (Milestone 30): runs started from then on, on any Floor, can find it (§1). A run keeps what was unlocked when it started, so the run that first clears Floor 10 has no Rainbow in its Endless either; dailies and typed seeds never have it, so they stay the same for everyone. Until a paint is unlocked it never appears in Repaint (Reward or Shop), in shop dice (a die is sold only if every paint it needs is unlocked: Cleric needs White, Occult Black, Monochrome both, and a vault die's mixed faces need their recipe's paints), or in the run's spells and mixes (a spell is in the run only if every color it costs can be rolled, or mixed from colors that can). So spell upgrades never offer a spell the run can't cast.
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
- A **pet** is a small paint creature that fights beside you. A run has **one pet or none**, picked on the New run screen with the Floor and character (a Daily Challenge's date picks its own, unlocked or not), and keeps it all run (the run saves it, so a saved run replays with the same pet). Seeded runs use the pet selected, like the character: the seed, character, and pet together reproduce a run.
- Pets **can't be hurt:** they have no HP, and enemies never target them.
- Pets **don't grow** in a run: no levels, no `+` form.
- Every pet has an **effect** and a **cost** (its drawback), so playing without a pet stays a real choice.
- **Unlocking:** a pet's **achievement** (Milestone 16) makes it available in the **Vault**, where it's bought with Essence, like a character. A pet whose effect needs a paint also needs that paint unlocked (Cinder: Gold; Snare: Yellow, a Tertiary color, so Floor 5 cleared). Unlocks are permanent. The New run screen offers **No pet** and every unlocked pet, and remembers the last pick (`selectedPet` in `spill.meta.v1`; saves from before pets have none picked).
- Every pet works in one of four ways: **Passive** (an always-on rule change), **Every turn** (acts by itself at a set moment), **Fed** (spending its favorite color fills a meter; it acts when full), or **Tap** (you use it, a limited number of times).
- Cinder, Prism Beetle, and Suds moved to harder achievements in Milestone 29 (from Trial by Fire, Double Trouble, and Clean Slate, which now unlock no pet). A pet already bought is kept; one not bought yet waits for its new achievement.
- Pet effects count toward achievements like your own spells do (e.g. Smear's Poison toward Toxic Overload, Cinder's Bounty toward Wanted Dead).
- Values live in `src/data/pets.ts`; the numbers below are the ones tuned in Milestone 17's balance stage.

| Pet | Works | Effect | Cost | Unlocked by | Essence |
|---|---|---|---|---|---|
| Scrape | Tap, 3 times per fight | Guards you from one enemy action (below) | Arming it eats 1 random drop | Untouchable | 750 |
| Quill | Passive | A free spell upgrade after every 2nd fight won | Rewards never offer a Free Spell Upgrade | Tower Climber | 500 |
| Hum | Fed | Charged, it doubles your next spell | Stings you for 1 HP when it fires | Palette Overflow | 750 |
| Smear | Every turn | 2 Poison on a random enemy each turn | You start each fight with 1 Poison | Toxic Overload | 750 |
| Cinder | Passive | Burn that ignites an enemy (one not Burning) also puts 1 Bounty on it | Burn ticks deal 2 less per stack | Chain Reaction (and Gold unlocked) | 1,000 |
| Gilt | Passive | +1 gold for each enemy defeated; Bounty pays +1 gold per stack | No leftover paint bonus | Penny Pincher | 750 |
| Prism Beetle | Passive | Your first mix each fight makes 2 drops | Max pool size −2 | Tier 3 Alchemist | 1,000 |
| Suds | Passive | After each won fight, cleans 1 random Dirty face of your dice | Pays 2 gold per face cleaned; with less gold it doesn't clean | Jade Cleanser | 750 |
| Tock | Every turn | On turns 3, 6, 9… Slows a random enemy | Max pool size −2 | Fortress | 1,000 |
| Snare | Passive | An enemy that skips an action takes 6 damage | You start each fight with 1 Poison | Master of the Spectrum (and Yellow unlocked) | 1,000 |

- **Scrape:** 3 times per fight (one guard at a time; twice until Milestone 22.4), during your turn, you arm Scrape on one living enemy whose shown intent is an **Attack, Poison, Burn, Stain, Drag, or Scramble** (not its own Block, Heal, Hide, or Thorns). Arming eats **1 random drop** from the pool (never a Dirty one); it can't be armed without one. When that enemy acts, Scrape absorbs the action: for an Attack, **one hit only** (the first, before Block; a multi-hit's other hits still land); a Poison, Burn, or Stain does nothing. If that enemy doesn't act (it was Silenced or defeated first, by a spell or a tick), the guard **comes back** when its turn to act comes (`petGuardBack`), for a later turn of this fight, but the eaten drops stay spent. The guard can't be moved once armed. Scrape is ready again (three uses) at the start of each fight. The drops it eats aren't paint spent on a spell or a mix (they don't break an Abstinence).
- **Quill:** after every **2nd** fight won (the run's 2nd, 4th, 6th, ... of any kind, Endless's included; after each Elite win until Milestone 22.4), before the Reward, one random upgradable spell is upgraded for free (drawn from the run RNG), like a Free Spell Upgrade; nothing happens if none is left. Its cost: the Reward's third offer is always a Free paint tube.
- **Hum:** at the start of a run, Hum's favorite color is drawn from the run RNG, evenly among the **primary paints** (Red, Blue, Green; since Milestone 22.4) and the **secondary colors** the run can make (both recipe colors among the run's paints or the character's dice; Navy included); it is never White, Black, Gold, or a Tertiary color, and it's shown with Hum all run. Each drop of that color spent on a spell (never a Rainbow standing in for it) fills Hum's meter by 1; at **1** Hum is charged and stops filling. The **next spell** you cast while charged has every number doubled: damage, Block, Heal, Cleanse amounts, Poison/Burn/Bounty/Bleed/Ignite stacks, and gold, area spells included (Silence, Chill, Curse, and a Cleanse of everything have no number and don't change; a Poison multiplier adds twice the stacks it would, so ×2 becomes ×3). Right after that spell, Hum stings you for **1 HP** (it ignores Block and can't take you below 1 HP; it counts as HP lost, so it costs Untouchable), and the meter starts again from 0 (the firing spell's own drops don't fill it). The meter and charge reset at the start of each fight.
- **Smear:** at the start of each of your turns, right after the roll, it puts **2 Poison** (1 until Milestone 22.4) on a random living enemy (drawn from the fight's RNG). You start each fight with **1 Poison** on you (it ticks in the status step and can be Cleansed).
- **Cinder:** Burn you put on an enemy that isn't Burning yet (it ignites it) also puts **1 Bounty** stack on it; more Burn on an already Burning enemy adds none (an area Burn checks each enemy, and a doubled Burn from Hum ignites once). Burn ticks on enemies deal **2 less per stack** (Burn on you is unchanged).
- **Gilt:** each enemy you defeat pays **+1 gold** right then (like a Bounty, whatever the killing blow), and each Bounty stack pays **+1 gold**. Won fights pay **no leftover paint bonus**.
- **Prism Beetle:** the first mix of each fight adds **two** drops of the result to the pool (the second is lost if the pool is full). The pool holds **two fewer** drops (`MAX_POOL_SIZE` − 2; four fewer until Milestone 27).
- **Suds** (Milestone 21): after each won fight, once the win's gold is paid and before the Reward is drawn (in Endless too, after the next fight is drawn), it cleans **1 random Dirty face** of your dice back to its color before the Stain (like Sanctuary: drawn from the run RNG among the Dirty faces whose old color the run knows). Each face cleaned costs **2 gold**, paid as it cleans: with less gold than that, it cleans nothing (and draws nothing), and with no Dirty face it does nothing and costs nothing. It does nothing after the run's last fight (one that finishes the run without Endless). Its fee isn't shop spending, so it doesn't cost Broke Champion, and the Journal counts the win's gold before the fee. The Reward screen shows each face it cleaned, with its fee (still shown after a reload).
- **Tock** (Milestone 21): at the start of your turns **3, 6, 9…** of each fight, right after the roll, it **Slows** one random enemy (drawn from the fight's RNG) among those it can: living, not Scared or Hidden, not already Slowed, not immune to Slow, and not about to Stain. With none it does nothing and draws nothing, until the next third turn. The pool holds **two fewer** drops (`MAX_POOL_SIZE` − 2).
- **Snare** (Milestone 21): each time an enemy skips an action (Silenced, Scared, or Slowed: each skipped action counts, so a Scare for 2 actions hits twice), it takes **6 damage** right after the skip. The hit lands even on a Scared enemy (an exception to untouchable), ignores Block (an enemy's own Block has just reset as its turn came), adds no Curse (Curse has already cleared), and isn't dealt back by Thorns. A kill pays its Bounty (and Gilt's gold, were it the pet) and can win the fight then and there. You start each fight with **1 Poison** on you, like Smear.

### Chroma & Cosmetics (Milestone 24)
- **Chroma** is a second permanent currency, cosmetic only: it buys skins and dice finishes, and never changes a run. It's kept in `spill.meta.v1` beside Essence (`chroma`, `lifetimeChroma`), and everyone starts at 0. It has nothing to do with the Chroma Aura glow (`DESIGN.md` §6.6).
- **Earning:** every run that pays Essence also pays **Essence × 10** Chroma, at the same moment and under the same run key, so it's paid once whichever way the run ends: a win, a loss, Endless's own payout, and a Daily Challenge's once-a-day pay all count. A run that pays no Essence (seeded, abandoned, restarted, a daily's later attempts, the tutorial) pays no Chroma. Example: a 123-Essence win pays 1,230 Chroma. The run end screen shows the Chroma earned under the Essence.
- **Ads (the mobile app only, Milestone 31):** the Store (the Vault's **+**) also pays **200 Chroma** for an ad watched to its reward, up to **5 a day** (`CHROMA.perAd` and `adsPerDay` in `src/data/cosmetics.ts`). The count starts again at local midnight. A clock set back gives no new ads, and a count kept for a day later than tomorrow is ignored, like a daily's (Daily Challenge above). An ad closed early or one that fails pays nothing and isn't counted, and revive ads don't count toward the 5.
- **Converting:** the Vault turns Essence into Chroma at **1 → 10**, one way (Chroma never turns back), any whole amount up to the Essence held. Converted Essence still counts as lifetime Essence (Essence Millionaire), since it was earned.
- **Skins** change how a character or pet looks, nothing else. Each of the 9 characters and 10 pets has 3, one per tier (57 in all); Recolors add no effect, the higher tiers add a light effect that suits the skin (sparkles, stars, embers, frost, thunder, hearts, lasers, shadow, toxic bubbles, soap bubbles, coins, feathers, or blood drops; a Full Transformation's is stronger; static under reduced motion). A skin can be bought once its character or pet is unlocked, is owned for good, and is worn by choice: each character or pet wears one owned skin or its default look. Values in `src/data/cosmetics.ts`:

| Tier | Effect | Character skin | Pet skin |
|---|---|---|---|
| 1 Recolor | none | 2,000 Chroma | 1,500 Chroma |
| 2 Empowered | an effect | 6,000 Chroma | 4,500 Chroma |
| 3 Full Transformation | a stronger effect | 15,000 Chroma | 10,000 Chroma |

- **Dice finishes** change how a die looks. Each is bought and worn **per die**: **Arcane Crystal** (the default, every die's from the start), **Wood** (3,000 Chroma), **Carved Stone** (5,000), and **Gilded Gold** (8,000). Every copy of a die wears its finish, in both Arenas (Arcane Crystal is each Arena's own look). They're on the Vault's Dice tab, in two tiers: **Tier 1**, the game's own 12 starter dice, and **Tier 2**, the vault dice, which must be unlocked with Essence before their finishes can be bought. Any finish can be previewed on a rolling die first.
- **Not progress:** Chroma, skins, and finishes never count toward Completion or Workshop Completionist. When two PCs' saves are merged (Steam Cloud), Chroma gained counts as the Essence it's worth (÷ 10) in the Essence tie-break, so converting never loses a save its place. Saves from before Chroma ads have watched none today. Saves from before Chroma load with 0 Chroma, no skins, and Arcane Crystal; a damaged field is repaired on its own (a skin worn but not owned comes off, a die wearing a finish not owned for it goes back to Arcane Crystal).

### Gems & Purchases (the mobile app only, Milestone 31)
- **Gems** are a third currency, bought **only with real money**: never earned in play, from ads, or by converting. The Windows, Steam, and browser games have no Gems and sell nothing.
- The **Store** (the Vault's **+**) sells four Gem packs and four bundles, each as often as the player likes (`PRODUCTS` in `src/data/gems.ts`). Prices are the US ones; the App Store shows each player their own currency.

| Product | Price | Essence | Chroma | Gems |
|---|---|---|---|---|
| Gems | $0.99 / $4.99 / $9.99 / $19.99 | – | – | 20 / 110 / 240 / 520 |
| Small Bundle | $4.99 | 1,000 | 2,000 | 50 |
| Medium Bundle | $9.99 | 2,000 | 8,000 | 100 |
| Large Bundle | $19.99 | 4,000 | 20,000 | 250 |
| Giant Bundle | $49.99 | 10,000 | 60,000 | 650 |

- **Savings** in the Store are real: a pack is compared with buying the smallest pack over and over (8%, 15%, and 22% at US prices), a bundle with buying Gems of the same worth in the cheapest pack (23%, 31%, 38%, and 42%).
- **Spending them:** the Store converts Gems at **1 → 10 Essence** or **1 → 100 Chroma**, one way, any whole amount up to the Gems held (`GEMS`); and **10 Gems** revive a lost fight, once per run (Reviving above).
- **Bought Essence**, from a bundle or converted from Gems, buys the same things as earned Essence, but never counts as **lifetime Essence**, so Essence Millionaire is still earned. Floor and achievement gates still apply.
- **Paid exactly once:** a purchase is kept by the store's own ID (`purchases` in `spill.meta.v1`, never trimmed), whatever interrupts it. One that must be approved first (Ask to Buy) pays when it is, during a run too.
- **Gift codes** (the Store's **Redeem code**, through Apple's own page) give one of the products for free, paid like a purchase.
- **Refunds** take back what that purchase gave, once, and never more than is held, so no balance goes below 0 and nothing is owed later. What was unlocked with it stays.
- **What was spent** is kept beside the purchases: every Gem spent (`gemsSpent`), the Essence that came from Gems (`essenceFromGems`), and the runs whose Gem revive is paid (`gemRevives`).
- Saves from before Gems load with 0 Gems and no purchases. A damaged purchase keeps its ID, so it's never paid twice.

### Brushes (Milestone 22.4)
- A **Brush** is a passive item that lasts the rest of the run. A run starts with none and can own each Brush **once** (no duplicates); the run saves them in the order they came (`RunState.brushes`). There are **12** (`BRUSHES` in `src/data/brushes.ts`, rules in `src/engine/brushes.ts`). Unlike pets they have no cost: they're all upside.
- **Where they come from** (each drawn from the run RNG, evenly among the Brushes the run doesn't have; nothing is offered once it has them all):
  - **Elite and Boss Rewards** (Endless ones included) have a **fourth offer**, a Brush named up front, drawn after the other three. Taking it is the Reward's one pick.
  - **The Shop** has one Brush for sale each visit, drawn on arrival after the shop's other draws, for **60 gold** (`brushPrice` in `src/data/economy.ts`), once per visit. A Brush a Reward just offered and you didn't take can come up again here.
  - **Mystery Events:** an event effect gives a random Brush you don't have; a choice that gives one is blocked (`no_brush_left`) once you have them all.
- The tutorial has no Brushes: its Rewards and shop never offer one.

| Brush | Effect |
|---|---|
| Palette Knife | Each damage effect of your spells deals **+2** |
| Gesso Brush | Each Block effect of your spells gives **+2** Block |
| Stippling Brush | Each Poison effect of your spells adds **+1** stack |
| Charcoal Brush | Each Burn stack on an enemy deals **+2** when it ticks |
| Siphon Brush | Heal **1** HP each time an enemy is defeated |
| Golden Bristle | Each won fight pays **+3** gold |
| Turpentine Sponge | At the start of each of your turns, removes **1** Dirty drop from your pool |
| Wide Flat | The pool holds **2** more drops |
| Loaded Brush | Your first roll of each fight rolls **1** extra die |
| Hake Brush | When you get it: **+10** max HP, and as much HP |
| Haggler's Brush | Every Shop price is **15%** lower, rounded down |
| Fresh Bristles | You start each fight **Amped** |

- **Palette Knife, Gesso, and Stippling** add to your spells' own effects, every cast (Echo Cast's copy too, a `+` form too), **after** Amped and a charged Hum multiply them, so their bonus is never doubled. An area spell's effect gets the bonus on each enemy it hits. The damage then counts like the spell's own: Curse adds to it, the enemy's Block soaks it, Thorns deal back a share of it. Poison and Burn ticks, Spikes, Snare, and Steam Forge's Block from Burn (not a Block effect) get nothing, nor does Pandemic's copied Poison or Blight's multiplier (not Poison effects). Gesso's Block on a spell with a clean amount (Block that's bigger with no Poison or Burn on you) adds to both amounts.
- **Charcoal Brush** adds to each enemy Burn tick per stack (Cinder's −2 and Charcoal's +2 cancel; Wildfire's 8 becomes 10). Burn on you is unchanged.
- **Siphon Brush** heals for every enemy defeated, by anything (a spell, a tick, Spikes, Snare, another enemy's hit). The heal comes once the step that defeated it is done: right after your spell, after that enemy's status ticks, or after an enemy's action or skip. It never heals you once you're down, and never above max HP. A kill that wins the fight heals too, and the run keeps that HP.
- **Golden Bristle**'s gold is part of a won fight's gold (the Victory popup's total), paid after interest is counted, like the fight's base gold.
- **Turpentine Sponge** acts right after the roll (and Loaded Brush's die), before an every-turn pet; with no Dirty drop it does nothing. It never cleans a face of your dice: Stains still roll Dirty.
- **Wide Flat** adds to the pool's size after everything else that changes it (Prism Beetle, Tock, Small Palette).
- **Loaded Brush:** after the first roll of each fight, one of your dice (drawn from the fight RNG) rolls again, and its drop joins the pool (lost if the pool is full). It's part of that roll, not a Reroll, and a Drag can't touch it (no fight starts Dragged).
- **Hake Brush** raises max HP and HP once, when you get it (from a Reward, the Shop, or an event, whose result counts it).
- **Haggler's Brush** lowers every price in the Shop from then on: dice, repaints, the Heal, the dice slot, the spell upgrades, and the Brush. It applies to the price as it stands (after Boom Town's ×1.5 and every price step), and the shop's own price steps still count from the full price.
- **Fresh Bristles:** you're Amped as each fight starts, before the first roll, so your first spell's numbers are doubled (and Amp up cast first uses it up as usual, RULES.md §2).

### Paint Mastery (Milestone 27)
Paint left over after a won fight makes you stronger for the rest of the run. Every clean color but Rainbow has one **stat** (21 in all). Each run draws **5 Mastery colors**, and leftover drops of those colors level up their stats. The numbers live in `src/data/mastery.ts`.
- **The run's colors:** **2** base, **2** Secondary, and **1** Tertiary, at even odds among the colors the run can make (its unlocked base paints and the mixes they open). A tier with too few gives its place to the one under it, so a new player without Tertiary colors gets 3 Secondary. They come from the run's seed, apart from its other draws, so a seed or a day's Daily always has the same ones. They're shown from the start of the run and never change.
- **Other colors do nothing:** a drop of a color outside the 5 never counts, and doesn't use up the drop limit.
- **Counting:** when a won fight is confirmed (the final Boss's and Endless's included), its leftover drops of the run's Mastery colors, up to the drop limit, are added to the run's count for their color. It comes before Quill, Suds, and the Reward. Dirty and Rainbow drops never count; a drop mixed with Rainbow counts as the color it is.
- **Levels:** a color gains a level every **5** drops (base), **4** (Secondary), or **3** (Tertiary). Drops short of a level are kept for the next fight. Levels have no cap, though two stats stop growing (Evasion and Winter), and last the rest of the run. They're shown as Roman numerals (`Health II`).
- **Drop limit:** the longer the fight, the fewer drops count, so stalling to fill the pool doesn't pay. It goes by the turn the fight is won on: **10** drops through turn 3, then 1 fewer each turn, never below **2**.

| Won on turn | 1–3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11+ |
|---|---|---|---|---|---|---|---|---|---|
| Drops that count | 10 | 9 | 8 | 7 | 6 | 5 | 4 | 3 | 2 |

- **Counting order:** with more Mastery drops than the limit, Tertiary drops count first, then Secondary, then base; within a tier, the oldest in the pool first. The Color Pool shows the limit and which drops would count now.
- **Gold is separate:** leftover paint still pays 1 gold a drop, with no limit, whether or not it counts for Mastery. With Gilt it pays no gold but still counts.
- **Where:** every run has Mastery, seeded runs, Endless, and the Daily Challenge included. The tutorial doesn't.
- **The stats** (each amount is per level):

| Color | Stat | Per level |
|---|---|---|
| Red | Power | +1 to each damage effect of your spells |
| Blue | Armor | Start each fight with 2 Armor (§2) |
| Green | Venom | +1 stack on each Poison effect of your spells |
| White | Purity | The first 2 Poison or Burn stacks that would land on you each fight are ignored |
| Black | Malice | +2 to Curse's bonus damage (`curseBonus`) |
| Gold | Fortune | +2 gold per won fight |
| Purple | Arcana | 1 Bleed on one random enemy at fight start |
| Cyan | Ward | 7 Block on turn 1 of each fight |
| Orange | Inferno | Each Burn tick on an enemy deals +1 per Burn stack |
| Pink | Health | +3 max HP, and 3 HP, at once |
| Grey | Evasion | +4% chance to dodge each enemy Attack hit, at most 30% |
| Crimson | Vampirism | Heal 1 HP per enemy defeated |
| Blight | Contagion | 3 Poison on one random enemy at fight start |
| Frost | Winter | Chilled Attacks deal 10 points less (50% of their damage becomes 40%), at most 40 points less |
| Navy | Control | +15% chance that a skipped Silence gives no Silence Immunity |
| Jade | Cleansing | +15% chance at fight start to clean 1 Dirty face of your dice |
| Yellow | Amp Power | +1 to Amped's multiplier (×2 becomes ×3) |
| Teal | Overflow | +2 pool size |
| Amber | Backdraft | Each extra Burn tick from Ignite deals +2 per Burn stack |
| Violet | Luck | 1 free reroll per fight |
| Silver | Thorns | 2 damage back to the attacker for each Attack hit on you |

- **As a fight starts,** before the opening roll: Armor, Arcana, Contagion, and Cleansing. Arcana and Contagion each pick one enemy, which gets every level's stacks. Ward comes as turn 1 starts, after the Block reset.
- **Power and Venom** work like Palette Knife and Stippling Brush (above): on every cast, on each enemy an area spell hits, and after Amped and a charged Hum multiply, so they're never doubled.
- **Armor:** see §2. A new fight starts at the full amount again.
- **Purity** counts stack by stack: with 2 left, a Poison 3 leaves 1 on you. Smear's and Snare's own starting Poison still lands, and uses none of it up.
- **Fortune** is part of a won fight's gold, paid after interest is counted, like Golden Bristle. A level gained from a fight pays from the next one.
- **Inferno and Backdraft** add to each enemy Burn tick per stack, with Charcoal Brush and Cinder. Backdraft skips the first tick of each status step: it needs Ignite. Burn on you is unchanged.
- **Ward** is real Block: it counts toward Fortress and costs Glass Cannon.
- **Evasion** is rolled hit by hit. A dodged hit touches nothing (Block, Armor, or HP) and isn't dealt back. Scrape absorbs first, and a hit it absorbs isn't rolled. Poison, Burn, and other actions can't be dodged.
- **Vampirism** heals when and how Siphon Brush does (above).
- **Winter** reaches its most at level 4: a Chilled Attack then deals 10% of its damage.
- **Control** is rolled as the Silenced enemy skips its action. Hush+ never gives immunity, so it isn't rolled.
- **Cleansing** cleans as Sanctuary does (§2), for the rest of the run. It's one roll and at most one face a fight, and with no Dirty face it does nothing.
- **Amp Power** counts for every Amped, Fresh Bristles' included. A charged Hum still doubles.
- **Overflow** adds to the pool's size after everything else that changes it, Wide Flat included.
- **Luck** follows the Reroll spell's rules (§2): every clean drop is thrown away, Dirty ones stay, and all your dice roll again. It isn't a cast: it uses up no Amped or charged Hum, and Echo Cast can't copy it.
- **Thorns** (the stat, not the enemy status) hits the attacker once for each Attack hit that reaches you, even one your Block soaks. The attacker's own Block soaks it as usual, and it adds to Spikes. A hit that's dodged, absorbed by Scrape, or defeats you deals nothing back. A kill pays the enemy's Bounty, and its other hits stop there.
- **Random stats** (Arcana, Contagion, Evasion, Control, Cleansing) draw from the fight RNG, and only at level 1 or more, so a run without levels draws exactly as it did before Mastery.

### Progression (Issue #26)
- **Completion** (main menu) counts every item there is to finish, all weighted the same: each **Floor cleared** (out of 10), each **character unlocked** with Essence (out of every character except the free starter, 8 today), each **vault die unlocked** (out of 6 today), each **Floor medal earned** (5 per character, the starter included: 9 × 5 = 45 today), each **Flame-forged medal earned** (5 per character: 45 today; Milestone 18), each **achievement earned** (every one but Workshop Completionist, which is earned by reaching 100% and so can't count toward it: 54 today; Milestone 16, 25 more in Milestone 29, one in Milestone 30), and each **pet unlocked** (10 today; Milestone 17, three more in Milestone 21). That's 178 items today (99 before Milestone 18, 152 before Milestone 29), and the total grows on its own when characters, dice, pets, or Floors are added.
  - Completion % = items done ÷ items total × 100, **rounded down**, so it reads 100% only once everything is done, every character's five medals, every achievement, and every pet included. Example: 3 Floors, 2 characters, 1 die, 8 medals, 4 achievements, and 1 pet = 19/178 = **10%**.
  - Its tooltip breaks it down, one line each: Floors cleared X/10, Characters unlocked Y/8, Dice unlocked Z/6, Medals earned W/45, Flame-forged T/45, Achievements earned V/54, Pets unlocked U/10.
- **Floor medals:** every character has five medals, one per Floor (I Bronze, II Silver, III Gold, IV Cosmic Emerald, V Prismatic). Winning a run on Floor N as a character earns that character's Floor N medal for good; winning there again changes nothing. Like Floor clears, only random (not seeded) runs count, and a run whose final fight is won counts even if it's left before Finish run is pressed. Medals show on the New run carousel and the Vault's character cards; Floors not yet won with that character are empty rings.
- **Flame-forged medals** (Milestone 18): winning a run on **Floor N + 5** (Floors 6–10) as a character turns that character's Floor N medal **Flame-forged**: the same medal with a pixel fire aura, and its tooltip says so. It's earned on its own, even if the Floor N medal wasn't (that medal then shows Flame-forged too). A character still has five medal slots. The Victory popup on Floors 6–10 shows the Flame-forged medal the win earns. The final fight's Victory popup shows the medal the win earns (marked **New** the first time, "already earned" after that); seeded runs show none.
- Medals are kept in `spill.meta.v1` (`characterFloorClears`). Saves from before medals keep everything else and start with **no medals**: the game can't tell which character cleared those Floors.

### Achievements (Milestone 16)
- **55 achievements in 7 categories** (`src/data/achievements.ts`), all shown from the start, name and goal included: none are hidden. Each one, once earned, is kept for good in `spill.meta.v1` (`achievements`: id → when it was earned), and an unlock shows a short toast. The Journal's **Achievements** tab is the Trophy Room (earned X / 55, a filter per category, the date each was earned).
- **Seeded runs unlock nothing,** like Essence, Floor clears, and medals. A random run's replayed or restarted seed still counts. The tutorial counts for nothing either.
- The goals (the numbers below) live in `ACHIEVEMENT_GOALS`. The ids are also the Steam API names, so they never change. In the Steam version each unlock is mirrored to Steam (`docs/steam/achievements.md`).
- **Progress** (checked after every change to the meta save, and once on launch, so progress from before achievements counts):
  - **Tower Climber:** clear Floor 1. **Pure Light / Dark Abyss / Golden Touch:** unlock White / Black / Gold paint (clearing Floors 2 / 3 / 4). **Master of the Spectrum:** clear Floor 5.
  - **Full Roster:** every character unlocked (all 9). **Workshop Completionist:** Completion at 100% (since Milestone 18 that includes Floor 10 and every Flame-forged medal; a player who already earned it keeps it), which takes every other achievement too (they count toward Completion); it comes in the same change as the last of them. **Chroma Champion:** all five Floor medals on one character.
  - **Essence Millionaire** (Extreme): 25,000 **lifetime Essence**, every Essence a run has paid, before any is spent. Saves from before achievements start it at their Essence plus the cost of the characters and vault dice they've bought.
  - Milestone 29: **Leviathan Slayer:** clear Floor 10. **Flame-Forged Champion:** all five Flame-forged medals (Floors 6–10) on one character. **Daily Ritual / Dedicated Alchemist:** 1 / 3 dailies won, in all, not in a row (like the dailies cleared count). **Menagerie:** all 10 pets unlocked. **Arena 2 Challenger** and **Beyond the Horizon** (below) are also earned by a Floor 6 already cleared, and by an Endless best past step 36.
- **In a fight** (checked after every action of a random run):
  - **Palette Overflow:** a turn starts (the roll) with the Color Pool at its maximum size, Dirty drops not counted (they fill slots by themselves).
  - **Trial by Fire:** 5 or more Burn stacks put on one enemy in one turn (counted from your casts since the last roll).
  - **Toxic Overload:** an enemy dies to a Poison tick while it had 40 or more Poison. A Burn tick that finishes it doesn't count.
  - **Double Trouble:** one cast of an area spell defeats 3 or more enemies.
  - **Clean Slate:** one spell removes 5 or more Poison and Burn, combined, from you.
  - **Fortress:** 50 or more Block at once.
  - **Wanted Dead:** an enemy is defeated with 4 or more Bounty on it.
  - **By a Thread:** a fight is won with exactly 1 HP.
  - On a **Boss** win: **Untouchable** (no HP lost in that fight, from hits, Poison, Burn, or Hum's sting; Block or Armor soaking a hit, a dodge, or Scrape absorbing it, is fine), **One-Color Wonder** (every face of every die is one and the same color, Dirty excepted), **The Hard Way** (Extreme; no `+` spell cast and no mix in that fight; an Echo Cast copy in its `+` form counts as a `+` cast). Amped Block counts toward **Fortress** and Sanctuary's Cleanse toward **Clean Slate** like any other.
  - **Monochrome Obsession:** a repaint (a reward, Spotlight, or Draft repaint) finishes a die whose faces are now all one color. A die bought or unlocked that way (the Golden die) doesn't count, and neither does cleaning a Dirty face off a die that was one color besides it.
- **On winning a run** (the final fight won), from the run's own stats:
  - **Minimalist:** no die and no dice slot bought. **Penny Pincher:** holding 200 gold or more.
  - **Crimson / Sapphire / Emerald Abstinence:** not one Red / Blue / Green paint spent on a spell or put into a mix all run (Rainbow standing in for it is fine). **Primary Purist:** no mix all run.
  - Extreme: **Glass Cannon** (no Block gained all run, from any source) and **Broke Champion** (no gold spent in shops; free rewards are fine).
- **Prismatic Touch** (Milestone 30): paint a face Rainbow, with a paint tube, a Spotlight or Draft repaint, Polish, or the Spillmaster. It can only be earned once Rainbow is unlocked (Floor 10 cleared).
- **Milestone 29's feats** (random runs only, dailies included, like the rest):
  - **Arena 2 Challenger:** win a fight on Floor 6. **Outsmarted:** on Floors 6–10, a Confused enemy's own action defeats itself or another enemy.
  - **Tier 3 Alchemist:** mix a Tertiary color. **Full Spectrum Brewer:** mix all 5 in one fight.
  - **Jade Cleanser:** Cleanse Die+ cleans 3 Dirty faces in one fight. An Echo Cast copy in its `+` form counts; Sanctuary, Suds, Cleansing, and the plain Cleanse Die don't.
  - **Quadruple Cast:** one spell uses up both Amped and a charged Hum.
  - **Peek-a-Boo:** a Poison or Burn tick defeats a Scared enemy (a Hidden one doesn't count).
  - **Double Vision:** Echo Cast's copy, in its `+` form, defeats an enemy.
  - **Taste of Their Own Medicine:** Spikes defeat an enemy that no damage effect of your spells hit that turn, even one its Block soaked. The Thorns stat isn't Spikes.
  - **Chain Reaction:** Burn defeats 3 or more Ignited enemies in one status step, on any of its ticks. **Wildfire Engine:** Burn ticks 5 or more times on one enemy in one status step.
  - **Bloodletter:** 4 or more Bleed on one enemy. **Death by a Thousand Drops:** a spell's hit defeats a Boss or Elite (the toughest enemy of its fight, not its escort) that would have survived it without Bleed's bonus.
  - **Color Adept:** a base color at Mastery III. **Chromatic Scholar:** 3 colors at Mastery II or higher.
  - **Master Brushwork:** own 5 Brushes. **Full Brush Case** (Extreme): own all 12. **Deep Clean Needed:** a die with every face Dirty.
  - **Event Horizon:** finish a run, won or lost, after 6 or more Mystery Events. Going on to Endless finishes the run as a win; leaving it on the way doesn't count.
  - **Beyond the Horizon:** clear step 36, the Boss of Endless's first map.
- **Run stats** (`src/engine/stats.ts`) are kept in the run state and built from each action, so a reloaded run rebuilds them exactly from its seed and actions (the run save format is unchanged). Per run: paint spent by color (spells and mix inputs), mixes, Block gained, shop gold spent, dice and dice slots bought, and the tally the Journal adds up (below). Per fight (reset when a fight starts): HP lost, mixes, `+` casts, the colors mixed, the faces each `+` spell cleaned, and, this turn, the Burn put on each enemy and which enemies your spells' damage hit.
- Earning an achievement again changes nothing. An achievement can be earned in a fight that's later lost: it was still done.

### Journal (Milestone 21)
- The main menu's **Journal** button opens the **Alchemist's Journal**: the **Achievements** tab (above), the **Bestiary**, the **Spellbook**, and the **Career** tab (runs, wins, win rate, and each character's medals per character; total gold, damage, Poison, and enemies defeated; Endless bests).
- **Bestiary:** every enemy once, under the first Floor whose fights have it (the tutorial's are left out), with its base HP and actions and how often it was met and defeated. Later fights, higher Floors, and Endless toughen those numbers. An enemy not met yet is a silhouette named `???` that says nothing else.
- **Spellbook:** the paint collection (which paints are unlocked, and by which Floor), then every mix and every spell (cost, effect, `+` form), each with the Floor to clear before a run can have it and how often it was mixed or cast. A spell or mix whose Floor isn't cleared yet is a blank card with a lock, unless it was already cast or mixed: a character's own starting dice can still bring a spell or mix into its runs earlier (Floors, above), and then it shows in full. Paints are never hidden. Rainbow is listed with the base paints, opened by Floor 10.
- The **Journal** counts what every run has done, in `spill.meta.v1` (`journal`). **Random and daily runs count**, every daily retry included; runs on a typed seed and the tutorial don't, as with achievements.
- **Totals:**
  - **Enemies met and defeated,** by enemy: each enemy of a fight is met as the fight starts, and defeated by anything that takes it to 0 HP (a spell, Poison, Burn, Spikes, or another enemy's hit).
  - **Casts,** by spell: a `+` cast counts for its spell, and Echo Cast counts for itself and for the spell it copies.
  - **Mixes,** by the color made (Prism Beetle's extra drops aren't mixes).
  - **Gold earned:** all gold gained after the run starts (won fights, rewards, Gold spells, Bounty, Gilt, Mystery Events). Spending doesn't lower it, and the gold a run starts with isn't earned. An event's choice counts what it nets (a won bet counts its winnings less the stake; a lost one counts nothing).
  - **Damage dealt:** HP enemies really lost, from any source. Damage their Block soaks, or beyond their last HP, doesn't count.
  - **Poison applied:** stacks put on enemies, from any source (spells, Smear, or another enemy's Poison turned on them). Poison on you doesn't count.
- **Career:** a character still locked and never played is a silhouette named `???`, like an unmet enemy; one a daily brought shows in full once played.
- **Runs and wins,** per character: a run is played once it's won or lost, and the win rate is wins ÷ runs, rounded down (`—` before the first run). Going on to Endless counts the run and its win right then, and nothing more when Endless ends.
- **Abandoned or restarted runs** add their totals but aren't counted as played, so they never change the win rate. A fight already won or lost when the run is left counts as in any run: losing it, or winning the final one, finishes the run.
- **The run in progress** shows at once: the Journal displays the saved totals plus that run's. They're saved, once, when the run is over or left.
- Saves from before the Journal start every count at zero.

### Tutorial (Issue #23)
- A new player is offered a short practice run (Play tutorial or Skip) the first time they start a new run, from wherever they start it: the main menu's **New run**, Run End's **New run**, or a typed seed in Settings. Afterwards they carry on to what they were starting. Play or Skip marks it done for good; Escape only closes the question (`tutorialCompleted` in `spill.meta.v1`; saves from players who already have Essence, a cleared Floor, a bought character, or a paid-out run count as done). **Settings → Replay tutorial** plays it again any time, even over a paused run.
- The practice fight (`src/data/tutorial.ts`) is scripted: four Standard dice that roll Red, Red, Blue, Green on turn 1 and Red, Blue, Red, Green on turn 2 (then repeat), Red/Blue/Green spells only, 40 HP, against an 18 HP **Practice Slime** (Attack 4, Poison 2, Attack 3) and a 3 HP **Practice Blob** beside it (Attack 1). It runs on the normal combat rules but **outside any run**: it pays no gold or Essence, clears no Floor, earns no medal, and never touches the run save.
- Turn 1 shows damage, **aiming**, **Block**, and **Poison** before any mixing: cast Ember on the slime (4 damage), read both enemies' intents, tap the Blob to aim at it and Ember it (one Ember finishes it), then Ripple (4 Block) and Thorn (2 Poison on the slime), then end the turn. The Poison ticks for 2 (1 stack left), the slime's 4 hit lands entirely on the Block, and the Block is gone when turn 2 starts; the guide then points at both cards to sum it up. Turn 2 teaches mixing: the ⚗ hint and the Spellbook (opening the Spellbook on that step gets it explained), Red + Blue → Purple, and Steam Burst (7 damage, 3 Block).
- Until then only the step's own action is accepted; after Steam Burst it's free play until the slime falls (Ember and ending the turn, so the last Poison stack finishes it, is one way).
- Tapping a spell's ⚗ tag during the hint step fills the bowl in one go. That's allowed: the tutorial moves straight to the mix step and says that dragging paint in (or tapping a drop, then a bowl slot) works too.
- After the win comes a short practice **reward and shop**: the tutorial is a two-fight practice run (`tutorialRunConfig`) that starts with a **20 gold loan**, so the Victory popup shows real winnings (7 for the fight, 1 per unused drop, and interest on the 20 held: +4). The guide explains them, then the player picks one **free reward** (Gold, Heal, or the third prize, which in a run is a Free Spell Upgrade or a Free paint tube; the guide mentions both, and here it's always the upgrade), then tours the **shop** (dice for sale, services, Spotlight and Draft repaints, spell upgrades) and may buy anything they can afford before **Leave shop** ends the tutorial (the second fight is never played). The reward and shop are drawn from a fixed seed, so they're the same every time (with the gold reward, 48 gold for: the Dusk and Ember dice, a Spotlight upgrade on Inferno, repaints), and its repaints never roll for Rainbow. None of it touches the player's real run, gold, or Essence. Every number the guide quotes (spell values, enemy hits, Poison decay, win gold, leftover paint gold, interest, reward amounts, shop prices, Draft choices) comes from the game data (`TUTORIAL_NUMBERS`), so a balance change updates the tutorial too.
- Losing the practice fight is possible (ending turns without casting): the guide mocks the loss instead of congratulating it, and **Try again** restarts the fight from the first step. Either ending marks the tutorial done.

## 5. Balancing & Configuration Rule
- Numerical values (damage, block, heal, status values, pool limits, dice faces) live in `src/data/` configs rather than hardcoded inside `src/engine/`.
- When gameplay rules change, update `RULES.md` alongside `src/data/` and `src/engine/` unit tests.
