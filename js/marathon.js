// Куплений блюз-марафон: план за модулями своїми словами, посилання на уроки й що з цього потренувати тут
const at = (id) => `https://marafon.1lad.ru/teach/control/stream/view/id/${id}`;
const box = (n, group = 'form') => ({ part: 'solo', box: n, group, key: 'Am' });
const go = (part, topic, id) => ({ part, topic, id });

/** { n, name, gist, url, why: урок теорії, more: [нове, часта помилка, коли йти далі], go: [[підпис, куди]] } */
export const MARATHON = [
  { n: 'Теорія', name: 'Ноти, такти, квадрат', url: at(780001700), gist: 'Для тих, хто плутається в тактах і тональностях. Марафон тримається на блюзі в A: акорди A7, D7, E7.',
    why: 'notes', more: ['Доля, такт, тональність і три акорди блюзу. Короткі уроки з живим грифом є у вкладці «Теорія».', 'Пропустити й повернутися, коли вже заплутався. Або навпаки: вчити місяцями й не торкатися гітари.', 'чуєш у супроводі, де починається новий квадрат.'],
    go: [['12 тактів шафлом', go('rhythm', 'blues', 'rb7')]] },
  { n: '1', name: 'Руки, бенди, вібрато', url: at(200702555), gist: 'Звук перед нотами: постава, чиста атака, бенд у точну висоту. Сюди варто повертатися весь курс.',
    why: 'intervals', more: ['Бенд — це не «потягнути струну», а прийти в певну ноту. Вібрато — рівні хвилі, а не тремтіння.', 'Тягнути одним пальцем і на око. Штовхають два-три пальці разом, а перевіряє вухо.', 'бенд на тон тричі поспіль збігається з нотою двома ладами вище.'],
    go: [['Синхронність', go('tech', 'hands', 't14')], ['Бенди', go('tech', 'bend', 't1')], ['Чверть тону', go('tech', 'bend', 't13')], ['Вібрато', go('tech', 'vibrato', 't6')], ['Глушіння', go('tech', 'mute', 't11')]] },
  { n: '2', name: 'Перша позиція', url: at(200702560), gist: 'Мінорна пентатоніка на 5-му ладу й перше соло. Починають із кількох нот, а не з усієї форми.',
    why: 'positions', more: ['П\'ять нот у зоні, де рука стоїть на місці, і дім під вказівним.', 'Ганяти форму вгору-вниз і вважати це соло. Після двох-трьох днів одразу бери фрази.', 'знаходиш усі три A в боксі 1 не дивлячись на підказку.'],
    go: [['Бокс 1', box(1)], ['Дві ноти', go('improv', 'tasks', 'z1')], ['Вертушки', box(1, 'wheels')], ['Лики', box(1, 'licks')]] },
  { n: '3', name: 'Друга позиція', url: at(200702564), gist: 'Рука йде вище й повертається. Друге соло і перші спроби грати своє.',
    why: 'links', more: ['Другий бокс починається там, де закінчується перший. Перехід іде через спільні ноти.', 'Вчити бокс 2 окремо. Без переходу рука щоразу повертатиметься в перший.', 'граєш фразу, що починається в одному боксі й кінчається в другому, без паузи.'],
    go: [['Бокс 2', box(2)], ['Лики', box(2, 'licks')], ['Перехід 1 → 2', box(1, 'moves')], ['Два граєш — два мовчиш', go('improv', 'tasks', 'z4')]] },
  { n: '4', name: 'Третя позиція і такт 9', url: at(200702568), gist: 'Доріжка вздовж грифа замість однієї форми. І найважче місце квадрата — E7, де звичні фрази раптом не сідають.',
    why: 'square', more: ['Доріжка веде вздовж грифа, а в такті 9 з\'являється акорд E7 з нотою G#.', 'Грати над E7 те саме, що й над A7. Стань хоча б на E: вона пасує точно.', 'впізнаєш такт 9 на слух і приходиш на E або G#.'],
    go: [['Бокс 3', box(3)], ['Лики', box(3, 'licks')], ['Доріжка вгору', go('improv', 'metal', 'i5')], ['Такти 9–12', go('improv', 'major', 'j7')]] },
  { n: '5', name: 'Перше своє соло', url: at(200702572), gist: 'Скласти, вивчити й записати власний квадрат.',
    why: 'solo', more: ['Соло складають: початок, повтор, вершина, кінець. Це письмо, а не імпровізація.', 'Напхати всі лики, які знаєш. Вистачить двох, але зі змінами й паузами.', 'граєш свій квадрат двічі однаково.'],
    go: [['Три кінці', go('improv', 'major', 'j10')], ['Такти 1–4', go('improv', 'major', 'j11')], ['Такти 5–8', go('improv', 'major', 'j12')], ['Мотив і зміни', go('improv', 'blues', 'bm')], ['Зразок на квадрат', go('improv', 'major', 'j8')], ['Склади своє', go('improv', 'tasks', 'z7')]] },
  { n: '6', name: 'Четверта позиція, фанк', url: at(200702575), gist: 'Друга доріжка, інша тональність і рівний фанковий ритм замість шафлу.',
    why: 'key', more: ['Інша тональність: малюнки ті самі, лише стоять в іншому місці. І рівний фанковий ритм.', 'Шукати нові форми для G. Нових немає: зсунь знайомі на два лади нижче.', 'переносиш один лик з A у G, не зупиняючись.'],
    go: [['Бокс 4', box(4)], ['Лики', box(4, 'licks')], ['Доріжка 3–5', go('improv', 'blues', 'bt')], ['Те саме в Gm', { ...box(1, 'licks'), key: 'Gm' }], ['Фанк-ритм', go('rhythm', 'blues', 'rb8')]] },
  { n: '7', name: 'П\'ята позиція, блюзова нота', url: at(200702580), gist: 'Форми закінчились, далі — барви: E♭ між D та E. Друге власне соло, вже з нею.',
    why: 'colours', more: ['П\'ятий бокс замикає коло, а E♭ додає бруду.', 'Зупинятися на блюзовій ноті. Вона гарна лише по дорозі.', 'вставляєш E♭ у свій лик, і вона не звучить як помилка.'],
    go: [['Бокс 5', box(5)], ['Лики', box(5, 'licks')], ['Блюзова нота', go('improv', 'blues', 'b2')], ['Знизу й згори', go('improv', 'blues', 'b10')], ['Басова барва', go('improv', 'blues', 'b11')], ['E♭ у боксі 5', go('improv', 'blues', 'b12')], ['Склади своє', go('improv', 'tasks', 'z7')]] },
  { n: '8', name: 'Мажор разом із мінором', url: at(200702584), gist: 'Та сама форма на три лади нижче дає мажор. Головне — чути, коли яка. Четверте соло — повільний блюз.',
    why: 'major', more: ['Мажорна терція C# і мінорна C живуть в одному соло. Вибір залежить від акорду.', 'Грати мажорну форму над усіма акордами. На D7 нота C# сперечається з C.', 'на слух відрізняєш мажорну фразу від мінорної.'],
    go: [['Мажорна форма', go('improv', 'major', 'j1')], ['C чи C#', go('improv', 'major', 'j2')], ['Коробочка в мажорі', go('improv', 'major', 'j9')], ['Мажор — мінор', go('improv', 'major', 'j6')]] },
  { n: '9', name: 'Підсумкове соло', url: at(200702587), gist: 'Три квадрати поспіль, у яких є початок, вершина й кінець.',
    why: 'solo', more: ['Довга форма: три квадрати мають рости, а не повторюватися.', 'Викласти все найкраще в першому квадраті. Далі нікуди рости.', 'записав три квадрати, і третій помітно гучніший і вищий за перший.'],
    go: [['Квадрат 1: тихо', go('improv', 'major', 'j13')], ['Квадрат 2: щільніше', go('improv', 'major', 'j14')], ['Квадрат 3: вершина', go('improv', 'major', 'j15')], ['Сам: блюз в A', go('improv', 'tasks', 'z6')]] },
  { n: '10', name: 'Мінорний блюз', url: at(200702588), gist: 'Бонус: інші акорди — інші опорні ноти. Саме на ньому побудовано наш розділ «Блюз».',
    why: 'chords', more: ['Дім мінорний, тож опорою стає C, а в кінці стоять F9 та E9.', 'Грати мажорні фрази над Am7: C# тут звучить як помилка.', 'приходиш на F у такті 5 і на G# у такті 10.'],
    go: [['Тоніки акордів', go('improv', 'blues', 'br')], ['Провідна лінія', go('improv', 'blues', 'bg')], ['На Dm7', go('improv', 'blues', 'b6')], ['На F9', go('improv', 'blues', 'b7')], ['На E9', go('improv', 'blues', 'b8')], ['Розворот', go('improv', 'blues', 'b9')], ['Форма ААВ', go('improv', 'blues', 'ba')], ['Соло на 12 тактів', go('improv', 'blues', 'bs')]] },
];

export const MARATHON_MORE = [['Вправи на техніку', at(826543114)], ['Мінуси для гри', at(837258824)]];

/** Метал: наш власний план. Фрази з особистих файлів стають у свої модулі (course: 'metal'). */
export const METAL = [
  { n: '1', name: 'Права рука', gist: 'Рівний удар униз і коротке глухе «чаг». Без цього жоден риф не звучить важко.',
    why: 'rhythm', more: ['Усі удари вниз і долоня біля бриджа. Звук короткий, але висоту чути.', 'Затиснути кисть і грати силою. Рух має бути маленький, а рука м\'яка.', 'дві хвилини на 100 bpm без болю й без провалів.'],
    go: [['Даунпікінг', go('rhythm', 'metal', 'rm1')], ['Хроматика', go('rhythm', 'metal', 'rm7')], ['Через струну', go('tech', 'mute', 't11')]] },
  { n: '2', name: 'Галоп і акценти', gist: 'Ритм, на якому тримається хеві й треш. Спершу рівно, потім швидко.',
    why: 'rhythm', more: ['Шістнадцяті, з яких зіграно три: «та — да-да». І зсув акценту.', 'Галоп розпливається в тріоль. Увімкни клік і слухай, чи перша нота вдвічі довша.', 'галоп рівний разом із барабанами на цільовому темпі.'],
    go: [['Галоп', go('rhythm', 'metal', 'rm2')], ['Зворотний галоп', go('rhythm', 'metal', 'rm9')], ['Галоп з акордами', go('rhythm', 'metal', 'rm3')], ['Акценти 3+3+2', go('rhythm', 'metal', 'rm10')]] },
  { n: '3', name: 'Рифи та Drop D', gist: 'Глуха струна проти відкритого акорду. Наприкінці — шоста струна на тон нижче.',
    why: 'chords', more: ['Риф — це контраст: глухо й дзвінко, повтор і несподіванка.', 'Забагато перегрузу: акорди зливаються в шум. Прибери трохи, і стане важче.', 'склав свій риф із трьох однакових тактів і одного іншого.'],
    go: [['PM ↔ відкриті', go('rhythm', 'metal', 'rm4')], ['Педаль', go('rhythm', 'metal', 'rm6')], ['Риф AAAB', go('rhythm', 'metal', 'rm8')], ['Чаг у Drop D', go('rhythm', 'metal', 'rm5')]] },
  { n: '4', name: 'Легато', gist: 'Один удар медіатора, решту нот робить ліва рука. Найлегший шлях до швидких соло.',
    why: 'scale', more: ['Звук роблять пальці лівої руки. Медіатор лише починає струну.', 'Ноти після хамера тихіші. Вдаряй пальцем швидко, а не сильно.', 'усі ноти в ланцюжку однаково гучні на чистому звуці.'],
    go: [['Чотири пальці', go('tech', 'hands', 't14')], ['Пальці врозкид', go('tech', 'hands', 't15')], ['Легато', go('tech', 'hands', 't16')]] },
  { n: '5', name: 'Повтори і свіп', gist: 'Медіатор не б\'є тричі, а падає зі струни на струну. Берися, коли легато вже рівне.',
    why: 'scale', more: ['Медіатор не б\'є кожну струну, а падає крізь них одним рухом.', 'Розганятися раніше, ніж рівно. На повільному темпі чути, де провал.', 'шістка звучить рівно на 60 bpm, а сусідні струни мовчать.'],
    go: [['Повтор шістками', go('improv', 'metal', 'i10')], ['Спуск у E', go('improv', 'metal', 'i11')]] },
  { n: '6', name: 'Тепінг', gist: 'По струні б\'є й права рука: широкі стрибки, яких ліва сама не дістане. Спирається на легато.',
    why: 'intervals', more: ['Права рука стає другою лівою: вдаряє й зриває.', 'Гудять сусідні струни. Поклади на них долоню правої.', 'три ноти кола однакові за гучністю.'],
    go: [['Перший теп', go('tech', 'tap', 't17')], ['Теп — зрив — хамер', go('tech', 'tap', 't18')], ['Акорди на струні', go('tech', 'tap', 't19')], ['Через струни', go('tech', 'tap', 't20')], ['Теп зі слайдом', go('tech', 'tap', 't21')], ['Соло', go('tech', 'tap', 't22')]] },
  { n: '7', name: 'Темні лади', gist: 'Фригійський і гармонічний мінор: дві ноти, від яких пентатоніка стає металом.',
    why: 'colours', more: ['Одна змінена нота дає новий настрій: F над E або G# перед A.', 'Вчити нові звукоряди цілком. Візьми знайомий бокс і зміни одну ноту.', 'чуєш різницю між звичайним мінором і фригійським.'],
    go: [['Фригійський риф', go('rhythm', 'metal', 'rm11')], ['Фригійський в E', go('improv', 'metal', 'i9')], ['Гармонічний мінор', go('improv', 'metal', 'i8')], ['Педаль в Em', go('improv', 'metal', 'i6')]] },
  { n: '8', name: 'Своє соло', gist: 'Довга нота, вибух, вихід. Склади чотири такти й запиши себе.',
    why: 'solo', more: ['Все разом: довга нота, вибух, вихід.', 'Швидко від першої до останньої секунди. Без повільного швидкості не чути.', 'записав чотири такти, які хочеться переслухати.'],
    go: [['Питання — відповідь', go('improv', 'metal', 'i1')], ['Вхід — вибух — вихід', go('improv', 'metal', 'i2')], ['Соло на 4 такти', go('improv', 'metal', 'i3')], ['Соло через бокси', go('improv', 'metal', 'i4')]] },
];

/** «Послухай»: пісні до модуля — [виконавець, назва, ролик YouTube, на що звернути увагу, офіційний таб Ultimate Guitar, якщо він є]. Перша — на видноті. */
export const HEAR = {
  blues: {
    'Теорія': [
      ['Stevie Ray Vaughan', 'Pride and Joy', 'I3MTGhRC82s', 'Шафл. Рахуй 12 тактів і лови, де починається нове коло.', 'stevie-ray-vaughan-double-trouble/pride-and-joy-official-1942869'],
      ['Jimmy Reed', 'Bright Lights, Big City', 'mSCLxx8TloA', 'Найпростіший шафл: ті самі три акорди по колу.'],
      ['Magic Sam', 'Sweet Home Chicago', 'D0uo947VKhs', 'Той самий квадрат, але бадьоріше. Плескай на 2 і 4.'],
    ],
    1: [
      ['Albert King', 'Born Under a Bad Sign', '790ggx1NM5Q', 'Нот мало, усе тримається на бендах.', 'albert-king/born-under-a-bad-sign-official-2219593'],
      ['Fleetwood Mac', 'Need Your Love So Bad', 'CNrRk-cuhn0', 'Пітер Грін: м\'який дотик і рівне вібрато.', 'fleetwood-mac/need-your-love-so-bad-official-2005073'],
      ['Albert King', 'I\'ll Play the Blues for You', 'mEHx5jy50w4', 'Кожен бенд доходить до ноти без поспіху.', 'albert-king/ill-play-the-blues-for-you-official-3180662'],
    ],
    2: [
      ['B.B. King', 'Every Day I Have the Blues', 'sl9tGmg4p88', 'Голос заспівав — гітара відповіла. Наспівай ці відповіді.'],
      ['Led Zeppelin', 'Stairway to Heaven', 'QkF3oxziUI4', 'Соло в Am починається у твоєму боксі 1 на 5-му ладу.', 'led-zeppelin/stairway-to-heaven-official-1911433'],
      ['Jimi Hendrix', 'Red House', '_whI9m0SFys', 'Гітара весь час розмовляє з голосом.', 'jimi-hendrix/red-house-official-2434271'],
    ],
    3: [
      ['B.B. King', 'How Blue Can You Get?', '5LSd1KO8a68', 'Короткі фрази між словами й довге вібрато в кінці.', 'b-b-king/how-blue-can-you-get-official-4064416'],
      ['Freddie King', 'Have You Ever Loved a Woman', '7QJTiZRczWs', 'Повільний блюз: гітара кричить у відповідь на голос.'],
      ['Albert Collins', 'Frosty', '6yvpqiWHARI', 'Гострі короткі фрази, а між ними пауза.'],
    ],
    4: [
      ['Freddie King', 'Hide Away', '4uMbtfOWcaE', 'Квадрат за квадратом без слів. Рахуй такти й лови дев\'ятий.', 'freddie-king/hide-away-official-3395984'],
      ['Stevie Ray Vaughan', 'Texas Flood', 'OQuY7dHfWrM', 'Повільно, тож такти 9–12 легко впізнати.', 'stevie-ray-vaughan-double-trouble/texas-flood-official-1941867'],
      ['Booker T. & the M.G.\'s', 'Green Onions', '0oox9bJaGJ8', 'Один риф їде за акордами квадрата.', 'booker-t-the-m-g-s/green-onions-official-2216107'],
    ],
    5: [
      ['T-Bone Walker', 'Call It Stormy Monday', 'xifoTGRBhg0', 'Повільний блюз. Послухай, скільки тиші між фразами.', 't-bone-walker/stormy-monday-official-4379840'],
      ['Fleetwood Mac', 'Albatross', 'T69Vzl4Cnl8', 'Не блюзовий квадрат, а мелодія: мало нот, і кожна на місці.', 'fleetwood-mac/albatross-official-2152877'],
      ['Santana', 'Samba Pa Ti', 'timZoOs9ozo', 'Гітара співає, як голос. Спробуй наспівати тему.', 'santana/samba-pa-ti-official-2518062'],
    ],
    6: [
      ['The Meters', 'Cissy Strut', 'XdfwqlaGeM4', 'Рівний фанк: риф простий, а качають паузи.', 'the-meters/cissy-strut-official-2214719'],
      ['James Brown', 'Sex Machine', '6KjMn-OOVHg', 'Гітара — це майже барабан: той самий рисунок без кінця.', 'james-brown/get-up-i-feel-like-being-like-a-sex-machine-official-2289097'],
      ['Johnny "Guitar" Watson', 'A Real Mother for Ya', 'u8MviTtXkF0', 'Блюзові фрази поверх рівного фанку.'],
    ],
    7: [
      ['Cream', 'Sunshine of Your Love', 'f3y8jf01UY8', 'Риф спускається через блюзову ноту. Почуй, де вона.', 'cream/sunshine-of-your-love-official-1961273'],
      ['Deep Purple', 'Smoke on the Water', '1L3XxUxEb6U', 'У другій частині рифу є блюзова нота. Вона коротка.', 'deep-purple/smoke-on-the-water-official-1920913'],
    ],
    8: [
      ['B.B. King', 'Sweet Little Angel', 'RYKYMUFestk', 'Мажорні й мінорні ноти поруч в одному соло.'],
      ['Chuck Berry', 'Johnny B. Goode', 'Y-9Y4CCIWnM', 'Мінорна терція щоразу зісковзує в мажорну.', 'chuck-berry/johnny-b-goode-official-1920905'],
      ['Allman Brothers Band', 'Blue Sky', 'JSMubgZoL58', 'Світла мажорна пентатоніка майже без мінору.', 'the-allman-brothers-band/blue-sky-official-2758167'],
    ],
    9: [
      ['Cream', 'Crossroads', 'Td9zgUc553c', 'Блюз в A. Простеж, як соло росте від квадрата до квадрата.', 'cream/crossroads-official-1983079'],
      ['Allman Brothers Band', 'Stormy Monday', 'Bqa1s4jhkQ8', 'Довгі соло, які починають тихо й поволі ростуть.', 'the-allman-brothers-band/stormy-monday-official-2879474'],
    ],
    10: [
      ['B.B. King', 'The Thrill Is Gone', 'P_Qw4KgqpYI', 'Мінорний блюз: багато повітря між фразами.', 'b-b-king/the-thrill-is-gone-official-2458740'],
      ['Gary Moore', 'Still Got the Blues', 'JmsUkutNnI0', 'Не квадрат, але той самий мінор: довгі співучі ноти.', 'gary-moore/still-got-the-blues-official-1935735'],
      ['Led Zeppelin', 'Since I\'ve Been Loving You', 'vcIem-L398w', 'Від шепоту до крику в одній пісні.', 'led-zeppelin/since-ive-been-loving-you-official-2421547'],
      ['Otis Rush', 'All Your Love', '3-drRnX4sig', 'Мінорний риф, а посередині раптом шафл.'],
    ],
  },
  metal: {
    1: [
      ['Metallica', 'Master of Puppets', '6xjJ2XIbGRk', 'Права рука б\'є вниз майже без перепочинку.', 'metallica/master-of-puppets-official-1938099'],
      ['Megadeth', 'Symphony of Destruction', 'WdoXZf-FZyA', 'Простий глухий риф: уся вага в правій руці.', 'megadeth/symphony-of-destruction-official-1938491'],
      ['Pantera', 'Walk', 'AkFqg5wAuFk', 'Важкість роблять паузи, а не швидкість.', 'pantera/walk-official-1950417'],
    ],
    2: [
      ['Iron Maiden', 'The Trooper', 'X4bgXH3sJ2Q', 'Галоп: одна довга, дві короткі.', 'iron-maiden/the-trooper-official-1935205'],
      ['Iron Maiden', 'Run to the Hills', '86URGgqONvA', 'Той самий галоп, але швидше.', 'iron-maiden/run-to-the-hills-official-2117739'],
      ['Black Sabbath', 'Children of the Grave', 'exPPF4yb0js', 'Повільніший біг: добре чути, як він штовхає.', 'black-sabbath/children-of-the-grave-official-2104823'],
    ],
    3: [
      ['Rage Against the Machine', 'Killing in the Name', 'bWXazVhlyxQ', 'Drop D: важкий риф із кількох нот.', 'rage-against-the-machine/killing-in-the-name-official-2238297'],
      ['Soundgarden', 'Outshined', 'sNh-iw7gsuI', 'Повільний тягучий риф у Drop D.', 'soundgarden/outshined-official-2581821'],
      ['Black Sabbath', 'Iron Man', 'b3-QqGVt-tM', 'Стандартний стрій, а важко: риф можна наспівати.', 'black-sabbath/iron-man-official-1931015'],
    ],
    4: [
      ['Joe Satriani', 'Surfing with the Alien', 'U5t2kDqvoYY', 'Швидкі ноти ллються, а медіатора майже не чути.', 'joe-satriani/surfing-with-the-alien-official-2644842'],
      ['Steve Vai', 'For the Love of God', '9IrWyZ0KZuk', 'Спершу співуча мелодія, далі довгі хвилі легато.', 'steve-vai/for-the-love-of-god-official-2449292'],
    ],
    5: [
      ['Yngwie Malmsteen', 'Arpeggios from Hell', 'FjJeR9k4DQ0', 'Акорди, розсипані по струнах одним рухом: це свіп.', 'yngwie-malmsteen/arpeggios-from-hell-official-2508531'],
      ['Jason Becker', 'Altitudes', 'demdlhrZBtA', 'Свіп не заради швидкості: це мелодія з акордів.', 'jason-becker/altitudes-official-2982140'],
      ['Ozzy Osbourne', 'Mr. Crowley', 'DnueGxT8XUk', 'Ренді Роудс: повтори й пасажі, зібрані в мелодію.', 'ozzy-osbourne/mr-crowley-official-2155289'],
    ],
    6: [
      ['Van Halen', 'Eruption', 'M4Czx8EWXb0', 'Тепінг — у другій половині.', 'van-halen/eruption-official-2267735'],
      ['Metallica', 'One', 'WM8bTdBs-cw', 'Швидке соло ближче до кінця починається з тепінгу.', 'metallica/one-official-1937607'],
      ['Ozzy Osbourne', 'Crazy Train', 'tMDFv5m18Pw', 'Соло відкривається тепінгом.', 'ozzy-osbourne/crazy-train-official-1935675'],
    ],
    7: [
      ['Metallica', 'Wherever I May Roam', 'dHUHxTiPFUU', 'Темний східний колір: нота за півтон над домом.', 'metallica/wherever-i-may-roam-official-2099609'],
      ['Yngwie Malmsteen', 'Black Star', '2z2M2zjTY-M', 'Гармонічний мінор: класика з перегрузом.', 'yngwie-malmsteen/black-star-official-2904896'],
      ['Rainbow', 'Gates of Babylon', 't5YdGCmridY', 'Східний колір у рифі й у соло.'],
    ],
    8: [
      ['Metallica', 'Fade to Black', '9HZ_tx8aWuA', 'Соло наприкінці: послухай, як воно розганяється.', 'metallica/fade-to-black-official-1930269'],
      ['Megadeth', 'Tornado of Souls', 'L8HhOMNrulE', 'Довге соло, що будується крок за кроком.', 'megadeth/tornado-of-souls-official-2139745'],
      ['Pantera', 'Cemetery Gates', 'cSZf8ZYHV7o', 'Від тихого вступу до крику.', 'pantera/cemetery-gates-official-1934669'],
    ],
  },
};
