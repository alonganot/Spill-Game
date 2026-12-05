# Spill's achievements in Steamworks

The 29 achievements to create in Steamworks (**App Admin → Stats & Achievements → Achievements**), with the exact API names the game sends. The game unlocks them by these names (`src/data/achievements.ts`), so a typo in Steamworks means that achievement never unlocks on Steam.

## How to enter them

For each row:

1. **New Achievement.**
2. **API Name:** the first column, exactly as written (lowercase, underscores).
3. **Display Name** and **Description:** the English text below. Add the four translations from the game's catalogs (`achievement.<id>.name` / `.description` in `src/i18n/catalogs/es.ts`, `pt-BR.ts`, `ru.ts`, `zh-Hans.ts`) under each language, once they are reviewed.
4. **Hidden:** leave unticked. None of Spill's achievements are hidden.
5. **Achieved icon:** `achievements/<id>.png`. **Unachieved icon:** `achievements/<id>_locked.png`. Both are 256×256, in this folder.
6. Leave **Set by** as *Client* and the stat fields empty: the game decides when each is earned.

Then press **Publish** (Publish tab → Prepare for Publishing → Publish to Steam). Until they're published, `unlockAchievement` does nothing on Steam.

## The list

The numbers come from `ACHIEVEMENT_GOALS` in `src/data/achievements.ts`. If a goal changes there, change the description here and in Steamworks.

| API name | Display name | Description |
| --- | --- | --- |
| `tower_climber` | Tower Climber | Clear Floor 1. |
| `pure_light` | Pure Light | Unlock White paint by clearing Floor 2. |
| `dark_abyss` | Dark Abyss | Unlock Black paint by clearing Floor 3. |
| `golden_touch` | Golden Touch | Unlock Gold paint by clearing Floor 4. |
| `master_of_the_spectrum` | Master of the Spectrum | Clear Floor 5, the top of the tower. |
| `full_roster` | Full Roster | Unlock every character. |
| `workshop_completionist` | Workshop Completionist | Reach 100% Completion on the main menu. |
| `chroma_champion` | Chroma Champion | Earn every Floor medal with one character. |
| `palette_overflow` | Palette Overflow | Start a turn with the Color pool full. |
| `trial_by_fire` | Trial by Fire | Put 5 stacks of Burn on one enemy in a single turn. |
| `toxic_overload` | Toxic Overload | Defeat an enemy with a Poison tick while it has 40 or more Poison. |
| `double_trouble` | Double Trouble | Defeat 3 or more enemies at once with one area spell. |
| `clean_slate` | Clean Slate | Remove 5 or more Poison and Burn from yourself with one spell. |
| `untouchable` | Untouchable | Defeat a Boss without losing any HP. Block soaking hits is fine. |
| `by_a_thread` | By a Thread | Win a fight with exactly 1 HP left. |
| `fortress` | Fortress | Have 50 or more Block at once. |
| `wanted_dead` | Wanted Dead | Defeat an enemy with 4 or more Bounty on it. |
| `minimalist` | Minimalist | Win a run without buying a die or a dice slot. |
| `penny_pincher` | Penny Pincher | Win a run holding 200 gold or more. |
| `monochrome_obsession` | Monochrome Obsession | Repaint a die until every face is the same color. |
| `crimson_abstinence` | Crimson Abstinence | Win a run without spending or mixing any Red paint. |
| `sapphire_abstinence` | Sapphire Abstinence | Win a run without spending or mixing any Blue paint. |
| `emerald_abstinence` | Emerald Abstinence | Win a run without spending or mixing any Green paint. |
| `primary_purist` | Primary Purist | Win a run without mixing even once. |
| `one_color_wonder` | One-Color Wonder | Defeat a Boss while every face of every die is the same color. |
| `the_hard_way` | The Hard Way | Defeat a Boss without casting a + spell or mixing in that fight. |
| `glass_cannon` | Glass Cannon | Win a run without gaining any Block. |
| `broke_champion` | Broke Champion | Win a run without spending any gold in shops. |
| `essence_millionaire` | Essence Millionaire | Earn 25000 Essence over all your runs. |

In the game, Penny Pincher shows the coin icon instead of the word "gold"; Steam can't show icons, so it says "gold" here.

## How the game keeps Steam in step

- **The game's own save is the record** (`spill.meta.v1`, and Steam Cloud's `meta.json`). Steam mirrors it.
- **Each unlock is sent to Steam at once** (`src/desktop/achievements.ts`), in the Steam version only.
- **On every launch the game sends Steam any achievement it holds that Steam lacks,** so unlocks earned offline, or in the GitHub version before moving to Steam, reach Steam. Ones Steam already has aren't sent again.
- **It also adopts any achievement Steam has that the save lacks** (a lost save), quietly, without a toast.
- **Seeded runs unlock nothing,** the same as for Essence, Floor clears, and medals.

## Redrawing the icons

`npm run achievement:art` redraws all 58 PNGs from the game's sprites (`AchievementIcon`, through the dev-only `store-art.html` page). Rerun it after an icon changes, upload the new files in Steamworks, and commit them. `scripts/steam-assets.test.ts` checks there's an unlocked and a locked 256×256 icon for every achievement, and nothing extra.
