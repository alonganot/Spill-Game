# Spill — trailer plan

A shot list for the store-page trailer (about 55 seconds). You record it; this plan says what to show, in what order, and when.

## Ground rules
- **Gameplay first.** Steam autoplays the trailer muted at the top of the store page, and most viewers leave within seconds. The first shot is a spell landing, not a logo.
- **Make it readable without sound.** The text cards carry the pitch, and the music adds energy on top.
- **Format:** 1920×1080, 60 fps, H.264 MP4. Record the game in its 1920×1080 window (Settings → Display), with no cursor where possible. Tapping (click a drop, then a bowl slot) moves the camera less than dragging.
- **Music:** the `fight` track, then `boss` (both from *Buzzy Bits*, `CREDITS.md`). Before publishing, check that the Dylann Taylor license covers promotional videos. It forbids registering the audio with Content ID, so never claim the trailer's audio on YouTube.
- **Sound effects:** keep them, a little under the music. The spell and mix sounds sell the hits.

## Setting up a moment
The saves in `docs/steam/saves/` reproduce the screenshot moments exactly. A run is its seed plus the actions so far, so a save replays the same fight every time.
1. Run `npm run dev` and open the game in a browser at 1920×1080 (or use the game with `SPILL_USER_DATA=<a throwaway folder>`, so your own saves stay untouched).
2. In the DevTools console, load `meta.json` as `spill.meta.v1` and a run save as `spill.run.v13`, then reload:
   ```js
   localStorage.setItem('spill.meta.v1', JSON.stringify(/* paste meta.json */));
   localStorage.setItem('spill.run.v13', JSON.stringify(/* paste mixing.json */));
   location.reload();
   ```
3. Press **Continue**. The run replays to the saved moment, and you play on from there.

| Save | Character | Moment |
|---|---|---|
| `mixing.json` | Apprentice, Floor 1 | Fight 7, the start of turn 2, against Gnat Swarm and Varnish Shell |
| `statuses.json` | Venom, Floor 1 | Fight 9, mid-turn, with Poison on three enemies |
| `boss.json` | Pyro, Floor 2 | Grand Smudge (the Floor 2 boss), the start of turn 2 |
| `shop.json` | Warrior, Floor 3 | Arriving at the shop before fight 8 |
| `meta.json` | — | A profile with seven characters, Floors 1–3 cleared, and some medals |

Record each beat a few times. A good take is a cut, so the beats don't have to play out in one continuous run.

## Shot list

| Time | Shot | Save | What happens on screen | Text card |
|---|---|---|---|---|
| 0:00–0:04 | **Cold open** | `boss` | Cast a big spell (Wildfire+ or Toxic Tide+) on Grand Smudge: the hit, the damage numbers, the screen shake. | — |
| 0:04–0:07 | **Title** | — | The Spill logo over the nebula (`docs/steam/art/library-logo.png` on the `page-background` art). | **Spill** |
| 0:07–0:14 | **Roll** | `mixing` | End a turn and roll: the dice tumble and paint drops into the pool. | *Roll paint dice.* |
| 0:14–0:22 | **Mix** | `mixing` | Tap Red, then Green, into the bowl. Orange appears, and the Wildfire+ card lights up. | *Mix colors into new ones.* |
| 0:22–0:28 | **Cast** | `mixing` | Cast Wildfire+ on the Gnat Swarm: burn and poison land. | *Cast spells with what you made.* |
| 0:28–0:33 | **Carry over** | `mixing` | End the turn with drops still in the pool. They stay for the next turn. | *Unused paint carries over. Cast now, or mix bigger?* |
| 0:33–0:39 | **Statuses** | `statuses` | Spore Cloud poisons all three enemies, and the poison ticks at the end of the turn. | *Poison, Burn, Curse, Chill…* |
| 0:39–0:43 | **Shop** | `shop` | Buy a Draft Repaint, pick one of the rolled paints, and repaint one face of a die. | *Repaint your dice. Upgrade your spells.* |
| 0:43–0:47 | **Characters** | (main menu) | New run: swipe through the carousel, past Venom, Pyro, and Demon. | *9 characters. 10 Floors.* |
| 0:47–0:53 | **Boss finish** | `boss` | Switch to the `boss` track. Finish Grand Smudge, then the victory screen. | — |
| 0:53–0:57 | **End card** | — | The logo, then "Wishlist now on Steam" (later: "Available now"). Hold for 3–4 seconds. | **Wishlist on Steam** |

The music cuts land on the Mix reveal (0:14), the Statuses tick (0:33), and the boss switch (0:47). Trim the Roll beat first if the trailer runs long.

## Text cards in the store's languages
Steam shows one trailer to every language. Either burn in the English cards, or upload one trailer per language and set each one's language in Steamworks. The translations are drafts: check them against `docs/i18n-glossary.md`.

| English | Español | Português (Brasil) | Русский | 简体中文 |
|---|---|---|---|---|
| Roll paint dice. | Lanza dados de pintura. | Role dados de tinta. | Бросай кубики с красками. | 掷出颜料骰子。 |
| Mix colors into new ones. | Mezcla colores para crear otros nuevos. | Misture cores e crie novas. | Смешивай цвета в новые. | 把颜色调成新颜色。 |
| Cast spells with what you made. | Lanza hechizos con lo que creaste. | Lance feitiços com o que você criou. | Колдуй тем, что смешал. | 用调出的颜色施放法术。 |
| Unused paint carries over. Cast now, or mix bigger? | La pintura que no usas se queda. ¿Lanzar ya o mezclar algo mayor? | A tinta não usada fica para depois. Lançar agora ou misturar algo maior? | Неиспользованная краска остаётся. Колдовать сейчас или смешать что-то сильнее? | 没用完的颜料会保留。现在施法，还是调出更强的？ |
| Poison, Burn, Curse, Chill… | Veneno, Quemadura, Maldición, Frío… | Veneno, Queimadura, Maldição, Frio… | Яд, Ожог, Проклятие, Озноб… | 中毒、灼烧、诅咒、寒冷…… |
| Repaint your dice. Upgrade your spells. | Repinta tus dados. Mejora tus hechizos. | Repinte seus dados. Melhore seus feitiços. | Перекрашивай кубики. Улучшай заклинания. | 重涂你的骰子。升级你的法术。 |
| 9 characters. 10 Floors. | 9 personajes. 10 Pisos. | 9 personagens. 10 Andares. | 9 персонажей. 10 Этажей. | 9 名角色，10 层。 |
| Wishlist on Steam | Añádelo a tu lista de deseados en Steam | Adicione à lista de desejos na Steam | Добавь в список желаемого в Steam | 在 Steam 上加入愿望单 |

The status names and "Floor" follow `docs/i18n-glossary.md` (Chill: *Frío*, *Frio*, *Озноб*, 寒冷; Floor: *Piso*, *Andar*, *Этаж*, 层).
