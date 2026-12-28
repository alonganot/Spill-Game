# Spill — Steam store page

The text for the store page, ready to paste into Steamworks (Store Page Admin). English is the source; **the es, pt-BR, ru, and zh-Hans versions are drafts for your review**, written from `docs/i18n-glossary.md`. A native-speaker pass before launch is still planned, at least for Chinese and Russian.

- **Short description:** the line under the capsule. Steam allows 300 characters. `scripts/steam-assets.test.ts` checks every language.
- **About This Game:** Steam BBCode (`[h2]`, `[list]`, `[*]`, `[b]`). Paste it as is.
- Every claim must stay true. Update this page when it changes, for example when a feature lands or a count changes.
- Fact check (December 2026): 10 characters, 10 Floors in 2 Arenas, 27 steps a run in 3 acts of 9 on a branching map seen whole from each act's start (fights, elites, 14 Mystery Events, rests, and a boss), a free reward and a shop after every won fight, 12 Brushes (from elites, bosses, the shop, and events), 6 paints and 15 mixes (10 Secondary, 5 two-step Tertiary), plus Rainbow, a rare paint that stands in for any of the 6 (opened by clearing Floor 10), 44 spells each with a `+` form, Paint Mastery (leftover paint after a won fight levels up a stat for the rest of the run; 21 stats, one a color, and each run draws the 5 colors that count; not in the tutorial), 48 enemies (elites and bosses included), 6 vault dice, 10 pets, 60 skins (3 for each character and pet) and 4 dice finishes bought with Chroma (a cosmetic-only currency every run earns), 50 Floor medals (Arena 1) that Arena 2 Flame-forges (50 more), 55 achievements (none hidden), the Alchemist's Journal (achievements, bestiary, spellbook, career stats), Endless Mode after a won run, a Daily Challenge (worked out offline from the local date, 8 modifiers, no leaderboard), 5 languages, fully offline.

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
- Steam Achievements: tick it once the 55 achievements are created and published in Steamworks (`docs/steam/achievements.md`).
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

Roll paint dice, mix colors, and cast spells in a turn-based roguelite. Unused paint carries over, so every roll asks: cast now, or mix something bigger? Climb a ten-Floor tower with 10 characters and 44 spells, each with an upgrade.

### About This Game

```
[h2]Roll paint. Mix colors. Cast spells.[/h2]
Spill is a turn-based roguelite played at an alchemist-painter's workbench, floating in a cosmic nebula. Each turn, your dice roll colors into your Color Pool. Spend them on spells, or mix two into something new: Red and Blue make Purple, White and Black make Grey.

Paint you don't use carries over to the next turn, so every roll is a choice: cast now, or save up for something bigger?

[h2]Choose your path to the top[/h2]
[list]
[*]Each run climbs 3 acts on a branching map you see whole from the start: fights, tougher elites, Mystery Events, and rests, with a boss at the top of every act.
[*]Read every enemy's next move before you act, and aim each spell where it counts.
[*]After each won fight, take a free reward, then shop: new dice, repaints for your dice faces, spell upgrades, room for more dice, and a Brush.
[*][b]12 Brushes[/b] that help for the whole run, from elites, bosses, the shop, and Mystery Events.
[*][b]Paint Mastery:[/b] paint left over after a won fight makes you stronger for the rest of the run. Each run draws 5 of the 21 colors, and each has its own bonus: Red adds damage, Blue gives Armor, Violet gives free rerolls.
[*]Gold paint earns gold mid-fight, and the gold you hold earns interest.
[/list]

[h2]Six paints, fifteen mixes, 44 spells[/h2]
Fire, Water, and Poison to start. Then healing Pink, vampiric Crimson, plague-spreading Blight, chilling Frost, and more. Higher Floors open two-step mixes too: mix Orange with White, and you get Yellow. Burn, Poison, Curse, Silence, Chill, Slow, Bleed, Ignite, and Bounty all stack up into combos, and every spell has a stronger [b]+[/b] form to unlock during a run.

[h2]A tower to climb[/h2]
[list]
[*][b]10 characters,[/b] each with their own dice and HP, unlocked with the Essence every run earns.
[*][b]10 Floors in two Arenas,[/b] each with new enemies and its own final boss. Clear them to unlock White, Black, and Gold paint, five two-step mixes, and, at the very top, Rainbow, which stands in for any of the six paints. In the second Arena, enemies hide, scramble your paint, and turn your spells back on you.
[*][b]Vault dice[/b] that roll pre-mixed colors, and a medal for every character on every Floor of the first Arena, Flame-forged in the second.
[*][b]10 pets[/b] to earn through achievements, each a small paint creature with its own help in a fight, and its own price.
[*][b]Skins and dice finishes:[/b] every run also earns Chroma, for 60 skins (three for each character and pet) and four finishes for your dice, Wood and Gilded Gold among them. They change only the look.
[*][b]Endless Mode:[/b] win a run, then keep climbing to see how deep your build can go.
[*][b]A Daily Challenge:[/b] one set character, Floor, and twist each day, and a count of every one you clear.
[*][b]Seeded runs[/b] to share with friends.
[*][b]55 achievements,[/b] from clearing your first Floor to winning a whole run without spending a single Red paint. They unlock on Steam too.
[*][b]The Alchemist's Journal:[/b] your achievements, every enemy you've met, every spell and mix you've used, and your record with each character.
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

Tira dados de pintura, mezcla colores y lanza hechizos en un roguelite por turnos. La pintura que no usas se guarda para el siguiente turno: ¿lanzar ya o mezclar algo más grande? Sube una torre de diez pisos con 10 personajes y 44 hechizos, cada uno con su mejora.

### About This Game

```
[h2]Tira pintura. Mezcla colores. Lanza hechizos.[/h2]
Spill es un roguelite por turnos que se juega en el banco de trabajo de un pintor alquimista, flotando en una nebulosa cósmica. Cada turno, tus dados tiran colores a tu reserva de colores. Gástalos en hechizos o mezcla dos para crear uno nuevo: Rojo y Azul dan Morado; Blanco y Negro dan Gris.

La pintura que no usas se guarda para el siguiente turno, así que cada tirada es una decisión: ¿lanzar ya o ahorrar para algo más grande?

[h2]Elige tu camino hasta la cima[/h2]
[list]
[*]Cada partida sube 3 actos por un mapa ramificado que ves entero desde el principio: combates, élites más duros, misterios y descansos, con un jefe en lo alto de cada acto.
[*]Mira la próxima jugada de cada enemigo antes de actuar y apunta cada hechizo donde más importa.
[*]Tras cada combate ganado, elige una recompensa gratis y pasa por la tienda: dados nuevos, repintados para las caras de tus dados, mejoras de hechizos, espacio para más dados y un pincel.
[*][b]12 pinceles[/b] que te ayudan toda la partida, de élites, jefes, la tienda y los misterios.
[*][b]Maestría de pintura:[/b] la pintura que te sobra al ganar un combate te hace más fuerte el resto de la partida. En cada partida cuentan 5 de los 21 colores, cada uno con su propia ventaja: Rojo suma daño, Azul da Armadura y Violeta da relanzamientos gratis.
[*]La pintura de color Dorado da oro en pleno combate, y el oro que guardas genera interés.
[/list]

[h2]Seis pinturas, quince mezclas, 44 hechizos[/h2]
Fuego, Agua y Veneno para empezar. Después, el Rosa que cura, el Carmesí vampírico, el Tizón que esparce plagas, la Escarcha que hiela y mucho más. Los pisos más altos abren también mezclas de dos pasos: mezcla Naranja con Blanco y obtienes Amarillo. Quemadura, Veneno, Maldición, Silencio, Frío, Lentitud, Sangrado, Ignición y Botín se acumulan en combos, y cada hechizo tiene una forma [b]+[/b] más fuerte que desbloquear durante la partida.

[h2]Una torre que escalar[/h2]
[list]
[*][b]10 personajes,[/b] cada uno con sus propios dados y PV, que se desbloquean con la Esencia que gana cada partida.
[*][b]10 pisos en dos Arenas,[/b] cada uno con enemigos nuevos y su propio jefe final. Supéralos para desbloquear las pinturas Blanco, Negro y Dorado, cinco mezclas de dos pasos y, en lo más alto, Arcoíris, que sustituye a cualquiera de las seis pinturas. En la segunda Arena, los enemigos se esconden, revuelven tu pintura y te devuelven tus hechizos.
[*][b]Dados de la Bóveda[/b] que tiran colores ya mezclados, y una medalla para cada personaje en cada piso de la primera Arena, Forjada en llamas en la segunda.
[*][b]10 mascotas[/b] que se ganan con logros: pequeñas criaturas de pintura, cada una con su propia ayuda en combate y su propio precio.
[*][b]Aspectos y acabados de dados:[/b] cada partida también da Croma, para 60 aspectos (tres por personaje y por mascota) y cuatro acabados para tus dados, como Madera y Oro bruñido. Solo cambian la apariencia.
[*][b]Modo Infinito:[/b] gana una partida y sigue subiendo para ver hasta dónde llega tu equipo.
[*][b]Desafío diario:[/b] cada día, un personaje, un piso y un giro fijos, y un contador de todos los que superes.
[*][b]Partidas con semilla[/b] para compartir con amigos.
[*][b]55 logros,[/b] desde superar tu primer piso hasta ganar una partida entera sin gastar ni una pintura Rojo. También se desbloquean en Steam.
[*][b]La Bitácora del alquimista:[/b] tus logros, cada enemigo que has visto, cada hechizo y mezcla que has usado, y tu historial con cada personaje.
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

Role dados de tinta, misture cores e lance feitiços num roguelite por turnos. A tinta que sobra fica para o próximo turno: lançar agora ou misturar algo maior? Suba uma torre de dez andares com 10 personagens e 44 feitiços, cada um com seu aprimoramento.

### About This Game

```
[h2]Role tinta. Misture cores. Lance feitiços.[/h2]
Spill é um roguelite por turnos jogado na bancada de um pintor alquimista, flutuando numa nebulosa cósmica. A cada turno, seus dados rolam cores para a sua reserva de cores. Gaste-as em feitiços ou misture duas para criar uma nova: Vermelho e Azul fazem Roxo; Branco e Preto fazem Cinza.

A tinta que você não usa fica para o próximo turno, então cada rolagem é uma escolha: lançar agora ou guardar para algo maior?

[h2]Escolha seu caminho até o topo[/h2]
[list]
[*]Cada partida sobe 3 atos por um mapa ramificado que você vê inteiro desde o início: combates, elites mais duras, mistérios e descansos, com um chefe no alto de cada ato.
[*]Veja a próxima jogada de cada inimigo antes de agir e mire cada feitiço onde ele mais importa.
[*]Depois de cada combate vencido, pegue uma recompensa grátis e passe na loja: dados novos, repinturas para as faces dos seus dados, aprimoramentos de feitiços, espaço para mais dados e um pincel.
[*][b]12 pincéis[/b] que ajudam a partida inteira, vindos de elites, chefes, da loja e dos mistérios.
[*][b]Maestria de tinta:[/b] a tinta que sobra ao vencer um combate deixa você mais forte pelo resto da partida. Em cada partida valem 5 das 21 cores, cada uma com seu próprio bônus: Vermelho aumenta o dano, Azul dá Armadura e Violeta dá rerrolagens grátis.
[*]A tinta Dourado rende ouro no meio do combate, e o ouro que você guarda rende juros.
[/list]

[h2]Seis tintas, quinze misturas, 44 feitiços[/h2]
Fogo, Água e Veneno para começar. Depois, o Rosa que cura, o Carmesim vampírico, a Praga que espalha doenças, a Geada que congela e muito mais. Os andares mais altos também liberam misturas de dois passos: misture Laranja com Branco e você tem Amarelo. Queimadura, Veneno, Maldição, Silêncio, Frio, Lentidão, Sangramento, Ignição e Prêmio se acumulam em combos, e cada feitiço tem uma forma [b]+[/b] mais forte para liberar durante a partida.

[h2]Uma torre para escalar[/h2]
[list]
[*][b]10 personagens,[/b] cada um com seus próprios dados e PV, liberados com a Essência que cada partida rende.
[*][b]10 andares em duas Arenas,[/b] cada um com inimigos novos e seu próprio chefe final. Vença-os para liberar as tintas Branco, Preto e Dourado, cinco misturas de dois passos e, lá no topo, Arco-íris, que substitui qualquer uma das seis tintas. Na segunda Arena, os inimigos se escondem, embaralham sua tinta e devolvem seus feitiços contra você.
[*][b]Dados do Cofre[/b] que rolam cores já misturadas, e uma medalha para cada personagem em cada andar da primeira Arena, Forjada no fogo na segunda.
[*][b]10 mascotes[/b] liberados por conquistas: pequenas criaturas de tinta, cada uma com sua própria ajuda em combate e seu próprio preço.
[*][b]Visuais e acabamentos de dados:[/b] cada partida também rende Croma, para 60 visuais (três para cada personagem e mascote) e quatro acabamentos para seus dados, como Madeira e Ouro polido. Eles só mudam a aparência.
[*][b]Modo Infinito:[/b] vença uma partida e continue subindo para ver até onde você chega.
[*][b]Desafio diário:[/b] a cada dia, um personagem, um andar e uma reviravolta definidos, e um contador de todos os que você vencer.
[*][b]Partidas com semente[/b] para compartilhar com os amigos.
[*][b]55 conquistas,[/b] de vencer seu primeiro andar a ganhar uma partida inteira sem gastar nenhuma tinta Vermelho. Elas também são liberadas na Steam.
[*][b]O Caderno do alquimista:[/b] suas conquistas, cada inimigo que você encontrou, cada feitiço e mistura que usou, e seu histórico com cada personagem.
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

Бросайте кубики с красками, смешивайте цвета и применяйте заклинания в пошаговом рогалике. Неистраченная краска переходит на следующий ход: применить сейчас или смешать что-то посильнее? Покорите башню из десяти этажей с 10 персонажами и 44 заклинаниями, у каждого есть улучшение.

### About This Game

```
[h2]Бросайте краски. Смешивайте цвета. Применяйте заклинания.[/h2]
Spill — пошаговый рогалик за верстаком художника-алхимика, парящим в космической туманности. Каждый ход ваши кубики выбрасывают цвета в запас красок. Тратьте их на заклинания или смешивайте два цвета в новый: Красный и Синий дают Фиолетовый, Белый и Чёрный — Серый.

Неистраченная краска переходит на следующий ход, поэтому каждый бросок — это выбор: применить заклинание сейчас или накопить на что-то посильнее?

[h2]Выберите путь к вершине[/h2]
[list]
[*]Каждый забег — 3 акта на ветвящейся карте, которую видно целиком с самого начала: бои, элита посильнее, тайны и привалы, а на вершине каждого акта — босс.
[*]Смотрите следующий ход каждого врага, прежде чем действовать, и направляйте каждое заклинание туда, где оно важнее всего.
[*]После каждого выигранного боя берите бесплатную награду и заходите в лавку: новые кубики, перекраска граней, улучшения заклинаний, место для новых кубиков и кисть.
[*][b]12 кистей[/b], которые помогают весь забег: от элиты, боссов, из лавки и тайн.
[*][b]Мастерство красок:[/b] краска, оставшаяся после выигранного боя, усиливает вас до конца забега. В каждом забеге работают 5 из 21 цвета, и у каждого свой бонус: Красный добавляет урон, Синий даёт Броню, Лиловый — бесплатные перебросы.
[*]Золотая краска приносит золото прямо в бою, а накопленное золото приносит проценты.
[/list]

[h2]Шесть красок, пятнадцать смесей, 44 заклинания[/h2]
Для начала — Огонь, Вода и Яд. Дальше — целебный Розовый, вампирский Багровый, заразная Гниль, леденящий Иней и многое другое. На верхних этажах открываются и двухшаговые смеси: смешайте Оранжевый с Белым — получится Жёлтый. Ожог, Яд, Проклятие, Безмолвие, Озноб, Замедление, Кровотечение, Воспламенение и Награда за голову складываются в комбинации, а у каждого заклинания есть более сильная форма [b]+[/b], которую можно открыть за забег.

[h2]Башня, которую нужно покорить[/h2]
[list]
[*][b]10 персонажей[/b] со своими кубиками и ОЗ. Их открывает Эссенция, которую приносит каждый забег.
[*][b]10 этажей на двух Аренах,[/b] на каждом — новые враги и свой финальный босс. Проходите их, чтобы открыть Белую, Чёрную и Золотую краски, пять двухшаговых смесей, а на самой вершине — Радужную, которая заменяет любую из шести красок. На второй Арене враги прячутся, перемешивают ваши краски и обращают ваши заклинания против вас.
[*][b]Кубики из Хранилища[/b] с уже смешанными цветами и медаль для каждого персонажа на каждом этаже первой Арены — на второй она становится Закалённой в пламени.
[*][b]10 питомцев[/b] за достижения — маленькие существа из краски, у каждого своя помощь в бою и своя цена.
[*][b]Облики и отделка кубиков:[/b] каждый забег приносит и хрому — на 60 обликов (по три для каждого персонажа и питомца) и четыре отделки для кубиков, среди них Дерево и Сусальное золото. Они меняют только внешний вид.
[*][b]Бесконечный режим:[/b] выиграйте забег и продолжайте, чтобы узнать, как далеко вы зайдёте.
[*][b]Испытание дня:[/b] каждый день — заданные персонаж, этаж и особое условие, а ещё счётчик всех пройденных испытаний.
[*][b]Забеги по сиду,[/b] которыми можно поделиться с друзьями.
[*][b]55 достижений[/b] — от прохождения первого этажа до победы в целом забеге без единой потраченной Красной краски. Они открываются и в Steam.
[*][b]Дневник алхимика:[/b] ваши достижения, все встреченные враги, все использованные заклинания и смеси и ваши результаты за каждого персонажа.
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

掷出颜料骰子，调配颜色，施放法术——一款回合制 Roguelite。没用完的颜料会留到下一回合：现在施放，还是调出更强的颜色？带上 10 名角色和 44 个可升级的法术，攀登十层高塔。

### About This Game

```
[h2]掷出颜料，调配颜色，施放法术。[/h2]
Spill 是一款回合制 Roguelite，舞台是一张漂浮在宇宙星云中的炼金画师工作台。每回合，你的骰子会把颜色掷进颜料池。把它们用来施放法术，或把两种颜色调成新颜色：红加蓝得紫，白加黑得灰。

没用完的颜料会留到下一回合，所以每次掷骰都是一次抉择：现在施放，还是攒着调出更强的颜色？

[h2]自选路线，直达顶层[/h2]
[list]
[*]每次冒险分为 3 幕，在一开始就能看清全貌的分支地图上前进：战斗、更强的精英、神秘事件和休息点，每幕顶端都有首领。
[*]行动前看清每个敌人的下一步意图，把每个法术用在最关键的目标上。
[*]每赢一场战斗，领取一份免费奖励，再逛逛商店：新骰子、为骰子的面重涂、法术升级、更多骰子槽，以及一支画笔。
[*][b]12 支画笔，[/b]整场冒险都有帮助，可从精英、首领、商店和神秘事件中获得。
[*][b]颜料精通：[/b]战斗胜利后剩下的颜料会让你在本次冒险中变得更强。每次冒险从 21 种颜色中抽取 5 种，各有专属加成：红色增加伤害，蓝色提供护甲，堇色提供免费重掷。
[*]金色颜料能在战斗中直接赚取金币，手上的金币还会生利息。
[/list]

[h2]六种颜料，十五种调配色，44 个法术[/h2]
从火、水和中毒开始。之后还有治疗的粉、吸血的绯红、散播瘟疫的疫绿、冰冻敌人的霜，等等。更高的楼层还会开放两步调配：橙加白得黄。灼烧、中毒、诅咒、沉默、寒冷、迟缓、流血、引燃和悬赏可以叠加成连招，而每个法术都有更强的 [b]+[/b] 形态，可在冒险中解锁。

[h2]一座等你攀登的高塔[/h2]
[list]
[*][b]10 名角色，[/b]各有自己的骰子和生命值，用每次冒险获得的精华解锁。
[*][b]两座竞技场共 10 层，[/b]每层都有新的敌人和专属的最终首领。通关后可解锁白、黑和金色颜料、五种两步调配色，以及登顶后的彩虹颜料，它可以代替六种颜料中的任意一种。在第二座竞技场，敌人会隐匿、搅乱你的颜料，还会把你的法术反弹回来。
[*][b]宝库骰子[/b]能直接掷出调好的颜色；每名角色在第一座竞技场的每一层都能赢得一枚奖章，并在第二座竞技场将其升为炎铸。
[*][b]10 只宠物，[/b]通过成就获得：每只都是颜料小生物，在战斗中各有帮助，也各有代价。
[*][b]皮肤与骰子饰面：[/b]每次冒险还会获得彩晶，可购买60款皮肤（每名角色和每只宠物各三款）和四种骰子饰面，如木纹与鎏金。它们只改变外观。
[*][b]无尽模式：[/b]赢下一次冒险后继续前进，看看你能走多远。
[*][b]每日挑战：[/b]每天一个固定的角色、楼层和特殊规则，还会记录你通关的总次数。
[*][b]种子冒险，[/b]可以分享给朋友。
[*][b]55 项成就，[/b]从通关第一层，到一点红色颜料都不花就赢下整次冒险。在 Steam 上同样可以解锁。
[*][b]炼金师手记：[/b]记录你的成就、遇见过的每个敌人、用过的每个法术和调配，以及每名角色的战绩。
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
