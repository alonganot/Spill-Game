# Translation glossary

The fixed translation of each game term, so every catalog in `src/i18n/catalogs/` uses the same words.
Change a term here first, then in every message that uses it. English is the source (`en.ts`).

**Status:** draft, for review. Native-speaker review is still planned before the Steam launch (Milestone 15).

## Rules for every language

- **Keep `Spill` as is.** It's the game's name, never translated.
- **Whole sentences.** Each message is a complete sentence with `{params}`. Reorder the params freely, but never drop or rename one: `catalogs.test.ts` checks that.
- **Plurals.** A `plural({...})` message needs every form the language uses: `one`/`many`/`other` in Spanish and Portuguese, `one`/`few`/`many`/`other` in Russian, only `other` in Chinese. The test checks this too.
- **Status names are capitalized** where English capitalizes them (Block, Poison, Burn…), so they read as game terms.
- **Colors are names, not adjectives.** Write them as standalone nouns (`Rojo`, `Красный`) and build sentences that need no agreement: es/pt "pintura de color {color}", ru "цвет «{color}»", not "pintura {color}".
- **Russian: names stay in the nominative.** `{name}` can be any enemy, so never decline it. Build the sentence around it: "{name}: получает {amount} урона", "Яд наносит {amount} урона ({name})".
- **Tone:** the guide (The Erasure) is a smug, theatrical villain who calls the player "painter". Keep the sneer, the short jabs, and the capitals for emphasis.
- **Gold amounts** are written with the `{coin}` mark where the unit goes, like English `+{amount}{coin}` or `{price}{coin} in shop`: the game draws the pixel coin there, and screen readers hear `gold.word`. Never write a gold unit (`g`, `o`, `з.`, `金`) after a number; keep `{coin}` in every message that has it (`catalogs.test.ts` checks the `{params}`, `{coin}` included). Where a sentence uses the word itself ("+20 gold", "Not enough gold"), translate the word.
- **Keep the symbols** (`→ × ÷ · ✦ ⚗ 🛡`) and emoji as they are.

## Core terms

| English | Español | Português (BR) | Русский | 简体中文 |
| --- | --- | --- | --- | --- |
| painter (how the guide calls you) | pintor | pintor | художник | 画师 |
| paint | pintura | tinta | краска | 颜料 |
| color | color | cor | цвет | 颜色 |
| Color pool | reserva de colores | reserva de cores | запас красок | 颜料池 |
| die / dice | dado / dados | dado / dados | кубик / кубики | 骰子 |
| face (of a die) | cara | face | грань | 面 |
| roll | tirar / tirada | rolar / rolagem | бросок | 掷骰 |
| Mixing bowl | cuenco de mezcla | tigela de mistura | чаша смешивания | 调色碗 |
| mix | mezclar / mezcla | misturar / mistura | смешать / смесь | 调配 |
| recipe | receta | receita | рецепт | 配方 |
| spell | hechizo | feitiço | заклинание | 法术 |
| cast / Cast (button) | lanzar / Lanzar | lançar / Lançar | применить / Применить | 施放 |
| Auto-cast | Lanzamiento automático | Lançamento automático | Автоприменение | 自动施放 |
| Spellbook | Grimorio | Grimório | Книга заклинаний | 法术书 |
| slot (spell socket) | hueco | espaço | ячейка | 槽位 |
| dice slot | ranura de dado | espaço de dado | слот для кубика | 骰子槽 |
| upgrade / `+` form | mejora / forma `+` | aprimoramento / forma `+` | улучшение / форма `+` | 升级 / `+`形态 |
| turn / End turn | turno / Terminar turno | turno / Encerrar turno | ход / Завершить ход | 回合 / 结束回合 |
| intent | intención | intenção | намерение | 意图 |
| target | objetivo | alvo | цель | 目标 |
| HP | PV | PV | ОЗ | 生命 |
| HP left (an enemy's, after the damage to come; Milestone 28, draft) | PV restantes | PV restantes | Останется ОЗ | 剩余生命 |
| defeated (an enemy) | derrotado | derrotado | повержен | 被击败 |
| damage | daño | dano | урон | 伤害 |
| Block | Bloqueo | Bloqueio | Защита | 格挡 |
| Poison | Veneno | Veneno | Яд | 中毒 |
| Burn | Quemadura | Queimadura | Ожог | 灼烧 |
| Rainbow (paint, Milestone 30: stands in for any base color) | Arcoíris | Arco-íris | Радужный | 彩虹 |
| Mythic (Rainbow's repaint rarity; Milestone 30, draft) | Mítica | Mítica | Мифическая | 神话 |
| Spillmaster (Milestone 30: a name, kept in English; draft) | Spillmaster | Spillmaster | Spillmaster | Spillmaster |
| Dirty (paint, Issue #36; the color name, masculine like the other colors) | Sucio | Sujo | Грязный | 污 |
| Stain (enemy intent: stains a die face Dirty) | Mancha | Mancha | Пятно | 污染 |
| Curse / Cursed | Maldición / Maldito | Maldição / Amaldiçoado | Проклятие / Проклят | 诅咒 / 被诅咒 |
| Silence / Silenced | Silencio / Silenciado | Silêncio / Silenciado | Безмолвие / Безмолвен | 沉默 / 被沉默 |
| Immune (to Silence) | Inmune | Imune | Невосприимчив | 免疫 |
| Chill / Chilled | Frío / Helado | Frio / Gelado | Озноб / Озябший | 寒冷 / 受寒 |
| Bounty | Botín | Prêmio | Награда за голову | 悬赏 |
| Bleed (Milestone 27, draft) | Sangrado | Sangramento | Кровотечение | 流血 |
| Ignite (Milestone 27, draft) | Ignición | Ignição | Воспламенение | 引燃 |
| Armor (Milestone 27, draft; your layer under Block) | Armadura | Armadura | Броня | 护甲 |
| Dodged (Evasion, Milestone 27, draft) | Esquivado | Esquivou | Уклонение | 闪避 |
| Ignored (Purity, Milestone 27, draft) | Ignorado | Ignorado | Не действует | 无视 |
| tick (of Poison or Burn) | tic | tique | тик | 跳 |
| Paint Mastery (Milestone 27, draft) | Maestría de pintura | Maestria de tinta | Мастерство красок | 颜料精通 |
| Mastery (short form: the counter, the popup, the run's 5 Mastery colors) | Maestría | Maestria | Мастерство | 精通 |
| Reroll (Luck's button, like the spell) | Relanzar | Rerrolar | Переброс | 重掷 |
| Power (Mastery stat, draft) | Poder | Poder | Сила | 力量 |
| Venom (Mastery stat, draft) | Ponzoña | Peçonha | Отрава | 毒液 |
| Purity (Mastery stat, draft) | Pureza | Pureza | Чистота | 纯净 |
| Malice (Mastery stat, draft) | Malicia | Malícia | Злоба | 恶意 |
| Fortune (Mastery stat, draft) | Fortuna | Fortuna | Фортуна | 财运 |
| Arcana (Mastery stat, draft) | Arcano | Arcano | Аркана | 奥秘 |
| Ward (Mastery stat, draft) | Resguardo | Proteção | Оберег | 守护 |
| Inferno (Mastery stat, draft) | Infierno | Inferno | Инферно | 炼狱 |
| Health (Mastery stat, draft) | Salud | Saúde | Здоровье | 体力 |
| Evasion (Mastery stat, draft) | Evasión | Evasão | Увёртливость | 闪避 |
| Vampirism (Mastery stat, draft) | Vampirismo | Vampirismo | Вампиризм | 吸血 |
| Contagion (Mastery stat, draft) | Contagio | Contágio | Зараза | 传染 |
| Winter (Mastery stat, draft) | Invierno | Inverno | Зима | 寒冬 |
| Control (Mastery stat, draft) | Control | Controle | Контроль | 控制 |
| Cleansing (Mastery stat, draft) | Limpieza | Limpeza | Омовение | 净洗 |
| Amp Power (Mastery stat, draft) | Potencia | Potência | Усиление | 增幅之力 |
| Overflow (Mastery stat, draft) | Desborde | Transbordo | Перелив | 满溢 |
| Backdraft (Mastery stat, draft) | Llamarada | Labareda | Обратная тяга | 回燃 |
| Luck (Mastery stat, draft) | Suerte | Sorte | Удача | 幸运 |
| Heal | Curar / curación | Curar / cura | Лечение | 治疗 |
| Cleanse | Purificar | Purificar | Очищение | 净化 |
| stack (of a status) | carga | acúmulo | заряд | 层 |
| gold | oro | ouro | золото | 金币 |
| interest | interés | juros | проценты | 利息 |
| Essence | Esencia | Essência | Эссенция | 精华 |
| Vault | Bóveda | Cofre | Хранилище | 宝库 |
| Chroma (cosmetic currency) | Croma | Croma | Хрома | 彩晶 |
| Store (mobile app: ways to get Chroma, and later purchases; not the run's Shop; draft) | Mercado | Mercado | Магазин | 商城 |
| Gems (bought currency, mobile app only; Milestone 31, draft) | Gemas | Gemas | самоцветы | 宝石 |
| Bundle (several currencies for one price; Milestone 31, draft) | Lote | Pacote | Набор | 礼包 |
| Redeem code (a gift code, on Apple's own page; Milestone 31, draft) | Canjear código | Resgatar código | Ввести код | 兑换代码 |
| Skin | Aspecto | Visual | Облик | 皮肤 |
| Wardrobe | Vestuario | Guarda-roupa | Гардероб | 衣橱 |
| Revive / Revived (Milestone 31, draft) | revivir / Has revivido | reviver / Reviveu | возродиться / Возрождение | 复活 |
| (Watch an) ad (Milestone 31, draft) | (Ver un) anuncio | (Ver um) anúncio | (Посмотреть) рекламу | （观看）广告 |
| Equip / Equipped | Equipar / Equipado | Equipar / Equipado | Надеть / Надето | 装备 / 已装备 |
| Convert (Essence → Chroma, Gems → Essence or Chroma) | Convertir | Converter | Обменять | 兑换 |
| Dice finish (worn by one kind of die) | acabado | acabamento | отделка | 饰面 |
| run (one playthrough) | partida | partida | забег | 冒险 |
| seed / seeded run | semilla / partida con semilla | semente / partida com semente | сид / забег по сиду | 种子 / 种子冒险 |
| fight | combate | combate | бой | 战斗 |
| Floor | Piso | Andar | Этаж | 层 |
| tower | torre | torre | башня | 高塔 |
| Act | Acto | Ato | Акт | 幕 |
| Elite | Élite | Elite | Элита | 精英 |
| Boss | Jefe | Chefe | Босс | 首领 |
| Reward | Recompensa | Recompensa | Награда | 奖励 |
| Shop | Tienda | Loja | Лавка | 商店 |
| Repaint | Repintar | Repintar | Перекрасить | 重涂 |
| Spotlight Repaint | Repintado destacado | Repintura em destaque | Перекраска дня | 特惠重涂 |
| Draft Repaint | Repintado a elegir | Repintura sorteada | Перекраска на выбор | 抽选重涂 |
| paint rarity: Primary / Cosmic / Secondary (badge, feminine to match "paint") | Primaria / Cósmica / Secundaria | Primária / Cósmica / Secundária | Основная / Космическая / Смешанная | 原色 / 宇宙色 / 调和色 |
| (Free) {color} paint (reward) | Pintura gratis: {color} | Tinta grátis: {color} | Бесплатная краска: «{color}» | 免费{color}色颜料 |
| Spotlight Upgrade | Mejora destacada | Aprimoramento em destaque | Улучшение дня | 特惠升级 |
| Draft Upgrade | Mejora a elegir | Aprimoramento sorteado | Улучшение на выбор | 抽选升级 |
| Targeted Upgrade | Mejora dirigida | Aprimoramento direcionado | Точное улучшение | 指定升级 |
| character | personaje | personagem | персонаж | 角色 |
| Starter / Tier | Inicial / Nivel | Inicial / Nível | Стартовый / Уровень | 初始 / 阶 |
| medal | medalla | medalha | медаль | 奖章 |
| achievement | logro | conquista | достижение | 成就 |
| Achievement unlocked! | ¡Logro desbloqueado! | Conquista desbloqueada! | Достижение получено! | 成就已解锁！ |
| Journal / Alchemist's Journal (Milestone 21; a different word from the Spellbook and the Daily) | Bitácora / Bitácora del alquimista ("Diario" is the Daily) | Caderno / Caderno do alquimista ("Diário" is the Daily) | Дневник / Дневник алхимика | 手记 / 炼金师手记 |
| Bestiary (Journal tab; its Spellbook tab uses the Spellbook's word) | Bestiario | Bestiário | Бестиарий | 怪物图鉴 |
| met (an enemy, Journal) | visto / Encuentros (count) | visto / Encontros (count) | встречен / Встреч (count) | 遇见 |
| Career (Journal tab) | Trayectoria | Carreira | Карьера | 生涯 |
| win rate | % de victorias | % de vitórias | % побед | 胜率 |
| Extreme (achievement tag) | Extremo | Extrema | Экстрим | 极限 |
| Completion | Progreso | Progresso | Прогресс | 完成度 |
| pet (Milestone 17) | mascota | mascote | питомец | 宠物 |
| No pet | Sin mascota | Sem mascote | Без питомца | 不带宠物 |
| Effect / Drawback (a pet's) | Efecto / Desventaja | Efeito / Desvantagem | Эффект / Недостаток | 效果 / 代价 |
| pet kinds: Passive / Every turn / Fed / Tap | Pasiva / Cada turno / Se alimenta / Activa | Passivo / Todo turno / Alimentado / Ativo | Пассивный / Каждый ход / Кормление / Активный | 被动 / 每回合 / 喂养 / 主动 |
| Victory / Defeat (run card badge, Milestone 19) | Victoria / Derrota | Vitória / Derrota | Победа / Поражение | 胜利 / 战败 |
| Endless / Endless Mode (Milestone 20) | Infinito / modo Infinito | Infinito / modo Infinito | бесконечный режим | 无尽模式 |
| New best / best (Endless fight) | Nuevo récord / récord | Novo recorde / recorde | Новый рекорд / рекорд | 新纪录 / 最佳纪录 |
| Claim & Finish / Continue to Endless (the final Boss's popup) | Cobrar y terminar / Seguir en Infinito | Receber e encerrar / Continuar no Infinito | Забрать и завершить / В бесконечный режим | 领取并结束 / 进入无尽模式 |
| End run (Endless only; not Abandon run) | Terminar partida | Encerrar partida | Завершить забег | 结束冒险 |
| Campaign (New run's other choice, Milestone 20) | Campaña | Campanha | Кампания | 战役 |
| Daily Challenge / Daily (tag) | Desafío diario / Diario | Desafio diário / Diário | Испытание дня / Испытание | 每日挑战 / 每日 |
| Dailies cleared | Desafíos diarios superados | Desafios diários vencidos | Пройдено испытаний дня | 每日挑战通关次数 |
| cleared (a day) | superado | vencido | пройдено | 通关 |
| Thin Canvas / Ink Storm | Lienzo fino / Tormenta de tinta | Tela fina / Tempestade de tinta | Тонкий холст / Чернильная буря | 薄画布 / 墨水风暴 |
| Boom Town / Head Start | Fiebre del oro / Ventaja inicial | Corrida do ouro / Vantagem inicial | Золотая лихорадка / Фора | 淘金热 / 抢先起步 |
| Brittle / Thick Paint | Frágiles / Pintura espesa | Frágeis / Tinta grossa | Хрупкость / Густая краска | 脆弱 / 厚涂 |
| Wildfire / Small Palette | Incendio / Paleta pequeña | Incêndio / Paleta pequena | Лесной пожар / Малая палитра | 野火 / 小调色板 |
| Final dice (run card) | Dados finales | Dados finais | Итоговые кубики | 最终骰子 |
| Share run (Run End button and its dialog) | Compartir partida | Compartilhar partida | Поделиться забегом | 分享冒险 |
| Save image / Copy image (Share dialog; "image" is the picture of the run card) | Guardar imagen / Copiar imagen | Salvar imagem / Copiar imagem | Сохранить изображение / Копировать изображение | 保存图片 / 复制图片 |
| tutorial | tutorial | tutorial | обучение | 教程 |
| Tertiary (color, Milestone 18; feminine to match "paint") | Terciaria | Terciária | Третичная | 三次色 |
| Brush (Milestone 22, a run's passive item) | Pincel | Pincel | Кисть | 画笔 |
| Mystery Event (the map's name for it, short) | Misterio | Mistério | Тайна | 神秘事件 |
| step (of a run) | paso | etapa | шаг | 步 |
| Base paints (the Journal's paint group, Milestone 18; Secondary paints use the rarity badge's word) | Pinturas base | Tintas base | Базовые краски | 基础颜料 |
| Arena (Arena 1: Floors 1–5, Arena 2: Floors 6–10) | Arena | Arena | Арена | 竞技场 |
| Flame-forged (medal, feminine like "medal") | Forjada en llamas | Forjada no fogo | Закалённая в пламени | 炎铸 |
| Slow / Slowed | Lentitud / Ralentizado | Lentidão / Lento | Замедление / Замедлен | 迟缓 / 被迟缓 |
| Scare / Scared | Susto / Asustado | Susto / Assustado | Испуг / Напуган | 惊吓 / 受惊 |
| Confuse / Confused | Confusión / Confundido | Confusão / Confuso | Смятение / В смятении | 混乱 / 陷入混乱 |
| Amped | Potenciado | Potencializado | Усилен | 增幅 |
| Spikes (yours) | Púas | Espinhos | Шипы | 尖刺 |
| Scapegoat (the mark) | Chivo expiatorio | Bode expiatório | Козёл отпущения | 替罪羊 |
| Drag (enemy intent: you roll a die fewer) | Lastre | Arrasto | Путы | 拖累 |
| Hide / Hidden (enemy intent and status) | Esconderse / Oculto | Esconder-se / Escondido | Укрыться / Скрыт | 隐匿 / 隐匿中 |
| Scramble (enemy intent: changes your drops) | Revoltijo | Embaralhar | Мешанина | 搅乱 |
| Thorns (an enemy's, and your Paint Mastery stat; not the same word as your Spikes) | Espinas | Farpas | Колючки | 荆棘 |

## Colors

| English | Español | Português (BR) | Русский | 简体中文 |
| --- | --- | --- | --- | --- |
| Red | Rojo | Vermelho | Красный | 红 |
| Blue | Azul | Azul | Синий | 蓝 |
| Green | Verde | Verde | Зелёный | 绿 |
| Purple | Morado | Roxo | Фиолетовый | 紫 |
| Cyan | Cian | Ciano | Бирюзовый | 青 |
| Orange | Naranja | Laranja | Оранжевый | 橙 |
| White | Blanco | Branco | Белый | 白 |
| Black | Negro | Preto | Чёрный | 黑 |
| Gold | Dorado | Dourado | Золотой | 金 |
| Pink | Rosa | Rosa | Розовый | 粉 |
| Grey | Gris | Cinza | Серый | 灰 |
| Crimson | Carmesí | Carmesim | Багровый | 绯红 |
| Blight | Tizón | Praga | Гниль | 疫绿 |
| Frost | Escarcha | Geada | Иней | 霜 |
| Navy (Milestone 18) | Marino | Marinho | Тёмно-синий | 藏青 |
| Jade (Milestone 23; zh not 翡翠, the Cosmic Emerald medal's word) | Jade | Jade | Нефритовый | 玉 |
| Yellow | Amarillo | Amarelo | Жёлтый | 黄 |
| Teal | Verde azulado | Verde-azulado | Тёмно-бирюзовый | 碧 |
| Amber | Ámbar | Âmbar | Янтарный | 琥珀 |
| Violet | Violeta | Violeta | Лиловый | 堇 |
| Silver (the paint; the medal tier stays as below) | Plateado | Prateado | Серебристый | 银 |

## Medals

| English | Español | Português (BR) | Русский | 简体中文 |
| --- | --- | --- | --- | --- |
| Bronze | Bronce | Bronze | Бронзовая | 青铜 |
| Silver | Plata | Prata | Серебряная | 白银 |
| Gold | Oro | Ouro | Золотая | 黄金 |
| Cosmic Emerald | Esmeralda cósmica | Esmeralda cósmica | Космический изумруд | 宇宙翡翠 |
| Prismatic | Prismática | Prismática | Призматическая | 棱彩 |

The Silver **paint** (Milestone 18) is a different word from the Silver **medal** in every language but English, the way Gold paint (*Dorado*) differs from the Gold medal (*Oro*).

## Names

Spell, enemy, die, and character names are translated (they're descriptive, like "Tidal Wall" or "Puddle Slime"), using the terms above. The guide, **The Erasure**, is: es *El Borrón*, pt *O Apagão*, ru *Стиратель*, zh *抹除者*. **The Blot** (a different boss): es *La Mancha*, pt *A Mancha*, ru *Клякса*, zh *墨渍*.

Pet names (placeholders until their sprites, Milestone 17): **Scrape** es *Raspón*, pt *Raspa*, ru *Скребок*, zh *刮刮*; **Quill** *Pluma*, *Pena*, *Перо*, *羽笔*; **Hum** *Zumbido*, *Zumbido*, *Гудок*, *嗡嗡*; **Smear** *Untón*, *Lambuzo*, *Мазок*, *涂涂* (not es *Borrón*, the guide, or pt *Borrão*, Grand Smudge); **Cinder** *Ceniza*, *Brasa*, *Уголёк*, *余烬*; **Gilt** *Oropel*, *Ouropel*, *Позолота*, *镀金*; **Prism Beetle** *Escarabajo prisma*, *Besouro-prisma*, *Призменный жук*, *棱彩甲虫*.

Some names were changed so they don't clash with a term or another name in the same language:
- **Grand Smudge:** es *Gran Tiznón*, not *Borrón*, which is the guide.
- **Ink Blob:** pt *Bolha de tinta*, ru *Чернильный ком* and zh *墨团*, not the Blot's word.
- **Venom (character):** es *Ponzoña*, pt *Peçonha*, ru *Отравитель*, not the Poison status.
- **Purify (spell):** ru *Чистота* and zh *净化术*, not the Cleanse status.
- **Hex:** pt *Mau-olhado*, not *Maldição* (Curse).
- **Cleanse Die** (Milestone 23): es *Limpiar dado*, pt *Limpar dado*, ru *Очищение кубика* (the die is *кубик*, as everywhere), zh *洗骰* (not 净, the Cleanse status and Purify's 净化术).
- **Dice finishes** (Milestone 24): **Arcane Crystal** es *Cristal arcano*, pt *Cristal arcano*, ru *Тайный кристалл*, zh *奥术水晶*; **Wood** *Madera*, *Madeira*, *Дерево*, *木纹*; **Carved Stone** *Piedra tallada*, *Pedra entalhada*, *Резной камень*, *雕石*; **Gilded Gold** *Oro bruñido*, *Ouro polido*, *Сусальное золото*, *鎏金* (not ru *Позолота* or zh *镀金*, the pet Gilt).

## Mystery Event figures (Milestone 25)

The figures say the events' lines, so write speech, not narration: two short sentences or so, no numbers (the cards show them), and choices as the player's short reply. A figure speaks to the player as *tú*, *você*, *ты* (like the guide, unlike the rest of the Russian UI), or *你*. Never give the player a gender (no past-tense *ты был*, no *cansado*).

| English | Español | Português (BR) | Русский | 简体中文 | Voice |
| --- | --- | --- | --- | --- | --- |
| Old Master | Viejo Maestro | Velho Mestre | Старый Мастер | 老画师 | A kind, forgetful teacher (he) |
| Water Spirit | Espíritu del agua | Espírito da água | Дух воды | 水之精灵 | Calm, a little teasing (no gender: ru *Дух* is masculine, so avoid past-tense verbs) |
| Ink Sprite (not the Ink Blob's word) | Duendecillo de tinta | Duende de tinta | Чернильный чертёнок | 墨水精 | Messy and eager |
| Imp | Diablillo | Diabrete | Бес | 小鬼 | A sly gambler |
| Peddler | Buhonero | Mascate | Торговец | 小贩 | A fast salesman |
| Star | Estrella | Estrela | Звезда | 星星 | Grand and clumsy |
| Spillmaster (a name, kept in English) | Spillmaster | Spillmaster | Spillmaster | Spillmaster | A showman who spills everything (he) |
