# Журнал решений (ADR-lite)

Append-only. Новые записи — **сверху** (после шаблона). Id: `D-001`… монотонно.

## D-153 · 2026-12-16 · Мифик: стойка обычного, сет богаче, свечение стихии
- **Status:** Accepted
- **Area:** content
- **SSOT:** docs/FULL-SPEC.md § визуальный стандарт
- **Owner:** Andrew
- **Related:** breeding pairs confirmed in chat 2026-12-16

### Context
Пробные мифики рисовались как те же домашние коты или с чужой стойкой. Нужно правило, чем мифик отличается от обычного портрета.

### Decision
Вид берётся от пары скрещивания. 8 ранг: огонь+огонь — пума, ветер+ветер — дымчатый леопард, вода+вода — снежный барс. 9 ранг: огонь+ветер — тигр, вода+ветер — чёрная пантера (запасной вид — рысь), вода+огонь — белый лев. Стойка, оружие в руках и слоты брони совпадают с обычным котом того же класса. Сет другого цвета и богаче. По телу свечение стихии этой пары: пламя, вихрь, глубина, лава, шторм или лёд.

### Consequences
Обычные породы рангов 1–7 не меняются. Следующий арт мифика не копирует домашнего кота и не меняет стойку класса.

## D-152 · 2026-12-14 · Склад: каменная плашка вместо белой
- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** none (HUD stub warehouse · `D-028`)
- **Owner:** Andrew / web-hud
- **Related:** Partially supersedes D-111 (white plate only; gloves stock stays)

### Context
Белая плашка D-111 прятала светлую отделку и щели cutout: зелёный сет и светлая кираса на складе снова читались как прозрачные.

### Decision
Inventory thumbs — непрозрачная каменная плашка `#c2b3a3` (`?v=plate5`), обрезанные по силуэту. Дыры cutout внутри тела вещи залиты соседней краской, чтобы плашка не просвечивала сквозь броню. Настоящие проёмы (дыра кольца, лицо шлема, щель между сапогами) остаются плашкой. Карточка брони и слоты склада залиты той же плашкой, без кремовой рамки вокруг отдельного квадрата. Перчатки без cutout перекрашивают только белое поле от края.

### Consequences
Броня на складе читается сплошной. Светлые шнурки и поля шляпы видны на плашке. Белый фон склада больше не канон. Карточка и иконка — одно поле. Бумажная кукла по-прежнему берёт cutout, не складской thumb.

## D-151 · 2026-12-14 · Три кота одной стихии: урон +10%
- **Status:** Accepted
- **Area:** battle
- **SSOT:** docs/FULL-SPEC.md §2.2
- **Owner:** Andrew · battle / web-hud
- **Related:** D-139, D-140

### Context
На Древе был слот команды из трёх котов одной стихии без эффекта в бою. Нужно правило: при использовании бойцов одной стихии урон растёт на 10%.

### Decision
Если сторона выставила трёх котов одной стихии, урон карт этой стороны +10%. Щит бонус не получает. Состав смотрится по трём выставленным котам, смерть одного бонус не снимает. Родство карты и таблица стихий остаются и перемножаются с этим бонусом. Обе стороны считают одинаково.

### Consequences
D-139 слот больше не заглушка. Древо называет правило и не считает урон само.

## D-150 · 2026-12-14 · Слой мифика только у мификов
- **Status:** Accepted
- **Area:** battle
- **SSOT:** docs/FULL-SPEC.md §2.4
- **Owner:** Andrew · battle / web-hud
- **Related:** D-136

### Context
Обычный кот доходит до 8 ранга, и слой мифика открывался по одному рангу. Кровотечение бойца на 8 ранге появлялось и у обычного кота.

### Decision
Слой 8 ранга и слой 9 ранга открываются только если кот мифик или смесь мификов. Обычный кот оставляет базовую пассивку. Бой читает `teamGear.mythic`. Без этого флага слой закрыт.

### Consequences
D-136 остаётся про шанс и потолки ранга. Древо показывает слой 8 ранга закрытым у обычного кота.

## D-149 · 2026-12-14 · Древо: ручные очки через «Сохранить»
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-148, D-145

### Context
`+5` сразу записывал свободные очки. Нужно сначала разложить их и сохранить отдельно.

### Decision
`+5` меняет число на Древе и уменьшает свободные очки, но не пишет прогресс. Кнопка **Сохранить** стоит справа от **Повысить ранг** и записывает разложенные очки. Пока очки не сохранены, ранг не повышается и не сбрасывается. Перезагрузка без сохранения возвращает прежние числа.

### Consequences
Другие экраны видят новые очки только после **Сохранить**.

## D-148 · 2026-12-14 · Древо: на последнем ранге «Макс»
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-147, D-146

### Context
На потолке ранга ячейка прироста была пустой, и не было видно, что дальше стат от ранга не растёт.

### Decision
На последнем ранге в ячейке прироста силы, здоровья, защиты и шанса написано «Макс». Ниже потолка там остаётся прирост следующего ранга.

### Consequences
Пустая ячейка из D-146 больше не используется. Колонки по-прежнему одной ширины.

## D-147 · 2026-12-14 · Древо: в последней ячейке только +5
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-146, D-145

### Context
В последней ячейке рядом с кнопкой `+5` стояло уже вложенное число, например `+0` или `+15`.

### Decision
Это число убрано. В последней ячейке силы, здоровья и защиты остаётся только кнопка `+5`. Текущее значение стата по-прежнему включает уже вложенные очки.

### Consequences
Сколько очков уже вложено, отдельной подписью на Древе больше не видно.

## D-146 · 2026-12-14 · Древо: ровные колонки без «макс.»
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-145, D-144

### Context
На потолке ранга в ячейке прироста стояло «макс.», и колонки рядов не совпадали по ширине.

### Decision
Надпись «макс.» на Древе не показывается. На потолке ячейка прироста пустая. Колонки одного блока имеют одну ширину на всех рядах.

### Consequences
Потолок ранга по-прежнему виден по кнопке «Макс. ранг». Пустая ячейка не обещает новый прирост.

## D-145 · 2026-12-14 · Древо: без +1 и без значков в кнопках
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 · docs/FULL-SPEC.md §2.4
- **Owner:** Andrew · web-hud
- **Related:** D-144, D-136

### Context
В последней части ряда стояли `+1`, `+5` и мелкие значки. Пассивки те же кнопки не тратят: шанс растёт только с рангом.

### Decision
Кнопки `+1` и значки внутри кнопок убраны. У силы, здоровья и защиты остаётся `+5`. У шанса и рядов пассивок кнопок нет: следующий ранг показывает `+1%`, на переходе к 10 рангу `+2%` (`D-136`).

### Consequences
Свободные очки по-прежнему кладутся только в силу, здоровье и защиту, шагом 5.

## D-144 · 2026-12-14 · Древо: ряд одной плашкой
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-143

### Context
Четыре значения стояли отдельными рамками и читались как четыре вкладки.

### Decision
Ряд остаётся одной плашкой с прежней рамкой. Внутри знак и имя, текущее значение, прирост ранга и свои очки разделены линиями, как в таблице. Шапки колонок нет.

### Consequences
D-143 про состав четырёх частей остаётся. Отдельные рамки вокруг каждой части сняты.

## D-143 · 2026-12-14 · Древо: четыре ячейки без шапки
- **Status:** Superseded by D-144
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-142, D-141

### Context
Таблица с подписями «Сейчас», «Ранг» и «Сам» ушла от прежних ячеек статов. Нужны отдельные ячейки и прежний вид кнопок.

### Decision
Знак остаётся. Каждый ряд — четыре ячейки без шапки: знак и имя, текущее значение, прирост следующего ранга, свои очки. У силы, здоровья и защиты прирост ранга `+10`, свои очки и кнопки `+1` / `+5` стоят в четвёртой ячейке. Пример `+5` не ставится: ранг даёт `+10`. Шанс и пассивки собраны так же; кнопки в четвёртой ячейке выключены.

### Consequences
D-142 снят. Колонки больше не подписаны сверху.

## D-142 · 2026-12-14 · Древо: таблица сейчас / ранг / сам
- **Status:** Superseded by D-143
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 · docs/FULL-SPEC.md §2.4
- **Owner:** Andrew · web-hud
- **Related:** D-141, D-136

### Context
В ряду стата значения стояли вперемешку с кнопками. Нужна одна сетка: текущее число, прирост ранга и то, что игрок добавляет сам.

### Decision
Каждый ряд — знак, имя и три ячейки. Сила, здоровье и защита: сейчас, `+10` за следующий ранг, вложенные очки и `+1` / `+5`. Пассивка: сейчас, прирост шанса или ранг открытия слоя, «Сам» пустой. Пример `+5` не используется: ранг даёт `+10` (`wiki §7`).

### Consequences
D-141 про выключенные кнопки пассивки заменён пустой ячейкой «Сам». Кнопки остаются только у силы, здоровья и защиты.

## D-141 · 2026-12-14 · Древо: пассивки с выключенными кнопками
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 · docs/FULL-SPEC.md §2.4
- **Owner:** Andrew · web-hud
- **Related:** D-140, D-136

### Context
Правая колонка отличалась от левых статов: не было кнопок `+1` / `+5`, и ряды не заполняли высоту блока.

### Decision
Ячейка пассивки повторяет ячейку стата, включая две кнопки. Кнопки всегда выключены: шанс и слои пассивки открываются рангом, свободные очки туда не кладутся (`D-136`). Оба столбца растягиваются по высоте блока.

### Consequences
Игрок видит ту же форму ячейки и не может вложить очки в пассивку.

## D-140 · 2026-12-14 · Древо: пассивки ячейками статов
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-139, D-138

### Context
Над пассивками стояла строка «Пассивки · 5% · следующий ранг +1%». Ячейки справа отличались от блоков силы и здоровья.

### Decision
Эту строку убрать. Пассивки и слот бонуса команды рисуются теми же ячейками, что сила, здоровье, защита и шанс. `+1%` следующего ранга остаётся на ячейке шанса слева.

### Consequences
D-139 остаётся про ширину `+1` / `+5` и слот бонуса. Заголовок над правой колонкой больше не показывается.

## D-139 · 2026-12-14 · Древо: широкие кнопки и слот бонуса 3 стихии
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-138, D-136

### Context
Кнопки `+1` / `+5` были уже блока стата. Справа не хватало четвёртого блока под бонус команды из трёх котов одной стихии.

### Decision
`+1` / `+5` растягиваются на правую часть блока стата. Пассивные кнопки той же высоты. Четвёртая неактивная кнопка подписана как бонус за 3 котов одной стихии. Числа и эффект в FULL-SPEC нет, поэтому кнопка прямо говорит, что правило боя ещё не задано, и бой бонус не считает.

### Consequences
Игрок видит слот. Живой бонус появится только после патча FULL-SPEC с эффектом.

## D-138 · 2026-12-14 · Древо: текст под героем и пассивки-кнопки
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 · docs/FULL-SPEC.md §2.2 · §2.4
- **Owner:** Andrew · web-hud
- **Related:** D-137, D-136

### Context
Текст мифика стоял справа и спорил с пассивками. Нужно видеть, что следующий ранг поднимает шанс пассивки.

### Decision
Текст мифика и стихии переносится под текст героя. Пассивки справа выглядят как кнопки статов и не нажимаются. На слоте шанса и в заголовке пассивок следующий ранг подписан `+1%` (`+2%` на переходе к 10, `D-136`). Стихия на Древе повторяет §2.2: родство `+10%`, слабая цель `+15%`, сильная `−15%`. Командный бонус за трёх котов одной стихии в SSOT не записан, поэтому Древо его не обещает. Старая заметка про бафф, если в бою все три стихии, тоже не в FULL-SPEC и на Древо не выносится.

### Consequences
D-137 остаётся: пассивки справа от статов. Игрок видит прирост шанса до повышения ранга.

## D-137 · 2026-12-14 · Древо: пассивки справа и текст мифика
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-127, D-136

### Context
На Древе кнопки статов занимали всю ширину карточки, и рядом не было места показать пассивки и награду мифика.

### Decision
Кнопки `+1` / `+5` стоят узким столбцом справа от стата. Справа от четырёх статов — список пассивок этого класса. Открытый слой яркий, закрытый подписан рангом. Там же короткий текст: мифик получает усиленные статы, колоду из 6 сильнейших карт родителей и потолок ранга 9; смесь двух мификов — 10. Хвостовой пассив §1.2 на Древе не обещается: в вики он ещё заготовка.

### Consequences
D-127 остаётся: силуэта на Древе нет. Игрок видит пассивки и потолок мифика, не заходя в вики.

## D-136 · 2026-12-14 · Пассивки от ранга · потолок 8/9/10
- **Status:** Accepted
- **Area:** battle | hud | content
- **SSOT:** docs/FULL-SPEC.md §2.4 · §3.4 · §3.5 · §4.4.1
- **Owner:** Andrew · battle / web-hud / wiki
- **Related:** D-133, D-134, D-135

### Context
Пассивка класса больше не ждёт последнего живого кота. Шанс, слои мифика и потолок ранга нужно считать одной кривой, а щит танка — одним пулом с разным пробитием.

### Decision
Пассивки работают в каждом бою. Шанс: ранг 1 = 5%, ранги 2–9 +1%, ранг 10 = 15%. Бросок отдельный на каждый удар; успех включает одну открытую пассивку, следующие успехи идут по кругу. Обычный кот до 8, мифик до 9, смесь двух мификов до 10. Ранг 8 открывает слой мифика, ранг 9 — максимальный слой. Танк блокирует, убийца уворачивается, боец критует ×1.5. Стрелок всегда режет половину `DEF`, маг — половину общего щита. Мифические слои: боец кровотечение, затем вампиризм 50%; убийца яд на ударе, затем яд атакующему; стрелок полный игнор `DEF`, затем щита; маг полный игнор щита, затем повтор 30%; саппорт второй союзник 50% хила, затем все 30%.

### Consequences
D-134 больше не действует. Кросс-стихия остаётся на ранге 9, поэтому обычный кот её не открывает. Крит карты и крит экипа остаются ×2. Вампиризм бойца — исключение из запрета life drain. HUD показывает шанс ранга и шлёт ранг в `teamGear`.

## D-135 · 2026-12-14 · Ход: номер порядка карт · общий щит танка
- **Status:** Accepted
- **Area:** battle | hud
- **SSOT:** docs/FULL-SPEC.md §3.5 · §6 Battle HUD
- **Owner:** Andrew · web-hud / battle
- **Related:** D-053

### Context
Выбранные карты уже играются в порядке выбора, но игрок этот порядок на картах не видит. Танковый щит нужно явно считать общей защитой от физического и магического удара.

### Decision
1. На выбранной карте атаки виден номер порядка: первая выбранная = 1, следующая = 2. Снятие выбора перенумеровывает оставшиеся. **ЗАВЕРШИТЬ ХОД** играет карты в этом порядке.
2. Щит танка — один общий пул против физического и магического удара. Он не добавляет вторую броню поверх текущего щита.

### Consequences
Порядок хода совпадает с номерами на картах. Бой не получает второй слой защиты: текущие щиты 6–14 остаются тем же пулом.

## D-134 · 2026-12-13 · Пассивка класса: последний живой
- **Status:** Superseded by D-136
- **Area:** battle
- **SSOT:** docs/FULL-SPEC.md §2.4 · §3.4
- **Owner:** Andrew · battle
- **Related:** D-133

### Context
Классовый % на каждом ударе слишком рано включал блок, уворот и крит. Нужен последний шанс, когда кот остался один.

### Decision
Блок, уворот и крит класса срабатывают, только если на стороне кота жив один юнит. Крит экипа не ждёт этого условия. Лист по-прежнему показывает %.

### Consequences
Пока живы союзники, пассивка молчит. Смерть союзника включает её со следующего удара; крит карты смотрит состав на старте розыгрыша.

## D-133 · 2026-12-13 · Коты: скорость → пассивка класса %
- **Status:** Superseded by D-136
- **Area:** battle | hud
- **SSOT:** docs/FULL-SPEC.md §2.4 · §3.4
- **Owner:** Andrew · battle / web-hud
- **Related:** D-127 · D-132

### Context
На листе кота четвёртый стат был скоростью. Нужна классовая пассивка в процентах.

### Decision
Ключ `spd` остаётся в данных. На листе и в Древе он показывается как %: танк блок, убийца уворот, боец / маг / стрелок / саппорт крит. 1 пункт = 1%, потолок броска 100. Блок и уворот снимают удар. Крит класса складывается с критом экипа. Монстры и манекены пассивку не получают.

### Consequences
Клиентский ранг поднимает % на листе. Бой считает шанс из серверного `spd` шаблона, экипа и частей. Призраки гл.5 сохраняют свой уворот 25%.

## D-132 · 2026-12-13 · Коты: все на 1 ранге
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/BREEDING-GENETICS.md §1 · docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-091

### Context
Демо скрещивания поднимало всех котов до ранга 9. Нужен старт с 1 ранга.

### Decision
Один раз все коты получают ранг 1, свободные и вложенные очки обнуляются. Демо больше не поднимает ранг до 9. Жетоны скрещивания по-прежнему выдаются. Дальше ранг растёт только через «Повысить ранг».

### Consequences
Скрещивание снова закрыто, пока кот не дойдёт до 8 или 9 ранга. Пороги wiki §7 не менялись.

## D-131 · 2026-12-13 · Коты: повышение ранга на Древе без цены
- **Status:** Accepted
- **Area:** hud | economy
- **SSOT:** docs/game-wiki.md §7 · docs/BREEDING-GENETICS.md §1
- **Owner:** Andrew · web-hud
- **Related:** D-129

### Context
На кнопке «Повысить ранг» стояла цена. Её нужно убрать и сделать кнопку бежевой.

### Decision
Кнопка Древа пишет только «Повысить ранг», золото не списывает. Цвет кнопки бежевый `#f4e6d6`. Сброс ранга остаётся за 500 золота.

### Consequences
Скрытая панель ранга, если её открыть, по-прежнему зовёт платный `rankUpCat`.

## D-130 · 2026-12-13 · Коты: сброс ранга стоит 500 золота
- **Status:** Accepted
- **Area:** hud | economy
- **SSOT:** docs/game-wiki.md §7 · docs/BREEDING-GENETICS.md §1
- **Owner:** Andrew · web-hud
- **Related:** D-128

### Context
Сброс ранга на Древе был бесплатным. Нужна цена 500 золота.

### Decision
«Сбросить ранг» списывает **500** золота. Если золота меньше, ранг и очки не меняются. Прошлые траты на повышение не возвращаются.

### Consequences
Цена сброса не зависит от текущего ранга. Это HUD-золото, как у повышения ранга.

## D-129 · 2026-12-13 · Коты: Древо · повышение ранга рядом со сбросом
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 · docs/BREEDING-GENETICS.md §1
- **Owner:** Andrew · web-hud
- **Related:** D-128

### Context
После замены кнопки ранга нельзя было поднять ранг и проверить очки и скрещивание.

### Decision
Рядом со «Сбросить ранг» стоит «Повысить ранг». Она зовёт тот же `rankUpCat`: ранг +1, +10 ко всем статам, +10 свободных очков, цена `rank * 50` золота.

### Consequences
Это HUD-stub, не серверный ранг. Сброс ранга остаётся рядом.

## D-128 · 2026-12-13 · Коты: Древо · сброс ранга
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 · docs/BREEDING-GENETICS.md §1
- **Owner:** Andrew · web-hud
- **Related:** D-127

### Context
На Древе кнопка «Повысить ранг» заменена на «Сбросить ранг».

### Decision
Сброс возвращает ранг к базовому рангу кота и обнуляет свободные и вложенные очки. Золото за прошлые повышения не возвращается. Повышение ранга с этой кнопки больше не вызывается.

### Consequences
Пока сброс живёт только на кнопке Древа. Скрытая панель ранга не на экране Origin и не менялась.

## D-127 · 2026-12-13 · Коты: Древо без силуэта
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 (ранг / свободные очки уже в HUD)
- **Owner:** Andrew · web-hud
- **Related:** D-126 superseded

### Context
Силуэт на Древе мешал смотреть прокачку. Его нужно убрать целиком и вернуть обычную раскладку Котов.

### Decision
1. Rail остаётся **Карты · Сумка · Броня · Древо**.
2. На Древе нет силуэта, контура и отдельной картинки героя. Левая сцена Котов остаётся как на Картах.
3. В панели Древа: ранг, свободные очки, Сила / Здоровье / Защита / Скорость с `+1` / `+5`. Те же `allocateCatStat` / `rankUpCat`.

### Consequences
D-126 про центральный контур больше не действует. Клиентский `catProgression` остаётся stub HUD.

## D-126 · 2026-12-13 · Коты: Древо · силуэт анфас по центру
- **Status:** Superseded by D-127
- **Area:** hud
- **SSOT:** docs/game-wiki.md §7 (ранг / свободные очки уже в HUD)
- **Owner:** Andrew · web-hud
- **Related:** D-102 rail · D-115 cutout

### Context
На Коты не было места вложить свободные очки после ранга. Нужен экран прокачки вокруг героя.

### Decision
1. Rail: **Карты · Сумка · Броня · Древо**.
2. На Древе левая сцена скрыта. По центру — контур текущего cutout: внешний край и внутренние линии, без заливки, без разворота. Лицо cutout смотрит на игрока.
3. Слева Сила и Защита, справа Здоровье и Скорость. `+1` / `+5` и «Повысить ранг» зовут `allocateCatStat` / `rankUpCat`.

### Consequences
Отдельного фронтального арта нет: cutout авторский 3/4 и уже смотрит на игрока. Контур рисуется с альфы и яркостных границ этого cutout, иначе заливка прячет лицо. Клиентский `catProgression` остаётся stub HUD.

## D-125 · 2026-12-13 · Платный пасс: 1 500 золота на днях 10 и 20
- **Status:** Accepted
- **Area:** economy | hud | liveops
- **SSOT:** docs/FULL-SPEC.md §1.1 · §5
- **Owner:** Andrew · web-hud
- **Related:** D-122 · D-123 · D-089 золото

### Context
Золото платного пасса стояло на днях 13–14. Нужны те же два приза на уровнях 10 и 20.

### Decision
1. Платный пасс, дни **10 и 20**: **1 500 золота** каждый.
2. Дни 13 и 14 снова идут по обычному платному ряду.
3. Сундук с дня 20 переносится на день **29**, чтобы сезон по-прежнему давал **8** сундуков. Дни сундуков: **2, 5, 8, 11, 17, 23, 26, 29**.
4. Обычный пасс, день **30**: **3 000 золота**. Золото = soft `fish` (`D-089`).

### Consequences
`D-122` по дням платного золота заменён. Список сундуков из `D-123` меняется только днём 20 → 29. Уже забранные дни не пересчитываются.

## D-124 · 2026-12-13 · Мифмир лобби: одна строка, задача «убить босса», приз золото и сундук
- **Status:** Accepted
- **Area:** hud
- **SSOT:** none
- **Owner:** Andrew · web-hud
- **Related:** D-090 превью волн · wiki «цифры наград в HUD — витрина»

### Context
На лобби Мифмира задача и призы стояли двумя рядами. Задача перечисляла всех врагов главы. Призы показывали опыт, лом и ключ банки с процентами.

### Decision
Одна строка на главах 1–10. Задача: **Убить босса** и имя питбосса. Призы на каждой главе: **золото** и **сундук** с предметом сета этой главы. Выплаты боя этим экраном не меняются.

### Consequences
Список солдат и проценты лома/ключа с лобби уходят. Витрина не обещает новый дроп.

## D-123 · 2026-12-13 · Пасс: 30 дней · 15+15 · 8 сундуков · без подписей
- **Status:** Accepted
- **Area:** hud | economy
- **SSOT:** docs/FULL-SPEC.md §1.1 · §5
- **Owner:** Andrew · web-hud
- **Related:** D-122 золото · D-081 local pass stub

### Context
Трек пасса должен быть на весь сезон: 30 наград, две страницы по 15, платный ряд без одиночных банок, полный сет с восьми сундуков.

### Decision
1. Origin пасс: **30** дней, страница **1–15** и **16–30**. Стрелки листают страницы. Подписи «Награды / бесплатно / с пассом / N ур.» сняты.
2. Free: одна боевая банка в день. Paid: трио банок, руна заточки, **ровно 8** сундуков брони (дни **2, 5, 8, 11, 17, 20, 23, 26**). Сундук даёт недостающий слот сета текущего ранга котика.
3. Покупка пасса открывает элиту и 30 дней. Полный сет приходит с сундуков, не сразу при активации.
4. Локальный Activate не сбрасывается, пока `mvp/state` ещё без пасса (`D-081`).

### Consequences
Старый 15-дневный скролл снят. Уже забранные дни не пересчитываются.

## D-122 · 2026-12-13 · Пасс: 1 500 золота на днях 13–14 · free финал 3 000
- **Status:** Superseded by D-125
- **Area:** economy | hud | liveops
- **SSOT:** docs/FULL-SPEC.md §1.1 · §5
- **Owner:** Andrew · web-hud
- **Related:** D-117 pass track · D-089 золото

### Context
На платном треке связки банок шли подряд. Нужны два денежных приза по 1 500. У обычного пасса финальный приз — 3 000 золота.

### Decision
1. Платный пасс, дни **13 и 14**: **1 500 золота** каждый, вместо связки банок.
2. Обычный пасс, финал сезона день **30**: **3 000 золота**.
3. Золото = soft `fish` (`D-089`).

### Consequences
Дни 13–14 больше не дают банки. Уже забранные дни не пересчитываются.

## D-120 · 2026-12-13 · Бои → Война гильдий открывает выбор режима
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §4.5
- **Owner:** Andrew · web-hud
- **Related:** D-116 · Гильдии → Война

### Context
Карточка «Война гильдий» на «Бои» открывала страницу «Война» с логом боёв. Игрок ждёт экран выбора режима.

### Decision
«Бои» → «Война гильдий» открывает лобби без лога битв. Режимы: **3v3** сразу в бой, **6v6** и **12v12** с подсказкой ранга. «Гильдии → Война» остаётся страницей статистики и лога.

### Consequences
Один route `guild_battle`. Вход с «Бои» ставит лобби режимов; вход с «Гильдии → Война» оставляет лог.

## D-118 · 2026-12-13 · Мифмир: главы 6–10 live · 11–15 Скоро
- **Status:** Accepted
- **Area:** battle | content | hud
- **SSOT:** docs/FULL-SPEC.md §4.1
### Context
Лобби уже листает главы 6–10 как «Скоро». MVP просит ≈30 узлов. Нужны новые миры псов/волков: гроза, огонь, камень, и два вида, которых не было в кампании — прилив и терновник.
### Decision
1. Главы 6–10 играбельны: грозовые волки · пепельные волки · каменные псы · приливные псы · терновые волки.
2. Волны повторяют шахматы `D-051` глав 1–5. Новых стихий и пассивов нет. Зомби-thorns и dodge призраков на 6–10 не переносятся.
3. Главы 11–15 остаются плитками «Скоро» в том же Origin-лобби.
4. Статы солдат/боссов масштабируются от полос гл.5 и растут дальше.
### Consequences
Патч §4.1, вики §4.2, `mythmir_6..10`, Origin PvE pager. AutoPlay-gate стартеров остаётся на гл.1–5.

## D-117 · 2026-12-13 · Dock: Отряд перед Скрещиванием · руны скрещивания до 80%
- **Status:** Accepted
- **Area:** hud | economy | content
- **SSOT:** docs/FULL-SPEC.md §4.4.1 · docs/nav-ia.md · docs/game-wiki.md §7
- **Owner:** Andrew · web-hud
- **Related:** D-091 local breed demo · D-108 dock · wiki §7 success cap 20% без рун

### Context
Игрок просит поменять местами «Скрещивание» и «Отряд». Жетон из лавки оставляет шанс низким (потолок базы 20%). Нужны две ячейки рун на алтаре; руны не продаются.

### Decision
1. Origin dock: **Коты · Отряд · Скрещивание · Бои · Гильдии · Рейтинги · Лавка · Пасс**. `#appNav` / `NAV` не трогаем.
2. Две ячейки слева и справа от жетона. **Руна уз** `breed_rune_knot` **+25** п.п.; **Руна связи** `breed_rune_bond` **+35** п.п. Вместе +60. Итог `min(80, база + бонус)`. Без рун база как wiki §7, потолок 20%. Жетон шанс не поднимает.
3. Руна списывается вместе с жетоном в начале попытки. Пустая ячейка = 0.
4. Дроп только данж и рейд, не лавка, не Мифмир. Шанс дропа = текущий rune-шанс режима. Вес: данж 70/30 уз/связь; рейд 40/60.
5. Локальный демо-бросок HUD, не Phase 6 server SoT.

### Consequences
База остаётся низкой; 80% только на потолке базы с обеими рунами (20+60). Одна руна не дотягивает до 80.

## D-116 · 2026-12-13 · Данж · рейд · война гильдий — live Origin
- **Status:** Accepted
- **Area:** hud | battle | product
- **SSOT:** docs/FULL-SPEC.md §1.1 · §4.5 · §6
- **Owner:** Andrew · web-hud
- **Related:** D-062 Походы · D-064 4×3 · D-067 MVP hide · D-070 Бои · D-108 guilds
- **Patches:** Origin «Бои» page 2 unlock; `MVP_HIDDEN_TABS` drop `boss_dungeon`/`boss_raid`/`raid_battle`; GvG 3v3 = `guild_demo` CreatePvE `practice_dummy_1`

### Context
Хаба «Бои» держал данж/рейд/войну на «Скоро», а `mvp_beta` редиректил Походы в Новости. Война в Origin показывала только stub-статистику. Игрок не мог зайти в уже собранные лобби и бой.

### Decision
1. Origin «Бои» стр. 2: **Данжи · Рейды · Война гильдий** без Soon. Вход = существующие route `boss_dungeon` / `boss_raid` / `guild_battle`.
2. При `mvp_beta` эти route больше не кидают в `news`. `#appNav` / `NAV` порядок `D-033` не меняем; MVP subtabs Бои остаются practice/pve/pvp.
3. Лобби = Origin shell (`D-069`), не Stitch charcoal hall.
4. Данж: соло-тест / боты / ключ / «В путь» → тот же 3v3 крыло игрока. Рейд: соло-тест → load → доска 12 + 3v3 крыло. GvG размер **3** = `CreatePvE` practice dummy; **6/12** = tip §4.5.
5. Клан-босс / ферма / питомник live не открываем.

### Consequences
Режимы играбельны на Origin web. MM данж/рейд/GvG и ядро 4–12 остаются stub/devapi. Награды HUD ≠ SoT.

## D-114 · 2026-12-13 · Cocoa CTA вместо терракоты
- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation) · continues `D-112` / `D-113`
- **Owner:** Andrew · web-hud
- **Patches:** `--mf-shell-cta*` walnut `#8a5a42 → #5c3b2e`, drop `#3a241c`; dock on and shell buttons follow

### Context
Терракотовые кнопки (`D-112`) читались как красные на бежевом stage. Нужен цвет кнопок без mint/teal конкурента. Золото спорит с латунными чипами ресурсов.

### Decision
1. **CTA:** какао `#8a5a42 → #5c3b2e`, текст `#fff6f0`. Не золото и не teal.
2. Dock on, логин, лавка, шелл-кнопки — тот же walnut.
3. Латунь чипов и live-fight sky act (`D-093`) без смены.

### Consequences
Кнопки тёмно-коричневые на персиковом stage. Красная терракота снята с меню.

## Правила журнала

1. **Пиши**, если: ломает альтернативу надолго, меняет UX/скоуп SL, спорили ≥2 варианта, или Andrew сказал «locked».
2. **Не пиши**: очевидный багфикс, локальный рефактор, чисто стилевой CSS без продукта.
3. Статусы: `Proposed` → `Accepted` / `Rejected` → `Superseded by D-xxx`.
4. `Accepted` по **механике** = обязателен патч `FULL-SPEC.md` (§) в той же задаче. Без патча — не Accepted.
5. `Accepted` по **продукту/процессу** (не бой) → достаточно этой записи + ссылка из `docs/DOCUMENTATION.md` / prefs при необходимости.
6. Одна запись = одно решение. Не смешивать баланс и IA в одном D-id.
7. В коде/доках ссылайся `D-0xx`, не копируй абзац Context.

## D-113 · 2026-12-13 · Бежевый top chrome под stage
- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation) · continues `D-112`
- **Owner:** Andrew · web-hud
- **Patches:** `--mf-shell-chrome-*` beige bar + ink labels; dock on = terracotta

### Context
После `D-112` stage и карточки бежевые, а верхнее меню осталось тёмно-сливовой планкой. Andrew: меню того же бежевого, что фон вкладок.

### Decision
1. **Top bar:** `#fbf4eb → #f4e6d6`, текст/иконки ink `#2c1c22` / muted `#8a6a62`.
2. **Dock on:** терракота `#a33d38` на лёгкой заливке, не золото на тёмном.
3. Stage / CTA / chips `D-112` без смены.

### Consequences
Меню читается как продолжение бежевого stage. Тёмная планка снята.

## D-112 · 2026-12-13 · Plum Hearth menus (тёплый stage, не frost blue)
- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation) · continues `D-092` · **supersedes `D-101`** for menu chrome
- **Owner:** Andrew · web-hud
- **Patches:** `--mf-shell-*` peach stage / plum chrome / terracotta CTA / brass chips; leftover frost hex+rgba sweep

### Context
Frost Light (`D-101`) читался как синий «чужой» chrome. Нужен яркий игровой HUD как Origin-класс формы, но со своими оттенками: не cream+mint конкурента и не sky-blue.

### Decision
1. **Stage:** персиковый `#edd4bc → #fbf4eb` (не sky `#c8ddf2`, не cream `#fffaf0`).
2. **Chrome:** слива `#3a1e38 → #261428`.
3. **CTA:** терракота `#d46a58 → #a33d38`, текст `#fff6f0`, tablet radius как раньше.
4. **Chip / tab on:** латунь `#d4a04a / #e8c06a`.
5. Live fight act/board (`D-093`) не трогаем.

### Consequences
Меню/вкладки/кнопки одной тёплой системой. Синие frost-остатки на shell-экранах сняты.

## D-111 · 2026-12-11 · Gloves stocked · opaque white inventory plates
- **Status:** Accepted · plate color superseded by D-152
- **Area:** content | hud
- **SSOT:** none (HUD stub warehouse · `D-028`)
- **Owner:** Andrew / art + web-hud
- **Related:** Supersedes D-110 stock-hold; keeps gloves slot / no cloak
- **Patches:** `gear-catalog-seed.js` v10 · thumbs `*-gloves.png` + `?v=plate1` flatten · home cell `background:#fff !important`

### Context
После D-110 перчатки не стокились (нет арта); `#viewHome #mfShellHome img { background:transparent !important }` съедал белую подложку под RGBA cutout — на складе арты выглядели «прозрачными».

### Decision
1. Seed снова стокит `gloves` по сетам со своими PNG (`thumbs/{set}-gloves.png`), не belt.
2. Inventory thumbs — opaque white plates (`?v=plate1`); CSS ячеек склада форсит `#fff !important` поверх transparent-правила hero cutouts.
3. Stub v10 сбрасывает старые каталоги без gloves / с cut1.

### Consequences
Перчатки в «Все» и фильтре. Иконки склада читаются на белом. Overlay `pvp/*/gloves.png` для куклы — tinted plate (не doll-cutout).

---

## D-110 · 2026-12-11 · Gloves slot back · inventory thumbs = PNG cutouts
- **Status:** Accepted · partially superseded by D-111 (gloves stock + opaque plates)
- **Area:** content | hud
- **SSOT:** none (HUD stub warehouse · `D-028`)
- **Owner:** Andrew / art + web-hud
- **Related:** Supersedes D-109 on gloves UI only (cloak still out)
- **Patches:** `gear-catalog-seed.js` v9 · `app.js` HOME_SLOT_* · mergeGearCatalogSeed iconSrc · thumbs `*.png?v=cut1`

### Context
D-109 снял `cloak` (лейбл «Перчатки»). Seed/thumbs после cutout-заливки всё ещё отдавали tavern `.webp`; merge stub не обновлял `iconSrc`. Временный gloves→belt PNG путал слоты.

### Decision
1. Слот `gloves` на кукле/фильтре; `cloak` не возвращаем; seed gloves **не** стокить, пока нет authored cutouts.
2. Thumbs/weapons → `/gear-sets/thumbs/*.png?v=cut1`; `mergeGearCatalogSeed` всегда пишет `iconSrc` из seed; v9 сбрасывает stub.
3. Ячейки склада — белый фон под RGBA cutout.

### Consequences
Склад показывает cutout на белом. Перчатки — пустой слот до арта. → D-111 стокит gloves + opaque plates.

---

## D-109 · 2026-12-11 · No cloak slot · inventory icons = cartoon cutouts
- **Status:** Accepted · partially superseded by D-110 (gloves UI)
- **Area:** content | hud
- **SSOT:** none (HUD stub warehouse · `D-028`; бой не читает cloak)
- **Owner:** Andrew / art + web-hud
- **Patches:** `gear-catalog-seed.js` v7 · `app.js` slots · `gear-sets/**` · `barn-icons/potion-*.png`

### Context
Склад показывал tavern-plate иконки и слот плаща (label «Перчатки»). Продукт: плащей нет; иконки брони/оружия/баночек — мультяшные RGBA cutout как герои.

### Decision
1. Слот `cloak` снят из seed / куклы / home / shop filters.
2. Inventory thumbs + pve/pvp overlays = cartoon cutouts без таверны/пьедестала; combat + ember potions тоже.
3. Orphan `*/cloak.png` удалены.

### Consequences
+ Единый cutout look на складе. − Статы бывшего cloak не перенесены (stub). Stitch-codex HTML «Плащ» может остаться декоративным. D-110 вернул отдельный `gloves` и починил PNG thumbs.

---

## D-108 · 2026-12-11 · Origin dock: Гильдии + Рейтинги (full shells)
- **Status:** Accepted
- **Area:** web-hud | product
- **SSOT:** docs/nav-ia.md · docs/skills/web-hud-mobile.md
- **Owner:** Andrew · web-hud
- **Related:** `D-033` NAV locked · `D-067` MVP slice · `D-070`/`D-082` dock unlocks · `D-088`/`D-092`/`D-101` shell chrome

### Context
Mobile `#mfShellDock` (Коты · Скрещивание · Отряд · Бои · Лавка · Пасс) не открывал уже существующие `guild_hub` / `rating_*`. Stitch desks не Origin density. При `mvp_beta` guild/rating subroutes сидели в `MVP_HIDDEN_TABS` → `news`.

### Decision
1. **Dock order A (8):** Коты · Скрещивание · Отряд · Бои · **Гильдии** · **Рейтинги** · Лавка · Пасс. `#appNav` / `NAV` **не** трогаем (`D-033`).
2. Unlock for Origin dock (как `D-070`/`D-082`): `guild_hub`, `guild`, `guild_members`, `guild_tech`, `guild_treasury`, `chat_guild`, `rating_dungeon`, `rating_raid`, `rating_guilds`. Leave `guild_battle` / `soon_clan` hidden.
3. Full Origin shells (`#mfShellGuilds`, `#mfShellRatings` + thin subview panels) via `mountMythfelShell` / `mf-has-shell` — not CSS-fit over Stitch.
4. MVP `visibleNav` adds primary `guilds` so soft-nav matches dock.

### Consequences
8-col dock density; guild/rating reachable on soft-launch mobile without desktop `#appNav`. Live guild war / clan-boss still Soon.

## D-107 · 2026-12-11 · Mythmir selective enemy ATK↑
- **Status:** Accepted
- **Area:** content | battle | liveops
- **SSOT:** docs/FULL-SPEC.md §4.1
- **Owner:** Andrew · content / battle
- **Related:** `D-106` HP-forward · `D-090`/`D-096` edge no-death

### Context
`D-106` поднял HP/heal/shield и оставил ATK почти без изменений — после shop ATK~10 волны всё ещё «кусают слабо». Плоский ATK↑ на ch1–5 ломает `TestMythmir_EdgeSquads_NoDeathClearAll` (уже +1 на `1_f1`/`2_f3` валит танк/тыл на AutoPlay).

### Decision
1. ATK↑ **только** на волнах с CI-запасом: `mythmir_1_f3` +1 · `2_f1` +1 · `3_f2` +1 · `3_f3` +4 · `5_f1` +2 · `5_f2` +1 (card + `baseStats.atk`; heal-карты atk=0 не трогаем).
2. Остальные волны ch1–5 без ATK-патча — давление там уже на грани edge no-death.
3. Gates без изменений: edge no-death + SoloHero cannot clear.

### Consequences
Заметный урон на питбоссах/отдельных солдатских волнах; массовый ATK↑ откладывается, пока edge-gate или heal-kit не расширят полосу.

## D-106 · 2026-12-11 · Mythmir: solo hero cannot clear chapters
- **Status:** Accepted
- **Area:** content | battle | liveops
- **SSOT:** docs/FULL-SPEC.md §4.1
- **Owner:** Andrew · content / battle
- **Related:** `D-090` / `D-096` edge no-death clears

### Context
После shop ATK~10 волны Mythmir снова ощущались слабыми: полный отряд проходит «в лёгкую», а один живой DPS (остальные слоты мёртвые) всё ещё брал отдельные волны. Нужна полоса «на тоненького» для tank·DPS·support **и** явный запрет соло-прохождения главы.

### Decision
1. HP-forward + enemy heal/shield bump на `mythmir_{1..5}_*` (атк почти без изменений, чтобы edge AutoPlay не сыпался).
2. Hotspot soft: `mythmir_1_f2`, `mythmir_4_f1`, `mythmir_5_f3` ближе к baseline — иначе mage/fighter теряют юнита на AutoPlay.
3. CI gate: `TestMythmir_SoloHero_CannotClearChapter` — один живой `shop_fighter_fire` (carryAlive mid-only) **не** выигрывает все 3 волны ни одной главы 1–5.
4. Edge gate без изменений: `TestMythmir_EdgeSquads_NoDeathClearAll` + starters clear-all.

### Consequences
Соло-ДПС не проходит главу; связка tank·DPS·support всё ещё без смертей/банок на AutoPlay. Mono3/no-heal AutoPlay FAIL остаётся soft (`TestMythmir_ChessMode_PassFail` TODO).

## D-105 · 2026-12-11 · Solo pitboss keeps 3v3 lane spacers
- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** none (presentation) · sim still `D-051` solo_boss_front + `empty_lane`
- **Owner:** Andrew · web-hud
- **Patches:** `paintSlots` `.is-empty-lane` spacer; fixed 3-slot ally/enemy arrays

### Context
Ch1 f3 (and other solo-front bosses) hid `empty_lane` with `display:none`, so the enemy half collapsed and the boss sat on the far edge while cats looked stretched vs a normal 3v3.

### Decision
1. `empty_lane` / missing slots stay in the flex track as invisible `.is-empty-lane` spacers (art cleared — no «пёс отдыхает»).
2. Live board always paints 3 ally + 3 enemy lane slots; boss remains **front** (nearest VS).
3. Sim / stage JSON unchanged (`solo_boss_front`).

### Consequences
Solo boss reads like 3v3: cats left trio, boss right front row. Mid/rear enemy columns are empty space.

## D-104 · 2026-12-11 · Incomplete squad (1–2) cannot enter battle
- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (collection stub UX · `D-031` / 3v3 presets) · tip via `showGateTip`
- **Owner:** Andrew · web-hud
- **Patches:** `gateSquadNeedsThree` on PvE/PvP entry; stop silent preset/starter swap

### Context
Active preset with 1–2 cats still reached load/fight because ensure* fell back to another full preset or starters.

### Decision
1. Battle entry (PvE load, PvP search/load, squad pick for fight) requires active preset **3/3**.
2. Incomplete → tip «доберите до 3 котиков в Отряде» (`showGateTip`); do not enter.
3. `ensurePvpSquad` / `ensureDungeonTestSquad` no longer steal another preset or invent starters for an incomplete active squad.

### Consequences
Empty/partial Отряд is editable; fights only with a full trio. Practice dojo squad unchanged.

## D-103 · 2026-12-11 · Отряд: autosave + lane Auto pools
- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (collection stub UX · `D-031` / `D-056`) · lane pools parallel bot `D-085`
- **Owner:** Andrew · web-hud
- **Patches:** Origin Team — drop Save CTA; `collectionAutopickSquad` lane pools + reshuffle

### Context
Save on Отряд duplicated persist already done on add/remove/clear. Auto always built the same support·fighter·tank trio.

### Decision
1. No «Сохранить» on Origin Team — lineup persists on add / remove / clear / reorder / Auto.
2. Auto fills тыл·центр·авангард from pools: `support|mage|ranger` · `mage|ranger|assassin|fighter` · `tank|fighter`.
3. Each Auto click prefers a new trio (avoid current ids, then shuffle within pools).

### Consequences
Player Auto can omit pure support or pure tank (same idea as bot `D-085`). §3 recommended tank+DPS+support unchanged for tactics copy.

## D-102 · 2026-12-10 · Коты: rail panes + doll slots
- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 / `D-028` (warehouse stub; client equip ≠ battle SoT)
- **Owner:** Andrew · web-hud

### Context
Origin Коты was stage + attack-cards only. Need doll equip slots and switchable right pane (cards / inventory / gear) without title chrome.

### Decision
1. Narrow hero stage; **8 stub slots** left/right (`HOME_SLOT_*`, cloak labeled «Перчатки»).
2. Vertical **rail**: Карты · Инв. · Шмот — no «Карты атак» / «Инвентарь» headers.
3. Right pane: cards (default on `navigate(home)`); inv = potions/runes/tokens (+ empty cells to `barnCapMax`, scroll); gear = equippable catalog via `equipItem`.
4. Reuse `equipItem` / `unequipSlot` / `syncHomeEquipDom` — no second warehouse.

### Consequences
SL presentation only. Battle still reads pendant/bow (§7.1), not HUD slots.

## D-101 · 2026-12-10 · Frost Light menus (светло-синее + единый color)
- **Status:** Superseded by D-112
- **Area:** hud
- **SSOT:** none (presentation) · continues `D-092` · **supersedes `D-100`** for menu chrome
- **Owner:** Andrew · web-hud
- **Patches:** `--mf-shell-*` light sky-blue stage; steel-blue borders; sky CTA; dark ink on light panels; chip/active = brighter sky

### Context
After Hearth Ember (`D-100`), Бои still felt broken (yellow raid + cyan prizes on brown). Andrew: main menus **light blue**, rest of chrome follows the same color system (not Axie cream).

### Decision
1. **Menu sky:** soft daylight blue `#d4e5f7 → #eaf3fb` (cool, not cream `#fffaf0`).
2. **Panels/surfaces:** white-blue `#f5f9fd / #e3eef8 / #ffffff`; text ink `#1a2a3c`, muted `#5a7a96`.
3. **Primary CTA:** sky `#4aa3ef → #2f7fd4`, text white, steel border, tablet radius (keep `D-100` shape).
4. **Ghost:** transparent + steel-blue border + dark ink.
5. **Chip / tab / toggle on:** brighter sky `#7ec8ff` family — same hue family as CTA (no orange/yellow candy on menus).
6. **Top chrome:** deeper blue `#1a3a58` so dock stays readable on light stage.

### Consequences
Menus read as one frost system. Live fight act yellow / board (`D-093`) unchanged. Hardcoded ember leftovers on individual screens get swept to tokens in the same pass.

## D-100 · 2026-12-10 · Hearth Ember menus + CTA (variant A)
- **Status:** Superseded by D-101
- **Area:** hud
- **SSOT:** none (presentation) · continues `D-092`
- **Owner:** Andrew · web-hud
- **Patches:** `--mf-shell-*` dusk hearth sky/panels; `--mf-shell-cta*` copper primary; `.mf-ox-btn` tablet (not pill); chip/active = teal accent only

### Context
Andrew chose redesign variant **A · Hearth Ember** for all menu backgrounds + buttons — drop residual Axie cream `#fffaf0` / blue `#2f6fd6` CTA that survived `D-092` tokens.

### Decision
1. **Menu sky:** warm dusk `#1e2a32 → #2a1f1a` (not pastoral teal-green cream).
2. **Panels/surfaces:** `#3a3028 / #2f2620 / #352a24`; text `#f2e8d8`, muted `#c4a882`.
3. **Primary CTA (`.mf-ox-btn`):** copper ember `#e07a3a → #c45c28`, text `#fff4e8`, border copper, **border-radius ~0.65rem** + thick bottom shadow (not Axie capsule).
4. **Ghost:** transparent + copper border + light ink text.
5. **Chip / toggle on / lang active:** teal `--mf-shell-accent` only — not primary CTA blue/green candy.

### Consequences
Screenshot distance from Axie Origin menus. Fight act yellow candy / live board (`D-093`) unchanged. Further art-heavy screens (home/breed plates) may still need follow-up passes. **Superseded by D-101** (Frost Light).
## D-099 · 2026-12-10 · Fight board full-width even lanes
- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** none (presentation) · continues `D-093`
- **Owner:** Andrew · web-hud
- **Patches:** live `#pfAllies`/`#pfEnemies` + `.pv-side`/`pv-units` grow to board edges; `space-between` slots

### Context
Practice/PvE/PvP 3v3 clustered at center (`flex: 0 1 auto` sides + board `justify-content: center`), leaving empty margins at screen edges.

### Decision
1. Arena/field: full width, no max-width cap, `space-between` around VS.
2. Each side `flex: 1 1 0`; unit slots `flex: 1` + `space-between` (cap ~9.5rem so cutouts don’t balloon).
3. Raid board stays full-width grid (already stretch).

### Consequences
Same facing / SoT / no pedestals (`D-093`). Gaps between cats grow on wide screens by design.


## D-096 · 2026-12-09 · Mythmir tighter edge (HP-forward)
- **Status:** Accepted
- **Area:** content | battle | liveops
- **SSOT:** docs/FULL-SPEC.md §4.1
- **Owner:** Andrew · content / battle
- **Related:** `D-090` edge clears, `D-042` clear-on-starters

### Context
После shop ATK~10 главы Mythmir снова ощущались «в лёгкую» без банок: волны короткие, таунт/хил не обязательны. Нужна полоса «на тоненького» при тех же 4 shop-связках tank·DPS·support.

### Decision
1. HP-forward bump ch1–5 (~+10–16% по главе), лёгкий ATK/shield на ch3–5 (round, без ceil-oneshot).
2. Hotspot soft: `mythmir_1_f2` HP ближе к baseline; `mythmir_5_f3` ATK cap 7 + HP trim — иначе AutoPlay mage/fighter/ranger теряют юнита.
3. Gate без изменений: `TestMythmir_EdgeSquads_NoDeathClearAll` (fighter/assassin/ranger/mage) — clear без смертей и без банок; AI taunt+cleanse как в `D-090`.

### Consequences
Длиннее волны → пропуск таунта/хила больнее. Числа в `content/stages/mythmir_{1..5}_*`; строка LiveOps.

## D-095 · 2026-12-09 · Status chips above heads (never cover hero)
- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** docs/FULL-SPEC.md §3.5
- **Owner:** Andrew · web-hud
- **Patches:** `.mf-status-row` above cutout; live overflow/padding; `fight-status-hud.mdc`

### Context
Buff/debuff chips sat inside the unit frame top and covered hero faces (practice screenshot).

### Decision
1. `.mf-status-row` anchors **above** `.mf-unit-frame` (`bottom: calc(100% + …)`, centered) in practice / PvE / PvP / raid.
2. Live lanes pad top + `overflow: visible` so chips are not clipped.
3. Rule: UI chrome must not cover the hero cutout body/face.

### Consequences
Status readability stays; art silhouette clear. Numbers still from server `statuses` (D-032).

## D-094 · 2026-12-09 · Fight load/victory plates transparent + cutout fit
- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** none (presentation) · D-076 / D-079 / D-093
- **Owner:** Andrew · web-hud
- **Patches:** `styles.css` end block under `html.mf-shell-mobile` / `html.mf-in-live-fight`

### Context
Cream/white HUD plates on practice/PvP/raid load and victory head/foot covered arena art. Live cutouts oversized — heads clipped by top chrome, feet by tray/stats.

### Decision
1. Load + victory chrome plates → transparent (ink text-shadow for readability); keep progress bar track only.
2. Live practice/PvP wells shrink (esp. shell landscape); hand height capped so arena keeps vertical room.
3. Victory squad thumbs `object-fit: contain` bottom-aligned; stat bodies semi-transparent ink.

### Consequences
Arena art readable through load/victory. Combat SoT unchanged.

## D-093 · 2026-12-09 · Fight board IP distance (ink arena · tray · no pedestals)
- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** docs/FULL-SPEC.md §0 · D-074 / D-075 / D-092
- **Owner:** Andrew · web-hud
- **Patches:** `styles.css` live-fight overrides under `html.mf-in-live-fight`

### Context
IP follow-up after D-092 chrome: live fight still read as pastoral free-standing cutouts on a meadow board (Axie-board silhouette). Need visual distance without changing combat SoT / facing / cutout arts.

### Decision
1. **Arena:** dusk ink/ember wash + desaturated stage art (no green pastoral ground tint).
2. **Units:** denser even 3-slot lanes; **no** copper pedestals / foot rings (Andrew rejected wells — noise under cutouts).
3. **Hand tray:** Mythfel ink panel + copper top rail; AP/end CTAs teal-ember (not competitor blue glass).

### Consequences
Screenshot-test vs competitor fight board should fail first glance via arena + tray, not floor chrome. Home composition + breeding C remain separate. Combat rules / server SoT / D-047 facing unchanged.

## D-092 · 2026-12-09 · Mythfel shell reskin + drop Axie/Origin naming

- **Status:** Accepted
- **Area:** hud | process
- **SSOT:** docs/FULL-SPEC.md §0 · D-069 / D-088
- **Owner:** Andrew · web-hud
- **Patches:** `--mf-shell-*` ink/ember tokens; `mf-origin*`/`mfAx*`/`wantsAxie*` → `mf-shell*`/`mfShell*`/`wantsMythfelShell`; skills + kickoff prompt de-Axie

### Context
IP review: highest risk was intentional 1:1 Axie Infinity Origin pastoral chrome (`D-069` kickoff). Need visual distance + remove Axie/Origin identifiers from code/docs while keeping dock/home IA.

### Decision
1. **Reskin chrome** to Mythfel **ink/ember**: dusk teal sky, copper borders, dark top bar, teal accent (not pastel blue→green→gold cream).
2. **Rename** public shell APIs/classes/ids away from Axie/Origin (`mf-shell-mobile`, `#mfShellTop`, `wantsMythfelShell`, …). Content `data-shell-x-*` / `mf-ox-*` screen BEM may remain until a later pass.
3. Docs/skills describe «Mythfel mobile shell», not competitor Origin.

### Consequences
Screenshot-test vs Axie Origin should read different chrome first. Fight composition distance → `D-093`. Home + breeding C remain separate follow-ups.

## D-091 · 2026-12-09 · Origin breeding interactive local demo (strip · yarn reveal)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §4.4.1 · wiki §7 · supersedes D-086 Soon-locked empty pads
- **Owner:** Andrew · web-hud
- **Patches:** `#mfOriginBreed` v10 — cat strip; pick→pads no dup; narrower pads; mid lore/token/chance; result yarn→fireworks+N=6 reveal

### Context
Andrew: сделать рабочей страницу «Скрещевание» — ряд героев как на Котах; клик заполняет ячейки без дублей; ячейки уже; центр lore → жетон → шанс; снизу результат; при успехе клубок → салют + карточка героя с N=6 (мифик по wiki).

### Decision
1. Remount Origin breed shell v10 with home-style 18-thumb strip; pick fills father then mother; duplicate toast; pad click clears.
2. Mid column: lore banner raised, `breed_token` qty, chance from `evaluateBreedingPair` (wiki §7 %).
3. Start spends `breed_token` and runs **local** success/mythic rolls (not Phase 6 SoT). Fail → result fail block; success → yarn; yarn open → overlay fireworks + hero + N=6 strongest parent cards (`card_power` ≈ atk+shield); mythic badge only if mythic.
4. Soft-launch QA bumps owned commons to **rank 9** + seeds tokens (`breedEnsureSlDemoRanks`) so same-element (8+) and cross-element (9+) both work. Child kit (local): dominant role (wiki §1.2 order) + random parent element → `shop_{role}_{element}` when present; mythic → N=6 + rarity; server resolve remains Phase 6.

### Consequences
D-086 Soon toast UI superseded. Client rolls are presentation-only — must not be treated as economy/nursery SoT. LiveOps `nursery_mythic_chance` / Breed RPC still Phase 6.

## D-090 · 2026-12-08 · PvE lobby: no node pick · wave strip · splash clear

- **Status:** Accepted
- **Area:** hud | content | battle
- **SSOT:** docs/FULL-SPEC.md §4.1
- **Owner:** Andrew · web-hud / content
- **Related:** `D-051` (layouts/AI), `D-042` (clear-on-starters)

### Context
Лобби Mythmir позволяло подсвечивать узел 2/3, хотя забег главы всё равно шёл с f1. Заставки закрывали арт плашками; солдаты визуально мельче котиков. Нужна сверка раскладок ch1–5 с `D-051` и чуть жёстче полоса после shop ATK ~10 (`D-071`).

### Decision
1. **Узлы = превью** — клик не выбирает старт; CTA «В бой» всегда `mythmir_{ch}_f1` / `entrance`.
2. Полоска волн **1·2·3** над узлами в Origin PvE + без opaque plate на нодах/заставке (текст по краям).
3. Live cutouts монстров = те же role wells, что у котиков (`D-048`); compact bump.
4. Ch2 f1 = боец·хил·лучник (починка раскладки). Мягкий bump HP/ATK солдат ch1–5 под clear-all стартерами; AutoPlay chess FAIL для mono/no-tank/no-heal **ещё открыт** (лог в `TestMythmir_ChessMode_PassFail`).
5. **Edge clears (2026-12-09):** четыре shop-связки `tank · DPS · support` (боец / убийца / стрелок / маг) проходят ch1–5 **без смертей и без банок** на AutoPlay (`TestMythmir_EdgeSquads_NoDeathClearAll`); AI поднимает taunt vs backline/pitboss и cleanse stun после таунта. Полоса «на тоненького» — низкий остаток HP на части волн.

### Consequences
`ORIGIN_PVE_V=6`; `content/stages/mythmir_*` retune; FULL-SPEC §4.1 вход с f1. Закрытие chess-gate AutoPlay (mono/no-heal must fail) — ещё открыт.

## D-089 · 2026-12-08 · Shop currencies: золото (soft) + рыбки (IAP premium)

- **Status:** Accepted
- **Area:** economy | hud
- **SSOT:** docs/FULL-SPEC.md §2.5 · §5
- **Owner:** Andrew · web-hud
- **Patches:** Origin shop prices/labels; topbar 🐟 yarn; `breed_token` art; FULL-SPEC display names

### Context
Shop showed soft spends as «рыбки» while premium `yarn` was «пряжа». Andrew: soft = **золото**, premium (real money) = **рыбки**; heroes/potion packs 100 soft; pass / breed token / gold sack 1000 premium.

### Decision
1. Internal IDs stay `fish` (soft) / `yarn` (premium).
2. Player-facing RU: soft **золото**, premium **рыбки** (EN: gold / fish).
3. Soft-launch Shop: commons + potion ×10 = **100 золота**; pass + `breed_token` + gold sack = **1000 рыбок**.
4. Topbar shows both soft gold and premium fish.

### Consequences
IAP / yarn packs grant «рыбки». Gold sack spends рыбки → grants soft золото. Wiki/LiveOps prices for older fish/yarn tables may lag until retuned.

## D-088 · 2026-12-08 · Origin pastoral shell on full web (not only phone)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; IA ids unchanged — D-025 / D-067; MVP scope D-066)
- **Owner:** Andrew · web-hud
- **Patches:** `wantsAxieHomeShell()` always on; `docs/skills/web-hud-mobile.md`

### Context
Origin load/victory/shells lived behind `max-width: 1024` / APK (`D-069`/`D-070`). Desktop web still showed Stitch desk, so Andrew could not see the pastoral design fullscreen in the browser.

### Decision
1. Soft-launch web HUD = **Origin pastoral** on all viewports (same `html.mf-origin-mobile` + land chrome).
2. Landscape-first + portrait rotate gate stay (`D-070`).
3. Stitch desk path is not the live soft-launch UI while this holds.

### Consequences
Phone/APK and desktop browser share one Origin stage. Density still follows Origin land CSS; no second desktop IA.

## D-087 · 2026-12-03 · Minimal login + QA energy 6/10 + trio starters

- **Status:** Accepted
- **Area:** hud | economy | process
- **SSOT:** docs/FULL-SPEC.md §0 / §5 · D-066
- **Owner:** Andrew · web-hud
- **Patches:** Origin-minimal `#viewLogin`; QA login1–4 kit v3 = tank/fighter/support + 9999 fish; daily energy free **6** / pass **10**; QA instant refill-on-empty; shop buy → cats/отряд (no auto-18 grant)

### Context
Andrew: minimal login with cats art; QA accounts start with 3 heroes and buy more; energy 6 without pass / 10 with; never hard-stop tests when energy hits 0.

### Decision
1. Replace stitch login stage with pastoral Origin card (login/password + register tab).
2. LiveOps / MVP caps: free energy 6, pass 10 (bowls+tickets share the same daily energy numbers for SL HUD).
3. QA `qaStartTrio` skips `ensureOriginElvenRosterOwned`; purchased shop cats append to roster + team/home refresh.
4. QA spend path refills to cap when empty.

### Consequences
Smoke must re-login QA (kit migrate via `qaKitV=3`). Non-QA still blocked at 0 energy.

## D-083 · 2026-12-02 · PvP bot MM lanes (tank|fighter · DPS · backline)

- **Status:** Accepted
- **Area:** battle | hud
- **SSOT:** docs/FULL-SPEC.md §4.2 · D-070
- **Owner:** Andrew · web-hud
- **Patches:** `rollPvpOpponentTeam` — unique random 3: `(tank|fighter)` · any DPS · `(ranger|mage|support)`

### Context
Solo bot MM must reshuffle each search, but keep a readable lane triangle (front pressure · mid damage · back utility) instead of always forcing tank+support.

### Decision
Bot opponent = three distinct shop cats: front `tank|fighter`, mid any of `fighter|assassin|ranger|mage`, back `ranger|mage|support`. Resampled every bot MM find.

### Consequences
Player recommended preset stays §3 (`tank + DPS + support`). Bot-only composition can omit pure tank or pure support.

## D-086 · 2026-12-03 · Origin breeding Soon-locked layout (empty pads)

- **Status:** Superseded by D-091
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §4.4.1 · supersedes D-084 interactive pick UI
- **Owner:** Andrew · web-hud
- **Patches:** `#mfOriginBreed` v5 — centered mid banner + mix/bonus copy; meta stats row above CTA (АТК/ЗЩ/ЖИЗ/СК); larger empty parent pads; pick/start toast «Скоро будет доступно»

### Context
Andrew: center tip + mix description; drop info cards to CTA; one-row stats; bigger pads; empty «выберите котика»; click → Soon (no live pick yet).

### Decision
1. Remount Origin breed shell v5; remove egg cradle from mid.
2. Pads stay empty; clear `breedFatherId`/`breedMotherId` on sync.
3. Parent click / start → `toast("Скоро будет доступно")`; start button disabled.
4. Keep token chip + fantasy tip copy (card mix → stronger + bonuses).

### Consequences
Superseded by `D-091` interactive strip + local demo yarn reveal. Stitch nursery binds may still exist under the shell hide.

## D-085 · 2026-12-03 · Bright cats + shared role silhouette + ch2 wolf cel

- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** docs/FULL-SPEC.md §6 · D-048 / D-047
- **Owner:** Andrew · web-hud / art
- **Patches:** cat-heroes portraits+battle brightened (`?v=cel29`); CSS lift `.mf-battle-cutout--cat`; `data-role` on practice/PvP/yard units; ch2 wolves → cel2 faceleft (`?v=cel2`)

### Context
Cats read gloomier than new cel monsters; board sizes drifted (missing `data-role`); Andrew wants ch2 wolves cartoon too.

### Decision
1. Lift cat hero art (file modulate + CSS brightness/saturation on battle cutouts).
2. Paint `data-role` on live cutout cards (pitboss → tank well) so cats and monsters share D-048 silhouette ladder.
3. Remake ch2 ice wolves to cel2 facing left; leave dungeon/raid plates alone.

### Consequences
All Mythmir ch1–5 soldiers use cel2. Size parity depends on role attribute — keep setting `dataset.role` on new board painters.

## D-084 · 2026-12-03 · Origin breeding interactive local stub (no Soon veil)

- **Status:** Superseded by D-086
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §4.4.1 · D-082 / D-030
- **Owner:** Andrew · web-hud
- **Patches:** `#mfOriginBreed` v4 — smaller parent pads + genotype/rank/stats under cats; mid banner raised; Soon veil removed; picker = all 18 commons; local incubate via existing `breedStartRitual` + `breed_token` spend

### Context
Andrew: shrink parent blocks, show genotype + rank 8 + stats under each cat, allow picking any of 18, raise center block, remove «Скоро» so the flow can be QA'd.

### Decision
1. Drop Origin Soon veil / toast lock (supersedes D-082 §3 Soon-locked UI).
2. Parent pads shrink; under each: rank, gene purity/status, ATK/HP/DEF/SPD.
3. Soft-launch demo seeds shop commons to **rank 8** + balanced allocated stats + starter tokens so pair evaluates as breedable.
4. Parent picker lists **all 18** `shop_*` (via `ensureOriginElvenRosterOwned`). Start spends `breed_token` when local ritual fills a crib.
5. Still **HUD stub**: client incubate/claim is not Phase 6 server SoT for mythic kit.

### Consequences
QA can walk parent pick → start → incubate locally. Phase 6 must replace client roll with server authority.

## D-082 · 2026-12-02 · Origin dock «Скрещевание» + breed_token shop

- **Status:** Accepted · UI Soon veil **Superseded by D-084** (dock + `breed_token` shop remain)
- **Area:** hud | economy
- **SSOT:** docs/FULL-SPEC.md §4.4.1 · §5 · D-030 / D-067 / D-070
- **Owner:** Andrew · web-hud
- **Patches:** Origin dock 6-col (Коты → **Скрещевание** → Отряд…); `#mfOriginBreed` Axie-like stub; Shop `breed_token` replaces small fish bag; `breeding` out of `MVP_HIDDEN_TABS`

### Context
Andrew wants a visible breeding entry on Origin mobile between Cats and Squad, a new page without Stitch nursery chrome, Axie-like two-parent layout plus a breeding token, and the shop small bag slot swapped for that token.

### Decision
1. Origin dock only (not `#appNav` / locked D-033 NAV): insert `breeding` between `home` and `collection`.
2. Unlock `breeding` on mvp_beta (same pattern as `battle_hub` / D-070) so dock navigate does not redirect to News.
3. New Origin shell `#mfOriginBreed`: two parent pads + heart cost + egg + beige «Начать скрещевание»; whole page Soon-locked (grid veil + «Скоро»); **no live breed** (D-030). **→ Soon veil removed in D-084.**
4. Barn mat + Origin shop SKU `breed_token` (50 fish) replaces «Маленький мешок» / `fish_pack_s` on Origin shop list.

### Consequences
Breeding is a soft-launch HUD stub, not Phase 6 live nursery. Desktop Stitch nursery path unchanged when Origin chrome is off.

## D-081 · 2026-12-02 · Origin top potion qty + pass claim-all for fights

- **Status:** Accepted
- **Area:** hud | economy
- **SSOT:** docs/FULL-SPEC.md §3.4 · §5 (pass ACTIVE) · D-052 / D-080
- **Owner:** Andrew · web-hud
- **Patches:** `#mfOriginTop` v4 grid + 3 potion pills; Origin pass activate unlocks catch-up + Claim All → barn mats

### Context
Pass Activate / Claim All felt dead on Origin SL; fight potions exist (D-080) but warehouse qty was invisible in the top chrome. Dock buttons looked uneven once potions needed space.

### Decision
1. Activate pass on Origin/APK always enables local ACTIVE stub, unlocks free track to day 15, elite catch-up unchanged.
2. Claim All grants free+elite for days 1–15 into barn (`potion_*`) and refreshes topbar counts.
3. Top chrome: even dock grid + three potion qty chips (heal / energy / cleanse) before energy/gold.

### Consequences
Soft-launch warehouse can fill fast after one Activate+Claim All. Real IAP pass still preferred when MVP API is up.

## D-080 · 2026-12-02 · Soft-launch fight potions · heal / cleanse / +AP

- **Status:** Accepted
- **Area:** battle | hud
- **SSOT:** docs/FULL-SPEC.md §3.4 · §10
- **Owner:** Andrew · web-hud
- **Patches:** `usePvpFightPotion` local resolve; cartoon `.pv-act` chrome; FULL-SPEC §3.4/§10

### Context
Fight act panel still looked like old dark Stitch chrome. Tray potions only decremented qty + toast — sim rejects `ActionPotion` («Phase 1 slice»). Andrew locked SL effects: green = 30% max HP to lowest-HP ally; blue = clear 1 debuff on random debuffed ally; yellow = +1 AP.

### Decision
1. Cartoon cream/amber act column shared by practice / PvE / PvP / raid (`.pv-act`).
2. Soft-launch: apply potion effects on `state.battle` locally (heal/cleanse/energy) with FX events; warehouse spend best-effort; ≤1/id loadout unchanged (D-052).
3. When battle-sim implements `ActionPotion`, HUD should switch to SubmitAction and drop local mutate.

### Consequences
Client is temporary SoT for potion outcomes until sim lands. Cleanse with no debuffs does not consume the bottle.

## D-079 · 2026-12-02 · Compact Origin victory (all modes)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; D-076 cream skin kept as palette)
- **Owner:** Andrew · web-hud
- **Patches:** shared `.mf-vic` shell for `#viewPveVictory` / `#viewVictoryHall` / `#viewPvpVictory`; drop Stitch tall cards

### Context
Victory screens still used Stitch hall/tall cards (`h-[500px]`) + cream paint (D-076). On Origin landscape (~960×430) squad art collapsed, text overlapped, and Practice/PvE/PvP looked like three different forms.

### Decision
1. One compact `.mf-vic` layout for Practice / PvE / PvP: head · 3 mini horizontal cards · loot+CTAs.
2. Hero thumb fixed ~4.4×5.1rem; stats as a 3-col strip; no XP bars / flourishes / gothic panels.
3. Hide Origin top/dock + `#appNav` while any victory view is open.

### Consequences
Bind IDs (`pveVic*`, `data-win`, `data-col`) preserved. Dungeon/raid `#viewResultWin` unchanged this pass.

## D-078 · 2026-12-02 · Home deck: rebake plates + live bottom desc

- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** none (presentation; card numbers from `content/cards` / `card-effects.json`)
- **Owner:** Andrew · web-hud
- **Patches:** `scripts/build-attack-cards.mjs` rebake 108; home `mf-atk-card--live-desc`; cel14 cutouts

### Context
Коты home deck cropped old 420×560 plates (`object-fit: cover` top) so name/effect vanished; baked «3 урона» lagged catalog (~8–10 ATK). Several cat cutouts moth-eaten after navy flood.

### Decision
1. Shop attack webp = **new illust style** (cel portrait / dark bg, no elven chrome frame). `tank-fire` / `fighter-fire` / `support-water` keep prior 1024 kits; others get new cel15 plates.
2. Home + fight hand: CSS bottom wash + live `title_ru` / `effect_ru` from catalog (`D-038` Rejected → superseded for HUD desc).
3. No compose chrome (`D-050` still paused).
4. Moth-eaten cats: solid green-screen regen → chroma cut → fill true interior holes → `?v=cel14`.

### Consequences
Коты/hand show new illustrations + live 8–12 dmg/heal text. Catalog = HUD helper. Elven framed rebake is not the live card face.

## D-077 · 2026-12-02 · MVP test: all 18 shop commons owned

- **Status:** Accepted
- **Area:** hud | economy (client test grant only)
- **SSOT:** docs/FULL-SPEC.md §1.1
- **Owner:** Andrew · web-hud
- **Patches:** `ensureOriginElvenRosterOwned` always (not apk-local-only); Home/Отряд call before roster paint; §1.1 bullet

### Context
Origin «Коты» showed most elven-18 thumbs locked/`is-locked` (only starters owned). Andrew: for MVP testing every cat must be available now.

### Decision
1. Soft-launch / MVP Beta HUD treats all `HERO_CHEST_POOL` (18) as **owned** via silent `grantShopHero` after login and before Home/Отряд render.
2. No lock styling / disabled thumbs for missing commons; shop may still label «Куплено».
3. Client-only — not inventory SoT; remove or replace with server grant when beta inventory lands.

### Consequences
Home thumbs + Отряд roster selectable for all 18. Economy / yarn purchase path unchanged for already-owned.

## D-076 · 2026-12-02 · Live board facing lock + transparent fight chrome / Origin victory

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; facing D-047)
- **Owner:** Andrew · web-hud
- **Patches:** `CAT_NATIVE_FACE_LEFT` (left-bias only); stage BG under top chrome; plate-kill scoped off `.pf-arena.w-full`; Origin cream victory all modes

### Context
PvE board: allies needed face-right lock; top HUD looked black even when `background:transparent` (header sits *above* `.pf-arena`, so `main.bg-surface` showed through); ch1 dogs kept blue/black plates because a “header pill” rule matched `.pf-stage > .w-full` which also hits `.pf-arena.w-full`; victory still used gothic Stitch hall.

### Decision
1. Ally column → face **right** via `applySpriteFacing` + `CAT_NATIVE_FACE_LEFT` listing only left-authored elven-18 battle cutouts (pixel-mass check; native-right tanks/ranger-fire stay out).
2. `applyPracticeFightBackdrop` paints location art on `.pf-stage` too; live fight makes `#viewPracticeFight > main` transparent so top chrome shows the plate.
3. Never style `.pf-stage > .w-full …` for unit wells — scope header pills to `.w-full.bg-surface-container-lowest/90` only; cutout wells stay `background:transparent`.
4. Victory (PvE / practice hall / PvP / result) on Origin mobile: pastoral cream panels + `fight-arenas/pve.webp` backdrop (drop boss-hall gothic).

### Consequences
`fight-facing.mdc` updated. Smoke: allies `data-face=right`, foe art-well `background` transparent, header band shows arena pixels.

## D-075 · 2026-12-02 · Fight board polish — Origin arenas, no head labels

- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** none (presentation; facing still D-047)
- **Owner:** Andrew · web-hud / art
- **Patches:** `fight-arenas/*` + redrawn `pve-fight/ch*`; hide lane pills; taller hand; `DUMMY_NATIVE_FACE_LEFT` empty

### Context
Axie board (D-074) still had Stitch dark arenas, lane/role pills over heads, wrong dummy facing (oak/totem listed native-left while authored right), and a too-short card tray.

### Decision
1. Redraw live arenas to Origin pastoral plates (`stitch-assets/fight-arenas/` + chapter PvE variants).
2. No lane/role labels above heads — vitals under feet only.
3. Keep cutouts free of plates; left→right / right→left via `applySpriteFacing` (dummies default native-right).
4. Raise `--mf-hand-h` so attack cards read on short landscape.

### Consequences
`fight-facing.mdc` updated. Victory screens unchanged.

## D-074 · 2026-12-02 · Axie-board live fight (cutouts face center)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; facing still D-047; cutouts D-037)
- **Owner:** Andrew · web-hud
- **Patches:** `styles.css` Axie board; `showView` → `mf-in-live-fight`; battle art flood-alpha

### Context
Live practice / Mythmir / PvP still read as Stitch unit cards with baked sprite plates — crooked vs Origin shells. Need Axie Infinity–like board: free-standing heroes/monsters facing each other, keep cards + FX.

### Decision
1. Live fight views strip Origin chrome (`mf-in-live-fight`) and Stitch unit plates.
2. Sprites stand on pastoral arena with ground shadow; left→right / right→left via existing `applySpriteFacing`.
3. Same board for practice · PvE (reuses practice HUD) · PvP. Hand / end-turn / idle breathe unchanged.

### Consequences
Victory/result screens untouched this pass. Remaining RGB arts flood-cut to RGBA under `/battle/`.

## D-073 · 2026-12-02 · Single Origin chrome + Хранитель → main hub

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; uses existing `news` route — D-067)
- **Owner:** Andrew · web-hud
- **Patches:** `#mfOriginTop` v3 (profile+nav+wallet one row); `#mfOriginHub` on `viewNews`

### Context
Two chrome rows (dock + resource bar) wasted landscape height. Need one bar; profile «Хранитель» should open a hub with news and PvE/PvP portals.

### Decision
1. One fixed top chrome: avatar/name (hub) · 5 nav · energy/gold · settings.
2. Tap «Хранитель» → `navigate("news")` Origin shell: **large news block** (update feed) on top + bottom portals **PvP · Mythmir PvE · Боевой пасс (магазин)**. No new NAV id.

### Consequences
Padding uses `--mf-origin-chrome` only. Legacy dual-bar DOM rebuilt on load (`data-v=3`). Hub shell remounts on `data-hub-v` bump.

## D-072 · 2026-12-02 · Origin top menu + 18-hero lobbies (shells)

- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** none (presentation; IA ids unchanged — D-025 / D-067); card **numbers** = `D-071`
- **Owner:** Andrew · web-hud / art
- **Patches:** Origin CSS top dock; practice/team/pass/shop/pve/pvp shells; attack-card art dedupe; `docs/skills/web-hud-mobile.md`

### Context
Landscape side-dock felt wrong; «Бои» modes done, but practice/PvE/PvP/pass/team/home still mixed Stitch leftovers. Attack plates for starters duplicated; need full 18 heroes in shop/practice.

### Decision
1. Origin game menu = **top** horizontal dock (not side/bottom). Resource bar under it.
2. Home: thumbs top row; nameplate on art; full-body cutout + attack cards visible.
3. Practice: no separate «Отряд» block; pick from all **18** commons. Team: left presets/slots · right 18. Pass: horizontal reward track + claim CTA bottom. Shop lists all 18. PvE/PvP = Origin shells (Stitch guts hidden).
4. Art: unique N=6 plates per starter kit (dedupe); expand cel 18 ongoing. Balance numbers → `D-071`.

### Consequences
Portrait still rotate-gate. Remaining heroes/cards cel redraw continues. Client remains not SoT of damage.

## D-071 · 2026-12-02 · Shop attack cards retune ~10 HP hit scale

- **Status:** Accepted
- **Area:** liveops | content
- **SSOT:** `docs/FULL-SPEC.md` §2.3 / §3; `docs/game-wiki.md` (ATK ≈ HP units)
### Context
Wiki/gear assumed card hits ~2–10 in HP units while L1 heroes sit ~28–50 HP; shop kits still clustered ~3–6 ATK (mean ≈3.3), so fights felt chip-damage long relative to HP grid (D-024).
### Decision
Retune all `content/cards/shop_*.json` (108×6 kits): cost-1 singles mostly **8–12** ATK (mean ≈10); cost-2 finishers **12–14**; multi-hit **5×2** (total ≈10); shield/heal amounts scaled to same band. HUD overlay regenerated via `scripts/gen-card-effects.py`.
### Consequences
LiveOps row in `liveops/CHANGELOG.md`. Wiki HP/card scale note patched (`docs/game-wiki.md` §3). Client/sim read content JSON; no new tags/mechanics. Further enemy PvE tuning may follow if TTK drifts.

## D-070 · 2026-12-01 · Origin HUD landscape-first + «Бои» modes hub

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; IA ids unchanged — D-025 / D-067; MVP scope D-066)
- **Owner:** Andrew · web-hud / android
- **Patches:** `docs/skills/web-hud-mobile.md`; Origin CSS `mf-origin-land`; `#mfOriginBattles`; Android `sensorLandscape`

### Context
Portrait Origin column (`max-width: 430px` + bottom dock) letterboxed landscape. Soft-launch modes were split (sheet / hidden `battle_hub`). Andrew: modes belong on «Бои»; vertically nobody will play.

### Decision
1. Origin/APK chrome is **landscape-first**: `html.mf-origin-land` → full-bleed stage, **left side dock**, compact top bar. Portrait shows rotate gate (`#orientGate`).
2. Dock «Бой» + Home CTA → `battle_hub` Origin shell with 3 modes: Practice · Mythmir PvE · PvP (`#mfOriginBattles`). `battle_hub` removed from `MVP_HIDDEN_TABS`.
3. Android activity `screenOrientation=sensorLandscape` (was `fullSensor`).

### Consequences
Phone/APK smoke targets ~844×390 landscape. Portrait is gate-only, not a second designed UI. PvE/PvP lobby Origin shells beyond hub still follow D-069 Phase 1.

## D-069 · 2026-12-01 · Mobile = Axie architecture + Mythfel cel arts (not Stitch desk)

- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** none (presentation; IA nav ids unchanged — D-025; MVP scope D-066)
- **Owner:** Andrew · web-hud / art
- **Patches:** `docs/skills/web-hud-mobile.md`; `docs/skills/art-cel-mvp.md`; `#mfAxHome` shell

### Context
Текущие Stitch/desktop формы Mythfel на телефоне кривые (на Home видны в основном карты атак). Нужен рабочий mobile resolution для теста practice · Mythmir PvE · PvP. Etalon арта — cel `tank-fire-v3`. Andrew: **не** чинить наш layout — брать архитектуру Axie Infinity mobile и подставлять наши арты; меню отличим позже.

### Decision
1. Phone/APK = **Axie Infinity Origin mobile UI frame** (pastoral chrome, top resource bar, **bottom dock**, inventory-detail stage) — **not** a reskin of Mythfel Stitch top-tabs/12-col desk.
2. Content/art = Mythfel only; style bible = cel `tank-fire-v3` (`docs/skills/art-cel-mvp.md`). No Axie IP/brand/crypto/NFT names in UI.
3. Chrome: `html.mf-origin-mobile` + `#mfOriginTop` / `#mfOriginDock` / `#mfAxHome`. `#appNav` hidden on phone/APK; `NAV` ids still drive `navigate()`.
4. Art MVP pass: 3 starters + their attack cards + practice/Mythmir monsters used in MVP — not full catalog.

### Consequences
Agents follow `web-hud-mobile` + `art-cel-mvp`. Desktop Stitch may remain for wide screens until replaced. Nav IA rename/differentiate from Axie = later task. D-068 density rules remain; this supersedes “preserve Mythfel screen composition on phone”.

## D-068 · 2026-11-30 · Phone/APK mobile density + no brand strip

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation / process; IA unchanged — D-025 / D-065)
- **Owner:** Andrew · web-hud
- **Patches:** docs/skills/web-hud-mobile.md; PHONE/APK CSS in `client/web-hud/public/styles.css`; Android `AppTheme` dark NoActionBar

### Context
MVP Android APK (Capacitor) показывал белую системную полосу с «Мифиус» (Light ActionBar) и desktop-scale HUD на телефоне. Нужна плотность как у mobile auto-battler эталона (Axie Infinity — **только UX density**, без бренда/арта/крипты) при сохранении Mythfel дизайна и nav IA.

### Decision
1. Android shell: dark `Theme.AppCompat.NoActionBar` + splash/bg `#110D0B` — без ActionBar-title «Мифиус».
2. Phone ≤767px portrait + `html.apk-local` / `body.apk-local`: скрыть `.mythfel-brand`, компактные tabs+settings, rem-scale 14px, stack сеток/aside — **без** смены `NAV` / `#appNav` IA.
3. Агентный процесс: skill `docs/skills/web-hud-mobile.md` (роль `web-hud`).

### Consequences
Дальнейшие экранные правки мобилки — только PHONE/APK CSS (+ skill DoD), не второй nav и не Unity.

## D-067 · 2026-11-27 · MVP Beta Nav IA slice + экран News (поверх D-033)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/nav-ia.md; docs/FULL-SPEC.md §1.1, §6
- **Owner:** Andrew · design / web-hud
- **Patches:** D-033 (только под флагом `feature_flags.mvp_beta`; Full/SL IA без изменений)

### Context
Под `D-066` (MVP Beta) часть экранов из `D-033` (Ферма, Крафт, Склад, Питомник, Таверна, Рынок, Аукцион, Походы, Гильдии, рейтинги данжей/рейдов/гильдий) перенесена в Этап 2 (Full). В MVP нужен узкий nav и отдельный экран **Новости** (`news`) с описанием Большого обновления и закрепом для TG-канала.

### Decision
1. Базовый массив `NAV` (`D-033`) остаётся каноном Full/SL (`mvp_beta=false`).
2. При `feature_flags.mvp_beta === true` отображается MVP-срез:
   - `pass` (Боевой пропуск)
   - `character` (Дом Хранителя: `home`, `collection`)
   - `trade` (Магазин: `shop` напрямую, без subtabs)
   - `combat` (Бои: `practice`, `pve`, `pvp`)
   - `ratings` (Рейтинги: `rating_players` напрямую)
   - `friends` (Друзья: `chat_friends`, `chat_global`)
   - `knowledge` (База знаний: `codex`, фильтр только MVP-темы)
   - `news` (Новости: route `/news`, `#viewNews`)
   - Кнопка Настроек (`settings`, `/settings`) в chrome сохраняется.
3. Прямой переход на скрытые post-beta маршруты при `mvp_beta=true` переводит на `news` с подсказкой про Этап 2 (не пустая заглушка «Скоро»).

### Consequences
+ Ноль ломки Full/SL `NAV` и существующих smoke-проверок. + Игрок в бете видит только рабочие MVP-экраны и понятный roadmap в `Новости`.

## D-066 · 2026-11-27 · MVP Beta scope (срез 1) vs Full post-beta

- **Status:** Accepted
- **Area:** process | economy | liveops
- **SSOT:** docs/FULL-SPEC.md §1.1, §5 (MVP limits), §14
- **Owner:** Andrew · design
- **Branch:** `cursor/mvp-beta-dad5`

### Context
Нужен узкий бета-срез для Telegram + Web + APK/iOS, уже текущего soft-launch §1 (таверна/рынок/аукцион/гача-банки/ads/«Скоро»). Полный контент репо остаётся на этап 2 после беты. Q&A Andrew 2026-11-27.

### Decision
**Этап 1 — MVP Beta MUST**
- Режимы: tutorial; practice 3v3; PvE 3v3 ≈**30** узлов; PvP ranked 3v3; PvP **unranked** 3v3; friendly duel (инвайт/ссылка).
- Мета: команды/пресеты; коллекция; прокачка **котов R1–R8** (account-level XP track — нет); рейтинги + **сезоны ~28д** + призы (titles/frames/cats/fish/yarn); реплеи ≤**10**; чат; настройки; минимальный кодекс; **Новости** in-game + закреп TG-канала про Full update.
- Магазин: прямая продажа котиков + боевой пасс. **Гача-банки (`gacha_jar`) в MVP нет.**
- Пасс (пакет **C** + финал): free track + premium; лимиты **free 3 PvE / 5 PvP**, **pass 4 PvE / 10 PvP** (не ×2→6 из §5 SL); ×2 cat rank XP на ACTIVE; cosmetics на треке; **завершение пасса → 1 случайный кот (server RNG)**. Ads — **нет**.
- Daily quests — **да** (отдельно от мисок/билетов).
- Зелья в бою — да (≤1/type). Стартовый грант §5.1 — да.
- Валюты: soft **Мифиус / MIFOUS** (= `fish` brand, wiki §10); premium `yarn` IAP. Тикер **`$MIFOUS`** зарезервирован как имя мем-коина; **on-chain в MVP не шипится**; NFT нет; сила боя / MMR за коин не покупается (анти-P2W). Модель интеграции ончейна — отдельный D-0xx позже.
- Платформы: Telegram (bot/Mini App) · Web · Android · iOS; **кросс-плей один MM-пул**. Auth: device/TG + **email link**.
- RU+EN.

**Этап 2 — Full (только News/backlog в этой ветке)**
Ферма, питомник, гильдии/клан-босс, данжи/рейды, таверна/рынок/аукцион, shop-гача/pity, Steam/PC, расширенный кодекс и пр. уже сделанное + доработки.

**Не делать в MVP билде:** включать post-beta системы «заодно»; client SoT боя; крипту/NFT в матчмейкинге.

### Consequences
- Агенты режут фичи по §1.1 + этот D-id; soft-launch §1 остаётся целью Full/SL, не путать с MVP Beta.
- Пасс-лимиты 4/10 и финальный random cat — LiveOps/`feature_flags.mvp_beta`; SL-числа §5 (6/10, jars, ads) не подставлять в MVP без нового D-0xx.
- Nav IA MVP-срез и экран News — отдельные задачи web-hud после этого lock.
- Сезонные призы (Top1 / 2–10 / 11–100 / 101–1000 / participation) — LiveOps season table; без покупки победы.

## D-065 · 2026-11-26 · Web HUD телефон: портретный режим, rotate gate снят

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (адаптив)
- **Owner:** Ирина (product) · web-hud
- **Supersedes:** D-036

### Context
Телефон в портрете показывал только rotate gate, а при альбомном просмотре 16:9-стейдж (`#app`) делал формы мелкими. Продуктовый запрос: играть с телефона в портрете, формы те же, размеры под экран меньше.

### Decision
- Rotate gate (`#orientGate`) **не показывается**. `syncOrientGate()` в `public/app.js` только ставит `aria-hidden`.
- Портрет телефона (`max-width: 767px`, `orientation: portrait`) — отдельный блок **PHONE PORTRAIT** в конце `public/styles.css`: `#app` заполняет высоту, компактная шапка (brand + chrome, tabs с горизонтальным скроллом), меньшие шрифты и отступы, multi-col сетки → 2 колонки, `grid-cols-12` → стек, бой: стороны стекаются (враги сверху, союзники снизу).
- Состав, IA и логика экранов не меняются. Альбом и десктоп не затрагиваются.

### Consequences
- Новые portrait-правила допустимы **только** внутри блока PHONE PORTRAIT (≤767px); планшетный блок `≤768px portrait` остаётся как был.
- Отдельного mobile-shell нет (D-012 в силе): это тот же web-hud, адаптированный под портрет.
- QA: Device mode 390×844 / 360×740 / 430×932 + 844×390 (альбом) + 1280×800 (десктоп без изменений).

## D-064 · 2026-11-26 · Походы: «Готов» → пустая расстановка 4×3 → боты добирают

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (HUD UX; механика боя без изменений)
- **Owner:** Andrew / web-hud
- **Patches:** D-063 (данж 3v3-центр superseded: данж = тот же 12-cell 4×3)

### Context
После Ready 4/4 центр открывал расстановку уже заполненной. Данж по D-063 показывал отдельный 3v3-ростер; рейд — 12. Продукт: **одинаково** — пати 4 игрока × 3 котика, каждый ставит своих трёх.

### Decision
1. Кнопка пати: **«Готов»** (статус — «готов»).
2. После «Готов» 4/4 и **данж**, и **рейд** открывают одну доску **12 пустых** ячеек (4×3).
3. Ставить только героев из команды справа (`dungeonDeployPoolIds`); у игрока лимит 3 слота.
4. С ботами / соло-stub: игрок ставит первым; «Готово» — боты добирают пустые → бой.
5. В бою каждый управляет своими 3 котиками (крыло справа); боты — своими (общие правила хода). Боевое ядро данжа пока stub 3v3 на крыле игрока.

### Consequences
+ Паритет данж/рейд по расстановке. − Legacy `[data-dungeon-form-panel]` после Ready скрыт.

---

## D-063 · 2026-11-26 · Данж: расстановка после Ready + портреты в строе

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (HUD UX; механика боя без изменений)
- **Owner:** Andrew / web-hud

### Context
Рейд после Ready 4/4 меняет центр на «Состав легиона». Данж оставлял только дропдаун «Выбор команды». Слоты легиона резали арт до полоски `h-9` — аватарки почти не видны. Карточки рейда не показывали роль/элемент/HP как данж.

### Decision
1. Данж после Ready 4/4 — центр «Расстановка 3v3» (ростер как practice «Доступные Герои»); «Готово» гейтит «В путь».
2. Карточки строя (данж + легион) — **bust** (грудь/голова): `h-36` + `object-position: center 12%`, не full-body / не полоска `h-9`.
3. Рейд-слоты — тот же chrome, что данж: роль · элемент · имя · HP (`formationDisplayForTemplate` / `formationBustCardHtml`).
4. Порядок строк легиона сверху вниз: саппорты → стрелки/маги → убийцы/бойцы → танки. Правый данж-стрип остаётся 3-col (Тыл·Центр·Авангард), без отдельной полоски выбранных в центре.

### Consequences
+ Паритет данж/рейд по Ready→строй и по данным карточки. + Аватарки как practice. − Старт данжа без «Готово» в центре закрыт.

---

## D-062 · 2026-11-26 · Бои: одна вкладка «Походы» (данж+рейд)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/nav-ia.md; docs/FULL-SPEC.md §6
- **Owner:** Andrew / web-hud
- **Patches:** D-033 (combat subtabs: drop `boss_raid`)

### Context
Лобби данж/рейд уже общее (`viewBossDungeon`). Две subtab «Данж» и «Рейд» дублировали вход. Нужно одно имя и без отдельной страницы рейда.

### Decision
1. Subtab label: **«Походы»** (EN *Expeditions*) — одно слово поверх данж+рейд. Альтернатива «Данжи/Рейды» отвергнута как длинная для chrome.
2. Из `NAV` combat убрать `boss_raid`. Route `boss_dungeon` = канон; `boss_raid` и soft-path «рейд» = alias → тот же лобби с фильтром Рейд.
3. Вход с вкладки «Походы» открывает фильтр **Все**. Фильтры Данж/Рейд внутри лобби остаются.

### Consequences
+ Один пункт меню. − Legacy `#viewBossRaid` HTML может остаться скрытым (load chrome adopt). Рейтинги Данжи/Рейд не трогаем.

---

## D-060 · 2026-11-25 · Mythmir/dungeon clear-band + golden refresh

- **Status:** Accepted
- **Area:** liveops | battle
- **SSOT:** docs/FULL-SPEC.md §4.1; liveops/CHANGELOG.md
- **Owner:** Andrew / liveops+battle

### Context
Soft-launch CI: golden turn/frames drift; ch1 solo boss HP 95 (<100 layout); `mythmir_3_f2` / `dungeon_scarlet_short_2` and ch5 ghost soldiers unbeatable on starter AutoPlay (D-042 clear-all).

### Decision
1. Refresh golden `starters_vs_test_yard_1` → turn 6 / 36 frames.
2. Baron HP 95→110; nerf ch3 assassin-tank wave + scarlet short_2 copy; nerf ch5 f1/f2 ghost sustain so tank·DPS·support AutoPlay clears.

### Consequences
+ Clear-all / golden green again. − Ghost/ch3 soldiers slightly easier for humans too.

## D-059 · 2026-11-25 · Shop: 18 героев × 6 карт (вместо 12×72)

- **Status:** Accepted
- **Area:** content | battle
- **SSOT:** docs/FULL-SPEC.md §2.1, §5 Shop
- **Owner:** Andrew / content

### Context
CI `TestShopCardCosts_MatchWikiSnapshot` ждал 72 карты (12 A/B героев). В content уже elven-18: 6 ролей × fire/water/wind = 108 карт; старые `shop_*_a/b` удалены.

### Decision
1. Shop SL SoT = **18** templates × **6** parts = **108** `card_shop_*`.
2. Smoke costs / N6 / catalog assertions переведены на новые id; support не обязан иметь backline-атаку.

### Consequences
+ Тест совпадает с живым контентом. − Player wiki ещё может описывать A/B — отдельный wiki-pass.

## D-061 · 2026-11-25 · Live PvP: один бой, очередь ходов, таймер 30с

- **Status:** Accepted
- **Area:** battle | hud
- **SSOT:** docs/FULL-SPEC.md §3.2, §3.6, §8.2
- **Owner:** Andrew / battle+web-hud

### Context
Два аккаунта через `/api/dev/pvp/mm` (D-057) матчились, но каждый клиент звал свой `CreatePvP` → разные battleId/HP/ходы. P2 по-прежнему добивал AI (`AdvancePvEBots`). Таймер хода был только на practice HUD.

### Decision
1. `CreatePvP` **идемпотентен по `matchId`**: оба seat’а получают один battle.
2. MM отдаёт `seat` (0|1) + одинаковые `team1`/`team2` (первый в очереди = P1).
3. `humanP2:true` → AI на P2 **не** крутится; ходы строго P1↔P2 (§3.2).
4. `GetBattle` + poll + `seat` в `SubmitAction`; hand только своему seat.
5. Серверный deadline **30с** на ход (`turnDeadlineUnix` / `turnLeftSec`); просрочка = auto `endTurn`. HUD `#pvTimer`.

### Consequences
+ Синхрон двух экранов на soft-launch QA. − Dev MM всё ещё in-memory (не Nakama). Bot-stub PvP без изменений (AI P2).

## D-058 · 2026-11-25 (уточнено 2026-11-26) · Unspent energy на endTurn не даёт milk drops

- **Status:** Accepted
- **Area:** battle
- **SSOT:** docs/FULL-SPEC.md §3.3–3.4
- **Owner:** Andrew / battle

### Context
Изначально `endTurn` писал `MilkDrops += Energy`. Первый фикс снизил это до `+1` капли на каждый `endTurn` с остатком энергии, но пустые ходы без атак всё равно за 6 раундов выбивали 2 Milk Burst → к раунду 8 получались `5/5 AP` и `9` карт в руке (по 3 на кота вместо 2, вылезают за лоток).

### Decision
Неиспользованная энергия на `endTurn` просто сгорает (`Energy = 0`) и **не** начисляет `MilkDrops` / `BonusE` / `BonusDraw` (§3.3: «Unused energy не переносится»). `MilkDrops` начисляется только через явный `Keep`. Сброс руки / discard / redraw без изменений (§3.3).

### Consequences
`battle/internal/sim/action.go`; FULL-SPEC §3.4; regression `TestMilk_UnspentEnergy_NoCarryOrRunaway`.

## D-057 · 2026-11-25 · Арена: тумблер заглушки бот-MM вместо «кросс-плей»

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (HUD stub tooling; кросс-плей §0 без изменений)
- **Owner:** Andrew / web-hud

### Context
Кнопка «Пул: кросс-плей» на арене была декоративной. Поиск всегда через клиентский stub `rollPvpOpponentTeam`. Нужен ручной тумблер, чтобы выключить заглушку и проверить реальный пул двумя аккаунтами.

### Decision
1. Заменить pill на `#arenaBotMmToggle` («Боты: вкл/выкл»), default **вкл** (`mythfel_sl_pvp_bot_mm`).
2. Вкл → прежний локальный stub. Выкл → `POST/GET /api/dev/pvp/mm` (in-memory очередь, не Nakama).
3. CTA поиска во время поиска = «Отмена».

### Consequences
+ Можно гонять bot-MM и player-MM с одной кнопки. − Dev-очередь живёт только в процессе HUD-сервера.

## D-056 · 2026-11-25 · Коллекция: сначала команда, потом ростер (как practice)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (HUD UX; механика отрядов — D-054)
- **Owner:** Andrew / web-hud

### Context
На Коллекции сборка шла «котик слева → слот справа». Это расходилось с Тренировкой (тап ростера кладёт в отряд) и путало при 4 командах на доске.

### Decision
1. Сначала выбирается **активная команда** справа (`colPresetIndex`: клик по карточке / слоту / «Команда N:»).
2. Тап котика слева **добавляет** в первый пустой слот активной команды (тыл→центр→авангард) или **снимает**, если он уже в этой команде.
3. Тап заполненного слота справа — очистка слота. DnD на слот сохраняется. Составы по-прежнему независимы (D-054).

### Consequences
+ Один порядок с practice. − Нет «выбрал котика → ткнул конкретный слот» без DnD; замена = убрать, потом добавить. Autopick пустых пресетов — только на первый seed сессии, не при очистке отряда.

## D-055 · 2026-11-25 · Коллекция: доска 4 отрядов 2×2 без скролла

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (HUD layout; механика отрядов — D-054)
- **Owner:** Andrew / web-hud

### Context
Вертикальный список 4 карточек на Коллекции требовал скролл; шапка карточки дублировала бейдж режима и поле имени.

### Decision
1. Правый блок `#colTeams` — единая сетка **2×2** (PvE·PvP / Данж·Рейд), без `overflow` скролла списка.
2. Шапка ячейки в одну строку: фиксированная метка `Команда N:` + editable `input` названия + `n/3`.
3. Слоты с заполненным котом — аватар-кроп (`object-fit: cover`, `object-position: top`), не full-body contain.

### Consequences
+ Все 4 отряда видны сразу. − На узкой высоте слоты компактнее (аватарки). Follow-up: mobile/landscape denseness check.

## D-054 · 2026-11-25 · Коллекция: 4 именованных отряда (PvE · PvP · Данж · Рейд)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (`collection`)
- **Owner:** Andrew / web-hud
- **Supersedes:** D-031 (только число/имена редактируемых отрядов)

### Context
На SL в Коллекции были 2 живых пресета (PvE + PvP), хотя D-031 / §6 говорили «3 отряда». Нужны отдельные связки под режимы: PvE, PvP, данж, рейд — без запуска live данж/рейд-боя и без превышения `presets[5]`.

### Decision
1. Редактируемых отрядов на SL = **4**: имена по умолчанию `PvE` · `PvP` · `Данж` · `Рейд` (`COL_SQUADS` / `COL_SQUAD_NAMES`).
2. Cap модели `presets[5]` без изменений; 5-й слот остаётся резервом / later.
3. Составы независимы (один котик может стоять в нескольких командах). Persist — local stub (`mythfel_sl_collection`), не SoT боя.
4. Не реализовывать live данж/рейд/clan-boss из этого экрана (soft-launch scope).

### Consequences
+ UI Коллекции / yard picker / PvP arena list показывают 4 пресета. − Backend SavePreset по-прежнему later. Follow-up: привязка режима боя к индексу пресета на сервере.

## D-053 · 2026-11-24 · Hand select → commit turn (all live modes)

- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** docs/FULL-SPEC.md §6 Battle HUD
- **Owner:** Andrew / web-hud

### Context
Карты в soft-launch fight HUD игрались сразу по тапу; эталон tray («ЗАВЕРШИТЬ ХОД» + glow) подразумевает набор выбранных карт и один commit. Нужен один UX во всех live-режимах (practice / Mythmir PvE / PvP / wire).

### Decision
1. Тап / hotkey 1–6 **выбирает** карту (toggle + amber glow); карта остаётся в руке.
2. AP HUD показывает остаток после резерва выбранных; нельзя выбрать сверх текущего energy.
3. **ЗАВЕРШИТЬ ХОД** / Space×2 / timeout: по очереди `playCard` (сервер SoT + FX), затем `endTurn` → ход врага (таймер / opp throw) как раньше.
4. Авто-бой по-прежнему играет карты сразу (без очереди выбора).
5. Targeting: по-прежнему `targetId:""` → server TargetRule (`D-050` / §6 pause на ручной aim).

### Consequences
`client/web-hud` `handSelection` + `commitHandSelectionAndEndTurn`; FULL-SPEC §6. Симулятор без batch API — клиент шлёт последовательные SubmitAction.

## D-052 · 2026-11-24 · Fight tray unify · no Keep button · potions ≤1 loadout

- **Status:** Accepted
- **Area:** hud | battle
- **SSOT:** docs/FULL-SPEC.md §3.4 Potions, §6 Battle HUD
- **Owner:** Andrew / web-hud

### Context
Live fight footer (PvP / practice / PvE) был неровным: правый act выше карт, у webp-плашек пустой «подвал» из-за stretch `height:100%`, Keep в tray путал, а HUD брал в бой весь склад зелий (2/1/2) вопреки §3.4 ≤1/potionId.

### Decision
1. Единый блок рука + правый act (AP · ЗАВЕРШИТЬ ХОД · авто · 3 баночки) во всех soft-launch live-режимах; act **закреплён у правого края** footer/console (`margin-left: auto`), рука заполняет остаток — без прыжка при смене числа карт.
2. Карты руки: размер от `--mf-hand-h` × 2:3, без stretch-подвала; `object-fit: cover` top.
3. Кнопка **Keep** снята с SL HUD (PvP / practice / wire). Механика Keep в симе §3.4 **не** удаляется.
4. Loadout зелий в бой: `min(1, warehouse)` на каждый potionId (хил / энергия / очищение); склад может хранить больше.

### Consequences
`client/web-hud` tray HTML/CSS/JS; FULL-SPEC §3.4 / §6. Симулятор `potionSet` уже капил ≤1/id.

## D-051 · 2026-11-21 · Mythmir wave layouts + shared bot energy budget

- **Status:** Accepted
- **Area:** battle | content | hud
- **SSOT:** docs/FULL-SPEC.md §4.1
- **Owner:** Andrew / battle
- **Supersedes:** f3 layout table of `D-042` (energy/AI notes for heal-starve still apply)

### Context
Нужны новые раскладки волн 1–5, общий пул энергии ботов (солдаты cost1; масс-атака босса cost2 = один удар; leftover солдатам по нужде), таунт→stun от питбосса, thorns-poison у зомби, dodge ~1/4 у призраков, UI «Волна 1·2·3».

### Decision
**Layouts (lane 0=front→2):** ch1 f1 три бойца; f2 танк+2 лучника; f3 соло-босс **фронт**. ch2 f1 боец·хил·лучник; f2 три лучника (`center`+taunt); f3 хил·босс·хил. ch3 f1 боец·танк·боец; f2 убийца·танк·убийца; f3 танк·босс·танк + масс bleed cost2. ch4 солдаты HP≈support; f1/f2 боец·убийца·боец (два вида бойца); f3 убийца·некро·убийца + масс poison cost2; hit vs zombie → +1 poison attacker. ch5 dodge 25% ghosts; f1 танк·боец·хил; f2 боец·хил·боец; f3 танк·босс·хил. **Energy:** shared side pool; mass boss card cost 2 = one hit; cannot double-cast 2E at 3E. Pitboss hit on taunter → `stun` 1 (cleanse removes). HUD: persistent wave 1·2·3 strip on live Mythmir fight.

### Consequences
`content/stages/mythmir_*`, `sim/ai.go` / `effects.go` / `targeting.go` (`center`), web-hud wave strip, campaign tests. `D-042` clear-on-starters CI remains.

## D-048 · 2026-11-20 · Live cutout silhouette by role

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6
- **Owner:** Andrew / web-hud

### Context
На live-борде cutout’ы читались разного «роста»: assassin выше fighter/tank, вражеские манекены выше союзников из‑за разных art-well (`h-40` vs `aspect-[2/3]` ~16rem) и разного fill артов при `object-fit: contain`.

### Decision
**Locked (live cutouts only):** визуальный силуэт по `data-role` — assassin/mage < ranger < support < fighter < tank; все роли крупнее прежнего baseline. Размер через art-well `--mf-role-h` / `--mf-role-w` (не `transform` на спрайте — высокий арт ассасина не должен перегонять танк по голове). **Монстры (солдаты/боссы) и манекены** — та же шкала и те же wells, что у котиков-героев по роли. Lobby/портреты с фоном — без шкалы.

### Consequences
`styles.css` role wells on `#pfAllies` + `#pfEnemies` / PvP / yard; rule `.cursor/rules/fight-silhouette.mdc`; skill `web-hud.md`.

## D-047 · 2026-11-20 · Live board facing: left→right, right→left

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6
- **Owner:** Andrew / web-hud
- **Supersedes:** board half of `D-040` (type-only «cats always right» on the enemy column)

### Context
Часть cutout’ов смотрела от центра: неверный `*_NATIVE_FACE_LEFT` (Мурка/Тень зеркалились зря; ch1 `fighter-h` не зеркалился) и PvP-коты справа оставались «вправо» по `D-040`.

### Decision
**Locked (live board / load roster):** колонка слева → face **right**; колонка справа → face **left** (к центру). Тип юнита не важнее стороны. Flip только если native ≠ desired (`CAT_`/`DUMMY_`/`MONSTER_NATIVE_FACE_LEFT`). Новый арт: вносить в `*_NATIVE_FACE_LEFT` **только** если файл нарисован влево. Вне боя (дом/магазин) котики по-прежнему вправо.

### Consequences
`paintSlots` / `pvpUnitCard` / `battleLoadFigureHtml` / `desiredSpriteFace(side)` — side-first. `D-040` остаётся для non-board type default + flip helper. Rule: `.cursor/rules/fight-facing.mdc`.

## D-050 · 2026-11-20 · Pause attack-card chrome compose

- **Status:** Accepted
- **Area:** hud | content
- **SSOT:** docs/FULL-SPEC.md §6
- **Owner:** Andrew / web-hud

### Context
Compose chrome (`D-045` / `D-049`) в превью оставался кривым (слоты/арт/руна). Выбор цели атаки в UI тоже отложен.

### Decision
**Pause:** вернуть цельные webp-плашки в руке/дом-колоде. Клиент шлёт `playCard` с пустым `targetId` — как раньше. Карты с `TargetRule=backline` (тыл) продолжают резолвиться на сервере. Ручной выбор цели / новый chrome — отдельная задача.

### Consequences
`D-045` → `Superseded by D-050` (HUD presentation). Механика §2.3 / §3.4 без изменений.

## D-046 · 2026-11-20 · Live fight: idle breathe on every unit

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (presentation; MF-149)
- **Owner:** Andrew / web-hud

### Context
В ch3/ch4 монстры «дышали», а котики и юниты с elemental aura казались статичными: CSS-класс `.aura-*` перетирал `animation` у `.idle-breathe-*`.

### Decision
**Locked:** любой живой cutout в live-fight HUD (practice / Mythmir PvE / PvP / yard wire) проходит через `decorateBattleUnitIdle`: idle breathe обязателен. Aura (filter pulse) — опционально в **том же** `animation` list; ch3/ch4 baked-glow монстры без aura. Мёртвые — без idle.

### Consequences
`battle-fx.js` задаёт combined inline animation; CSS `.aura-*` / `.idle-breathe-*` не ставят свой `animation`. Skill `docs/skills/web-hud.md` + `.cursor/rules/fight-idle-breathe.mdc`.

## D-045 · 2026-11-20 · Attack cards: one chrome + live data

- **Status:** Superseded by D-050
- **Area:** hud | content
- **SSOT:** docs/FULL-SPEC.md §6
- **Owner:** Andrew / web-hud

### Context
Карты атаки в HUD были цельными webp-плашками (рамка+название+арт+описание+AP). Правки текста/энергии требовали перерисовки арта; служебные filename-строки попадали в кадр.

### Decision
Одна нейтральная рамка (`chrome`) на все классы; название, описание, cost и иллюстрация подставляются из данных (`card-effects` / бой) поверх chrome. Стихия — позже только CSS tint (`data-element` / `--mf-card-tint`), не отдельные рамки. Иллюстрации на переходный период — кроп центра из старых плашек (`illust/`).

### Consequences
Paused — см. `D-050`. Механика §2.3 без изменений.

## D-044 · 2026-11-20 · Cursor: always-on Ponytail ruleset

- **Status:** Accepted
- **Area:** process
- **SSOT:** none (agent process; не механика FULL-SPEC)
- **Owner:** Andrew / orchestrator

### Context
Нужен набор «lazy senior / минимальный полный дифф» из [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail). Хуки Cursor требуют Node (`node …/cursor-hooks.js install`); на машине Node нет.

### Decision
Подключить **rule-only** вариант: `.cursor/rules/ponytail.mdc` (`alwaysApply: true`), текст с upstream. Mythfel SSOT (`FULL-SPEC`, antifailure шлюз, роли `docs/AGENTS.md`) не отменяется. Уровни `/ponytail lite|full|ultra|off` недоступны, пока нет hooks+Node.

### Consequences
Новые чаты в этом workspace получают Ponytail. Чтобы переключать уровни — поставить Node, клонировать ponytail и `node scripts/cursor-hooks.js install --project`, затем удалить `ponytail.mdc` (rule и hooks — альтернативы).

## D-043 · 2026-11-18 · Poison: постоянный стек +1/тик; random_enemy

- **Status:** Accepted
- **Area:** battle | content
- **SSOT:** docs/FULL-SPEC.md §3.4 · §3.5 · §4.1
- **Owner:** Andrew / battle

### Context
Ch4 питбосс: убийцы травят случайных бойцов; яд не должен спадать по duration, только копиться и усиливаться. После смерти убийц некромант рвёт тыл, пока фронт под DoT.

### Decision
**Poison (LOCKED):** `duration` игнор → 0; тик наносит `stacks` урона, затем `stacks++`; снятие только cleanse/mint. **`targetRule: random_enemy`:** seeded pick среди живых (stealth filter); taunt не редиректит (spread DoT). Ch4 f3: 2 assassin `random_enemy`+poison; necro heal, пока живы убийцы, иначе `backline` охота (AI).

### Consequences
Shop assassin poison cards наследуют тот же стек. Wiki/HUD tip ch4 обновлены. Clear-all на стартерах остаётся CI-гейтом.

## D-042 · 2026-11-18 · Mythmir f3: тактические расстановки питбоссов

- **Status:** Accepted
- **Area:** battle | content
- **SSOT:** docs/FULL-SPEC.md §4.1
- **Owner:** Andrew / battle

### Context
Волна 3 всех глав была однотипной (танк·питбосс·саппорт). Нужен «режим шахмат»: разные угрозы и приоритеты целей на стартерах танк·DPS(backline)·хил; без тактики — поражение.

### Decision
Зафиксировать f3-расстановки (sim lane 0=фронт→2=тыл): **1** соло-босс центр + pierce (пустые фланги `empty_lane`); **2** босс фронт + 2 хила; **3** танк·босс·танк; **4** 2 poison-убийцы + некромант-тыл; **5** танк·рубящий босс·хил. AI support предпочитает heal по раненым; P1 AutoPlay смещает приоритет на `backline`, если жив вражеский support. Wiki + layout/clear tests обновлены.

### Consequences
HUD не рисует `empty_lane` (класс `.hidden` — Tailwind `flex` иначе оставляет «пёс отдыхает»). Clear на стартерах — CI-гейт **по каждому уровню** на полном tank·DPS·heal (attrition carry отдельно). Солдаты: высокий HP + щиты танков, ATK↑ с гл.3–4 — без хила/танка больно (retune 2026-11-18 #2). Ch1 fighter art = `fighter-h` (не `fighter-b`/ch3). Ch2/питбосс: chip-heal soft + **reserve 1 E** so heal pack cannot starve pitboss attack (не +1 E глобально). Ch5 Гул: HP 95 + backline slash / cleave (retune 2026-11-18).

## D-041 · 2026-11-18 · Fatality overlay: вид цели, не всегда «котик»

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §3.5
- **Owner:** Andrew / web-hud

### Context
`D-032` зафиксировал красный fatality «КОТИК ОТДЫХАЕТ» на любом мёртвом юните. На practice/PvE/данжах/рейдах это врёт: манекены и монстры тоже показывали «котик».

### Decision
Один хелпер `unitFatalityLabel`: **котик** (герои/PvP) → «котик отдыхает»; **practice dummy** (`bot_practice_*`) → «манекен отдыхает»; **бот-монстр** (PvE/данж/рейд, фракции `D-039`) → «{вид} отдыхает» — `пёс` (dogs/red_dogs), `волк`, `зомби`, `призрак`. CSS по-прежнему uppercases. Не трогать `#appNav` / SoT боя.

### Consequences
Мёртвый «Пёс-щитоносец» → «ПЁС ОТДЫХАЕТ»; манекен → «МАНЕКЕН ОТДЫХАЕТ». Wiki/codex синхронизированы. `D-032` остаётся про щит/статусы; текст смерти уточнён здесь.

## D-040 · 2026-11-17 · Sprite facing: герои вправо, враги влево

- **Status:** Superseded by D-047 (live board / load roster side rule)
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (презентация)
- **Owner:** Andrew / web-hud (MF-170)

### Context
Арт cutout/портретов смотрит в разные стороны. В бою союзники слева / враги справа должны смотреть к центру. На остальных формах котики всегда вправо, манекены и PvE-монстры — влево. Старый путь `.battle-load-figure.is-enemy img { scaleX(-1) }` зеркалил всех врагов на load (ломая PvP-котов и уже «левых» манекенов) и не покрывал live fight.

### Decision
Locked type-facing: **cat heroes → right**; **practice dummies + PvE monsters/soldiers/pitbosses → left** on every form. Implement via one helper (`applySpriteFacing` / `spriteFaceHtml`) + CSS `.mf-sprite-face.is-flipped` (`scaleX(-1)` on a wrapper so MF-149 idle breathe on `img` still works). Flip only when native art face ≠ desired (`ART_NATIVE_FACE_LEFT`). Cutouts without BG stay fight-only (`D-037`); framed portraits only flip facing. Do not change `#appNav` / `#appSubTabs` (`D-025`).

### Consequences
Practice/PvE boards look toward center. PvP enemy cats stay facing right (they are cats). New assets: add to `ART_NATIVE_FACE_LEFT` only if authored facing left.

## Шаблон (копировать)

```markdown
## D-0XX · YYYY-MM-DD · Краткий заголовок

- **Status:** Proposed | Accepted | Rejected | Superseded by D-0YY
- **Area:** battle | economy | hud | liveops | process | content
- **SSOT:** `docs/FULL-SPEC.md` §N | none
- **Owner:** @who

### Context
Что было неясно / какие варианты.

### Decision
Что выбрали (1–5 предложений).

### Consequences
Плюсы, минусы, follow-up задачи. Что *не* делаем.
```

---

## D-039 · 2026-11-17 · Мифмир: 5 глав × 3 волны, HP/смерть, усталость

- **Status:** Accepted
- **Area:** battle | content | liveops
- **SSOT:** `docs/FULL-SPEC.md` §4.1
- **Owner:** Andrew / battle+content (MF-163)

### Context
Нужна ясная кампания Мифмир: фракции врагов по главам, карты атак солдат/питбоссов, баланс без шмотков на стартерах, правила между волнами (HP / смерть) и post-fight усталость.

### Decision
1. **5 глав × 3 уровня:** солдаты → солдаты → питбосс+солдаты (`mythmir_{ch}_f{1..3}`).
2. **Фракции:** 1 обычные псы · 2 северные волки · 3 красные псы · 4 зомби · 5 призраки (таблица §4.1).
3. **Между уровнями одной главы:** живые → полный HP; мёртвые не воскресают (`CreatePvE.carryAlive`).
4. **Усталость** после win/lose: таверна или 5–10 мин; SL = stub (`pve_fatigue_stub`).
5. Баланс: каждый питбосс clearable стартерами tank+fighter+support без gear/potions.

### Consequences
Stage JSON + campaign/wiki синхронизированы с фракциями. Клиент не SoT урона/наград. Follow-up: жёсткий fatigue-gate и LiveOps числа без смены ядра.

## D-038 · 2026-11-17 · Attack-card text = live overlay (not baked art)

- **Status:** Superseded by D-078 (home live bottom desc; fight hand still plate-only / D-050)
- **Area:** hud | content | liveops
- **SSOT:** none (откат HUD overlay → partial return on home)
- **Owner:** Andrew / web-hud

### Context
Баланс D-035 ломал цифры на PNG/WebP пластинах. Пробовали live overlay поверх арта.

### Decision
**Rejected (Andrew, 2026-11-17):** оверлей выглядит плохо (мелкий текст / чужой пергамент). Текст эффекта снова **только на арте**. Playable SoT = content JSON; пластины с устаревшим текстом правит Andrew вручную — список: `docs/stitch-prompts-d035-tank-support-retune.md`.

### Consequences
HUD без overlay until `D-078` (home). Каталог `card-effects.json` / `gen-card-effects.py` — helper + rebake input.

## D-037 · 2026-11-17 · Cat-hero без фона только в live-бою

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (презентация); none (механика боя)
- **Owner:** Andrew / web-hud (MF-148)

### Context
Полноростовые портреты героев пришли с чёрным студийным фоном. Cutout (прозрачный PNG) нужен, чтобы котик стоял на арене в бою. Если тем же cutout кормить heroes / collection / home / lobby / load — ломается «карточка с фоном как была».

### Decision
**Без фона (RGBA cutout) — только в live-режиме боя:** `practice_fight`, `pvp_fight`, `battle` (и аналогичные fight HUD). Путь: `/stitch-assets/cat-heroes/battle/{slug}.png` через `catHeroBattleArt()`.  
**Все остальные формы** (heroes, collection, home/hero, practice lobby, load, victory, inspector…) — портреты **с фоном** из `/stitch-assets/cat-heroes/{slug}.png` через `catHeroArt()`. Не подменять дефолтный путь cutout’ом.

### Consequences
Два набора ассетов на героя. Новые экраны по умолчанию берут art **с фоном**, пока явно не fight HUD. Меню/orientGate не затрагиваются (`D-025`, `D-036`).

## D-036 · 2026-11-17 · Web HUD телефон = только landscape

- **Status:** Superseded by D-065
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (адаптив); none (механика боя)
- **Owner:** Andrew / web-hud (MF-145)

### Context
На soft-launch phone UI не должен быть portrait-first. Prefs уже фиксировали: телефон — горизонтально; портрет — rotate gate. Нужен locked id, чтобы агенты не плодили portrait media queries / второй «mobile shell».

### Decision
Web HUD на **телефоне** — только **landscape** (~16:9, цели ≈844×390 / 812×375). В phone portrait — **rotate gate**, не playable portrait UI. Это адаптация того же wide web-hud, **не** отдельный mobile/tablet shell (`D-012` остаётся: native/отдельные шеллы — после wide web). Меню/subtabs IA не менять (`D-025` / `D-033`). Реализация CSS/gate — **MF-145** (не дублировать в design-load задачах).

### Consequences
- Design-load / screen import: формы landscape; не писать portrait-first layout и не трогать `#appNav` / `#appSubTabs` chrome.
- QA smoke phone: landscape viewport; portrait → gate.
- Follow-up CSS только у MF-145 owner, пока задача открыта.

---


## D-035 · 2026-11-17 · Tank/Support late-finish card retune

- **Status:** Accepted
- **Area:** liveops | content | battle
- **SSOT:** docs/FULL-SPEC.md §2.1; `content/cards/shop_tank_stone_*`, `shop_support_water_*`
- **Owner:** Andrew / content+liveops

### Context
Когда в конце боя остаются танк+хил, щит/heal ≫ poke (Tank A почти без ATK, Support A без атаки) → stall до Mouse Hour.

### Decision
Пакет **Recommended** (числа в content JSON; арт не регенерить — playable SoT = JSON + wiki text / HUD AP meta):
- Tank A: shields −1…−2; `back` = guard bash atk4+shield5; `tail` atk6 + fragile 1
- Tank B: pierce eyes 5 / back 7; headwear shield 5; `tail` backline **cost 1**
- Support A: heal eyes 5 / muzzle 4 / back 2; `tail` = smite atk4 + heal 2 self (1 attack face)
- Support B: muzzle heal 3; back heal 2; ears atk 3; `tail` atk 5 · `lowest_hp` · weak 1

Роли читаются как раньше (A = wall/heal, B = pierce/buff); finish без превращения в DPS.

### Consequences
+ Late tank+heal закрывается картами. − Цифры на старых PNG/WebP артов могут расходиться с SoT до регена арта. Practice stage `practice_dummy_1` синхронизирован.


## D-034 · 2026-11-17 · Practice lobby: танк всегда справа

- **Status:** Accepted
- **Area:** hud
- **SSOT:** `docs/FULL-SPEC.md` §4.2 (+ §2.1 sim lanes)
- **Owner:** @andrew

### Context
На «Тренировка» снова рисовали строй L→R как фронт→тыл (танк слева). Визуально танк оказывался сзади относительно VS/манекенов. Уже чинили в #143 (`PRACTICE_VISUAL_LANES = [2,1,0]`), потом откатили в dojo UX («front→back lanes»).

### Decision
Locked: lobby + victory paint L→R = **тыл · центр · авангард** (танк справа). `practiceSquad` / CreatePvE остаются sim `lane 0..2` = фронт→тыл. Константа `PRACTICE_VISUAL_LANES = [2,1,0]` — единый remap; не приравнивать visual index к sim lane без Andrew + новый `D-0xx`.

### Consequences
+ Совпадает со stitch empty/fight и кодексом додзё. − Нельзя «упрощать» отрисовку до `[0,1,2]`. Регресс = баг, не новый дизайн.

## D-033 · 2026-11-15 · Locked IA меню (порядок primary/subtabs)

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6; docs/nav-ia.md
- **Owner:** Andrew / web-hud

### Context
Нужен финальный порядок основного меню soft-launch. Предыдущая IA (`D-029`) держала МИФМИР top-level и сваливала чаты/рейтинги/кодекс в Гильдию.

### Decision
Locked primary (порядок): Боевой пропуск → Дом Хранителя → Торговля → Бои → Гильдии → Рейтинги → Друзья → База знаний. Subtabs — как в `docs/nav-ia.md` / `NAV` в `app.js`. Мифмир уходит под Бои (`battle_hub` + `pve`/`practice`/…). Chrome один (`D-029`) остаётся. **Дальше меню не менять** без Andrew + новый `D-0xx` + патч nav-ia + §6.

### Consequences
+ Стабильный IA для SL. − Новые primary (Рейтинги/Друзья/База) = существующие views/stubs. Supersedes IA-часть `D-029` (не chrome).

---

## D-032 · 2026-11-15 · Боевой HUD: щит / статусы / fatality

- **Status:** Accepted
- **Area:** battle | hud
- **SSOT:** docs/FULL-SPEC.md §3.5, §6 (`Battle`)
- **Owner:** web-hud + battle

### Context
В бою на карточках был только HP (+ щит текстом). Нужны: шкала щита при танк-баффе, иконки баффов/дебаффов с ходами, вспышка снятых дебаффов при cleanse, серые карты при stun/sleep, fatality «КОТИК ОТДЫХАЕТ». В PvP враг не должен видеть, кого бафнули щитом.

### Decision
Клиент рисует серверные `statuses` / `shield` / `events` (не считает бой). Щит = отдельная шкала; **PvP:** шкала щита только у союзников. Дебаффы/баффы/cleanse-clear / смерть — видны всем. `statediff`: `playable=false` при stun/sleep; cleanse/mint эмитят `statusOp:clear`.

### Consequences
+ Читаемый бой без клиентского SoT. − Fog щита пока только HUD (не redaction в payload) — follow-up: redact `shield` врага в statediff по viewer side.

---

## Индекс известных (до заведения журнала)

| Id | Тема | Где канон |
|---|---|---|
| D-001 | Единый цикл колоды draw/discard во всех режимах | FULL-SPEC §3 |
| D-024 | HP grid / gear color sets retune | `liveops/CHANGELOG.md`, wiki |
| D-026 | eyes/ears → active cards, N=6 | FULL-SPEC §2.3, `stitch-prompts-eyes-ears-active.md` |

*(Полные ADR для D-001…D-026 не восстанавливать задним числом — только индекс. Новые = полные записи ниже.)*

---

## D-031 · 2026-11-15 · Коллекция на SL = HUD stub + roster из профиля

- **Status:** Accepted (число отрядов → `Superseded by D-054`)
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (`collection`); §1 cap 15 / presets×5
- **Owner:** web-hud

### Context
Экран `collection` был пустой Stitch-оболочкой («Пусто»×12), с фейк БМ/рангом прайда/резонансом % вне FULL-SPEC; bind искал несуществующие `.roster-list`. Риск принять клиентский power за SoT.

### Decision
На SL коллекция = **HUD stub**: ростер из `profile.cats` (как home — shop×12, D-027; farm вне боевого грида); редактируемые отряды 3v3 local (+ persist; cap presets[5] в модели) — число/имена: **D-054** (PvE · PvP · Данж · Рейд); фильтры роль/поиск. Без client SoT урона/наград. БМ / «резонанс %» / «Ранг V прайда» — не показывать как live. Серверный SavePreset — later. Каталог: `collection-stub.json` + `GET /api/dev/collection`.

### Consequences
+ Можно собрать связки для smoke. − Пресеты не SoT боя до backend. Follow-up: SavePreset RPC.

---

## D-030 · 2026-11-15 · Скрещивание на SL = HUD stub

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §4.4.1, §6 (`breeding`)
- **Owner:** web-hud

### Context
Экран `breeding` (Stitch altar) выглядел как live nursery: фейковый шанс %, мифик-родители, инкубатор/claim, мёртвый wiring (`data-action` ≠ bind). Риск принять клиентский roll/награду за SoT вопреки §4.4.1 (Phase 6 server).

### Decision
На SL скрещивание = **HUD stub**: форма алтаря + tip core fantasy; выбор родителей из локального roster; mats/incubator = Soon; CTA → gate tip («Подними ранг» / «Скоро»). **Нет** client SoT шанса/колоды/котёнка. Live breed / RPC / LiveOps `nursery_mythic_chance` — Phase 6. Каталог stub: `breeding-stub.json` + `GET /api/dev/breeding` (не экономика).

### Consequences
+ Можно доводить UX питомника без backend. − Числа на экране не SoT. Copy везде **N=6** (§4.4.1). Follow-up: `nursery_gameplay` + Breed RPC.

---

## D-029 · 2026-11-15 · Один chrome `#appNav` + IA = NAV

- **Status:** Accepted (chrome); IA primary **Superseded by D-033**
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (Hub chrome); docs/nav-ia.md
- **Owner:** web-hud

### Context
На hub Stitch-header дублировал меню, прятал `#appNav`, показывал фейковый wallet/VIP. FULL-SPEC §6 primary расходился с каноном `NAV` / `nav-ia.md`. Дефолт «Дом Хранителя» вёл в Soon-farm.

### Decision
Один chrome: `#appNav` / `#appSubTabs` на всех soft-launch экранах включая hub. (Порядок primary — см. **D-033**.) Дефолт Дома = `home`. Wallet в шапке из profile/wallet stub (не SoT). Dev LiveOps/Battle pills — не player chrome.

### Consequences
+ Нет второго меню на hub. − Хаб-бар Stitch не эталон навигации. IA-структура → `D-033`.

---

## D-028 · 2026-11-15 · Склад на SL = HUD stub

- **Status:** Accepted
- **Area:** hud
- **SSOT:** docs/FULL-SPEC.md §6 (экран Склад `gear`); note §7.1 HUD slots ≠ pendant/bow
- **Owner:** web-hud

### Context
Нужен рабочий экран Склад (`gear` / barn) для ручного smoke без Unity. Серверный inventory / Nakama ещё не задача soft launch. Риск: принять local `gearCatalog`/`barn*` за экономику или выдать стартовый экип вопреки §5.1.

### Decision
На SL склад = **HUD stub**: фильтры, вместимость UI, inspect, надеть/снять на кота через общие `equipItem`/`unequipSlot`. Каталог локальный. Серверный inventory — отдельная backend-задача. Стартовый pendant/bow не выдаём (§5.1). «Склад алхимика» / farm mats loop — не этот экран (Phase 6).

**Model note:** HUD stub slots (`helm`/`armor`/`cloak`/…) — презентация smoke; SSOT экипа боя = `pendantId` + `bowByPart` (§7.1). Клиентский экип **не** SoT урона/наград.

### Consequences
+ Можно доводить UX склада без бэкенда. − Числа cap/статов не SoT. Rules: `.cursor/rules/web-hud-gear.mdc`, `docs/nav-ia.md`. Backend inventory = follow-up (не SL).

---

## D-027 · 2026-11-15 · Home roster = 12 shop + фильтр по 6 ролям

- **Status:** Accepted
- **Area:** hud
- **SSOT:** none (презентация; каталог 6×2 = wiki / content)
- **Owner:** web-hud

### Context
Тестовый грант давал 3 starter + 12 shop → в «ВЫБОР ПЕРСОНАЖА» 15 строк и дубли артов. Вкладки «Танк / ДПС / Саппорт» не покрывали 6 классов.

### Decision
Ростер дома показывает только `shop_*` (12). Фильтры: Все, Танк, Бойцы, Убийцы, Стрелки, Маги, Саппорт. Стартеры остаются в профиле для боя как twins.

### Consequences
Счётчик «Герои: 12» совпадает с Базой знаний. Коллекция/grant по-прежнему может показывать 3+12+farm — отдельное решение, если урезать грант.
