# Spill — Steam store page

The text for the store page, ready to paste into Steamworks (Store Page Admin). English is the source; **the es, pt-BR, ru, and zh-Hans versions are drafts for your review**, written from `docs/i18n-glossary.md`. A native-speaker pass before launch is still planned, at least for Chinese and Russian.

- **Short description:** the line under the capsule. Steam allows 300 characters. `scripts/steam-assets.test.ts` checks every language.
- **About This Game:** Steam BBCode (`[h2]`, `[list]`, `[*]`, `[b]`). Paste it as is.
- Every claim must stay true. Update this page when it changes, for example when a feature lands or a count changes.
- Fact check (December 2026): 9 characters, 5 Floors, 15 fights a run in 3 acts, 6 paints and 8 mixes, 27 spells each with a `+` form, 28 enemies (elites and bosses included), 6 vault dice, 7 pets, 45 Floor medals, 29 achievements (none hidden), 5 languages, fully offline.

## Shared fields

### Genre and tags

- **Genres:** Indie, Strategy.
- **Tags to suggest, most important first** (Steam tags are in English for every language):
  1. Roguelite
  2. Turn-Based Combat
  3. Dice
  4. Pixel Graphics
  5. Strategy
  6. Turn-Based Strategy
  7. Singleplayer
  8. Indie
  9. Magic
  10. Colorful
  11. Fantasy
  12. 2D
  13. Replay Value
  14. Procedural Generation
  15. Turn-Based Tactics
  16. Casual
  17. Cute
  18. Space
  19. Difficult
  20. Relaxing

### Features (Steamworks checkboxes)

- Single-player.
- Steam Cloud: tick it once Auto-Cloud is set up (`docs/steam/uploading.md`).
- Steam Achievements: tick it once the 29 achievements are created and published in Steamworks (`docs/steam/achievements.md`).
- Full controller support: no. The game uses mouse, keyboard, or touch.

### Languages (Steamworks → Languages)

Interface and subtitles, no full audio, for: English, Spanish (Spain), Portuguese (Brazil), Russian, Simplified Chinese. Steam lists "Spanish - Spain" and "Spanish - Latin America" separately; our Spanish is neutral, so tick both if you're happy with that.

### System requirements (Windows)

| | Minimum | Recommended |
| --- | --- | --- |
| OS | Windows 10 64-bit | Windows 11 64-bit |
| Processor | Dual-core 2 GHz | Quad-core 2.5 GHz |
| Memory | 4 GB RAM | 8 GB RAM |
| Graphics | Any GPU with DirectX 11 | Any GPU with DirectX 12 |
| Storage | 500 MB available space | 500 MB available space |
| Additional notes | Plays fully offline. | Plays fully offline. |

The Steam build is 392 MB unpacked. Electron 45 needs Windows 10 or later.

---

## English

### Short description

Roll paint dice, mix colors, and cast spells in a turn-based roguelite. Unused paint carries over, so every roll asks: cast now, or mix something bigger? Climb a five-Floor tower with 9 characters and 27 spells, each with an upgrade.

### About This Game

```
[h2]Roll paint. Mix colors. Cast spells.[/h2]
Spill is a turn-based roguelite played at an alchemist-painter's workbench, floating in a cosmic nebula. Each turn, your dice roll colors into your Color Pool. Spend them on spells, or mix two into something new: Red and Blue make Purple, White and Black make Grey.

Paint you don't use carries over to the next turn, so every roll is a choice: cast now, or save up for something bigger?

[h2]Fifteen fights to the top[/h2]
[list]
[*]Each run is 15 fights in 3 acts, with elites along the way and a boss at the end of every act.
[*]Read every enemy's next move before you act, and aim each spell where it counts.
[*]After each fight, take a free reward, then shop: new dice, repaints for your dice faces, spell upgrades, and room for more dice.
[*]Gold paint earns gold mid-fight, and the gold you hold earns interest.
[/list]

[h2]Six paints, eight mixes, 27 spells[/h2]
Fire, Water, and Poison to start. Then healing Pink, vampiric Crimson, plague-spreading Blight, chilling Frost, and more. Burn, Poison, Curse, Silence, Chill, and Bounty all stack up into combos, and every spell has a stronger [b]+[/b] form to unlock during a run.

[h2]A tower to climb[/h2]
[list]
[*][b]9 characters,[/b] each with their own dice and HP, unlocked with the Essence every run earns.
[*][b]5 Floors,[/b] each with new enemies and its own final boss. Clear them to unlock White, Black, and Gold paint.
[*][b]Vault dice[/b] that roll pre-mixed colors, and a medal for every character on every Floor.
[*][b]7 pets[/b] to earn through achievements, each a small paint creature with its own help in a fight, and its own price.
[*][b]Seeded runs[/b] to share with friends.
[*][b]29 achievements,[/b] from clearing your first Floor to winning a whole run without spending a single Red paint. They unlock on Steam too.
[/list]

[h2]Pick it up anytime[/h2]
[list]
[*]Crisp pixel art, chiptune music, and sound effects.
[*]A short, interactive tutorial, narrated by the tower's smug final boss.
[*]Your run saves as you play, and the game plays fully offline.
[*]Mouse, keyboard, or touch, in any window size, from fullscreen to small.
[*]In English, Español, Português (Brasil), Русский, and 简体中文.
[/list]
```

---

## Español (draft)

### Short description

Tira dados de pintura, mezcla colores y lanza hechizos en un roguelite por turnos. La pintura que no usas se guarda para el siguiente turno: ¿lanzar ya o mezclar algo más grande? Sube una torre de cinco pisos con 9 personajes y 27 hechizos, cada uno con su mejora.

### About This Game

```
[h2]Tira pintura. Mezcla colores. Lanza hechizos.[/h2]
Spill es un roguelite por turnos que se juega en el banco de trabajo de un pintor alquimista, flotando en una nebulosa cósmica. Cada turno, tus dados tiran colores a tu reserva de colores. Gástalos en hechizos o mezcla dos para crear uno nuevo: Rojo y Azul dan Morado; Blanco y Negro dan Gris.

La pintura que no usas se guarda para el siguiente turno, así que cada tirada es una decisión: ¿lanzar ya o ahorrar para algo más grande?

[h2]Quince combates hasta la cima[/h2]
[list]
[*]Cada partida son 15 combates en 3 actos, con élites por el camino y un jefe al final de cada acto.
[*]Mira la próxima jugada de cada enemigo antes de actuar y apunta cada hechizo donde más importa.
[*]Tras cada combate, elige una recompensa gratis y pasa por la tienda: dados nuevos, repintados para las caras de tus dados, mejoras de hechizos y espacio para más dados.
[*]La pintura de color Dorado da oro en pleno combate, y el oro que guardas genera interés.
[/list]

[h2]Seis pinturas, ocho mezclas, 27 hechizos[/h2]
Fuego, Agua y Veneno para empezar. Después, el Rosa que cura, el Carmesí vampírico, el Tizón que esparce plagas, la Escarcha que hiela y mucho más. Quemadura, Veneno, Maldición, Silencio, Frío y Botín se acumulan en combos, y cada hechizo tiene una forma [b]+[/b] más fuerte que desbloquear durante la partida.

[h2]Una torre que escalar[/h2]
[list]
[*][b]9 personajes,[/b] cada uno con sus propios dados y PV, que se desbloquean con la Esencia que gana cada partida.
[*][b]5 pisos,[/b] cada uno con enemigos nuevos y su propio jefe final. Supéralos para desbloquear las pinturas Blanco, Negro y Dorado.
[*][b]Dados de la Bóveda[/b] que tiran colores ya mezclados, y una medalla para cada personaje en cada piso.
[*][b]7 mascotas[/b] que se ganan con logros: pequeñas criaturas de pintura, cada una con su propia ayuda en combate y su propio precio.
[*][b]Partidas con semilla[/b] para compartir con amigos.
[*][b]29 logros,[/b] desde superar tu primer piso hasta ganar una partida entera sin gastar ni una pintura Rojo. También se desbloquean en Steam.
[/list]

[h2]Para jugar cuando quieras[/h2]
[list]
[*]Pixel art nítido, música y efectos de sonido chiptune.
[*]Un tutorial corto e interactivo, narrado por el engreído jefe final de la torre.
[*]La partida se guarda mientras juegas y funciona totalmente sin conexión.
[*]Ratón, teclado o pantalla táctil, en cualquier tamaño de ventana, de pantalla completa a pequeña.
[*]En English, Español, Português (Brasil), Русский y 简体中文.
[/list]
```

---

## Português (Brasil) (draft)

### Short description

Role dados de tinta, misture cores e lance feitiços num roguelite por turnos. A tinta que sobra fica para o próximo turno: lançar agora ou misturar algo maior? Suba uma torre de cinco andares com 9 personagens e 27 feitiços, cada um com seu aprimoramento.

### About This Game

```
[h2]Role tinta. Misture cores. Lance feitiços.[/h2]
Spill é um roguelite por turnos jogado na bancada de um pintor alquimista, flutuando numa nebulosa cósmica. A cada turno, seus dados rolam cores para a sua reserva de cores. Gaste-as em feitiços ou misture duas para criar uma nova: Vermelho e Azul fazem Roxo; Branco e Preto fazem Cinza.

A tinta que você não usa fica para o próximo turno, então cada rolagem é uma escolha: lançar agora ou guardar para algo maior?

[h2]Quinze combates até o topo[/h2]
[list]
[*]Cada partida tem 15 combates em 3 atos, com elites pelo caminho e um chefe no fim de cada ato.
[*]Veja a próxima jogada de cada inimigo antes de agir e mire cada feitiço onde ele mais importa.
[*]Depois de cada combate, pegue uma recompensa grátis e passe na loja: dados novos, repinturas para as faces dos seus dados, aprimoramentos de feitiços e espaço para mais dados.
[*]A tinta Dourado rende ouro no meio do combate, e o ouro que você guarda rende juros.
[/list]

[h2]Seis tintas, oito misturas, 27 feitiços[/h2]
Fogo, Água e Veneno para começar. Depois, o Rosa que cura, o Carmesim vampírico, a Praga que espalha doenças, a Geada que congela e muito mais. Queimadura, Veneno, Maldição, Silêncio, Frio e Prêmio se acumulam em combos, e cada feitiço tem uma forma [b]+[/b] mais forte para liberar durante a partida.

[h2]Uma torre para escalar[/h2]
[list]
[*][b]9 personagens,[/b] cada um com seus próprios dados e PV, liberados com a Essência que cada partida rende.
[*][b]5 andares,[/b] cada um com inimigos novos e seu próprio chefe final. Vença-os para liberar as tintas Branco, Preto e Dourado.
[*][b]Dados do Cofre[/b] que rolam cores já misturadas, e uma medalha para cada personagem em cada andar.
[*][b]7 mascotes[/b] liberados por conquistas: pequenas criaturas de tinta, cada uma com sua própria ajuda em combate e seu próprio preço.
[*][b]Partidas com semente[/b] para compartilhar com os amigos.
[*][b]29 conquistas,[/b] de vencer seu primeiro andar a ganhar uma partida inteira sem gastar nenhuma tinta Vermelho. Elas também são liberadas na Steam.
[/list]

[h2]Jogue quando quiser[/h2]
[list]
[*]Pixel art nítida, música e efeitos sonoros chiptune.
[*]Um tutorial curto e interativo, narrado pelo arrogante chefe final da torre.
[*]A partida é salva enquanto você joga, e o jogo funciona totalmente offline.
[*]Mouse, teclado ou toque, em qualquer tamanho de janela, da tela cheia à pequena.
[*]Em English, Español, Português (Brasil), Русский e 简体中文.
[/list]
```

---

## Русский (draft)

### Short description

Бросайте кубики с красками, смешивайте цвета и применяйте заклинания в пошаговом рогалике. Неистраченная краска переходит на следующий ход: применить сейчас или смешать что-то посильнее? Покорите башню из пяти этажей с 9 персонажами и 27 заклинаниями, у каждого есть улучшение.

### About This Game

```
[h2]Бросайте краски. Смешивайте цвета. Применяйте заклинания.[/h2]
Spill — пошаговый рогалик за верстаком художника-алхимика, парящим в космической туманности. Каждый ход ваши кубики выбрасывают цвета в запас красок. Тратьте их на заклинания или смешивайте два цвета в новый: Красный и Синий дают Фиолетовый, Белый и Чёрный — Серый.

Неистраченная краска переходит на следующий ход, поэтому каждый бросок — это выбор: применить заклинание сейчас или накопить на что-то посильнее?

[h2]Пятнадцать боёв до вершины[/h2]
[list]
[*]Каждый забег — 15 боёв в 3 актах, с элитными врагами по пути и боссом в конце каждого акта.
[*]Смотрите следующий ход каждого врага, прежде чем действовать, и направляйте каждое заклинание туда, где оно важнее всего.
[*]После каждого боя берите бесплатную награду и заходите в лавку: новые кубики, перекраска граней, улучшения заклинаний и место для новых кубиков.
[*]Золотая краска приносит золото прямо в бою, а накопленное золото приносит проценты.
[/list]

[h2]Шесть красок, восемь смесей, 27 заклинаний[/h2]
Для начала — Огонь, Вода и Яд. Дальше — целебный Розовый, вампирский Багровый, заразная Гниль, леденящий Иней и многое другое. Ожог, Яд, Проклятие, Безмолвие, Озноб и Награда за голову складываются в комбинации, а у каждого заклинания есть более сильная форма [b]+[/b], которую можно открыть за забег.

[h2]Башня, которую нужно покорить[/h2]
[list]
[*][b]9 персонажей[/b] со своими кубиками и ОЗ. Их открывает Эссенция, которую приносит каждый забег.
[*][b]5 этажей,[/b] на каждом — новые враги и свой финальный босс. Проходите их, чтобы открыть Белую, Чёрную и Золотую краски.
[*][b]Кубики из Хранилища[/b] с уже смешанными цветами и медаль для каждого персонажа на каждом этаже.
[*][b]7 питомцев[/b] за достижения — маленькие существа из краски, у каждого своя помощь в бою и своя цена.
[*][b]Забеги по сиду,[/b] которыми можно поделиться с друзьями.
[*][b]29 достижений[/b] — от прохождения первого этажа до победы в целом забеге без единой потраченной Красной краски. Они открываются и в Steam.
[/list]

[h2]Играйте когда угодно[/h2]
[list]
[*]Чёткий пиксель-арт, чиптюн-музыка и звуки.
[*]Короткое интерактивное обучение от самодовольного финального босса башни.
[*]Забег сохраняется по ходу игры, интернет не нужен.
[*]Мышь, клавиатура или сенсорный экран, в окне любого размера — от полноэкранного до маленького.
[*]На English, Español, Português (Brasil), Русский и 简体中文.
[/list]
```

---

## 简体中文 (draft)

### Short description

掷出颜料骰子，调配颜色，施放法术——一款回合制 Roguelite。没用完的颜料会留到下一回合：现在施放，还是调出更强的颜色？带上 9 名角色和 27 个可升级的法术，攀登五层高塔。

### About This Game

```
[h2]掷出颜料，调配颜色，施放法术。[/h2]
Spill 是一款回合制 Roguelite，舞台是一张漂浮在宇宙星云中的炼金画师工作台。每回合，你的骰子会把颜色掷进颜料池。把它们用来施放法术，或把两种颜色调成新颜色：红加蓝得紫，白加黑得灰。

没用完的颜料会留到下一回合，所以每次掷骰都是一次抉择：现在施放，还是攒着调出更强的颜色？

[h2]十五场战斗，直达顶层[/h2]
[list]
[*]每次冒险共 15 场战斗，分为 3 幕，途中有精英敌人，每幕结尾都有首领。
[*]行动前看清每个敌人的下一步意图，把每个法术用在最关键的目标上。
[*]每场战斗后，领取一份免费奖励，再逛逛商店：新骰子、为骰子的面重涂、法术升级，以及更多骰子槽。
[*]金色颜料能在战斗中直接赚取金币，手上的金币还会生利息。
[/list]

[h2]六种颜料，八种调配色，27 个法术[/h2]
从火、水和中毒开始。之后还有治疗的粉、吸血的绯红、散播瘟疫的疫绿、冰冻敌人的霜，等等。灼烧、中毒、诅咒、沉默、寒冷和悬赏可以叠加成连招，而每个法术都有更强的 [b]+[/b] 形态，可在冒险中解锁。

[h2]一座等你攀登的高塔[/h2]
[list]
[*][b]9 名角色，[/b]各有自己的骰子和生命值，用每次冒险获得的精华解锁。
[*][b]5 层，[/b]每层都有新的敌人和专属的最终首领。通关后可解锁白、黑和金色颜料。
[*][b]宝库骰子[/b]能直接掷出调好的颜色；每名角色在每一层都能赢得一枚奖章。
[*][b]7 只宠物，[/b]通过成就获得：每只都是颜料小生物，在战斗中各有帮助，也各有代价。
[*][b]种子冒险，[/b]可以分享给朋友。
[*][b]29 项成就，[/b]从通关第一层，到一点红色颜料都不花就赢下整次冒险。在 Steam 上同样可以解锁。
[/list]

[h2]随时都能玩上一局[/h2]
[list]
[*]清晰的像素美术，以及芯片音乐风格的音乐与音效。
[*]简短的互动教程，由高塔中那位得意洋洋的最终首领亲自讲解。
[*]冒险进度随时保存，完全支持离线游玩。
[*]鼠标、键盘或触屏均可操作，窗口大小随意，从全屏到小窗口都行。
[*]支持 English、Español、Português (Brasil)、Русский 和 简体中文。
[/list]
```
