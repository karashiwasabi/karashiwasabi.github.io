/* Family Recipe Note — 共通定数・器具カタログ・見本プリセット・状態管理 */
"use strict";

// --- 定数定義 ---
const AppBuildVersion = "v1206.12";
const MaxHistoryCount = 120;
const SecondsPerMinute = 60;
const DefaultServingsCount = 2;
const ServingsChoices = [1, 2, 3, 4, 5, 6];
const TspPerTbsp = 3;
const FractionMatchTolerance = 0.03;
const FullWidthZeroCode = 0xff10;
const FullWidthNineCode = 0xff19;
const HalfWidthDigitShift = 0xfee0;
const DrumItemHeightPx = 22;
const HorizontalSlideStepPx = 164;
const LearnedChoiceStorageKey = "wagaya_learned_group_choices_v1";

// --- PNG書き出しレイアウト定数（単位: px / 倍率） ---
const ExportCanvasWidthPx = 720;
const ExportCanvasScale = 2;
const ExportOuterPadPx = 34;
const ExportSectionGapPx = 22;
const ExportTitleFontPx = 30;
const ExportMetaFontPx = 20;
const ExportHeadingFontPx = 21;
const ExportBodyFontPx = 23;
const ExportSubFontPx = 20;
const ExportClockFontPx = 19;
const ExportTagFontPx = 19;
const ExportBodyLineHeightPx = 35;
const ExportSubLineHeightPx = 30;
const ExportTitleLineGapPx = 10;
const ExportRailWidthPx = 84;
const ExportCardPadPx = 18;
const ExportCardGapPx = 16;
const ExportCardRadiusPx = 14;
const ExportChipHeightPx = 40;
const ExportChipPadXPx = 14;
const ExportChipGapPx = 8;
const ExportTagHeightPx = 30;
const ExportTagPadXPx = 10;
const ExportBarNoneWidthPx = 4;
const ExportBarSimmerWidthPx = 10;
const ExportBarWatchWidthPx = 16;
const ExportWaitBorderWidthPx = 6;

// --- 食器・調理器具マスタ（日英ラベル対応） ---
const UtensilCatalog = [
  { id: "frypan", icon: "🍳", ja: "フライパン", en: "Skillet", perPerson: false },
  { id: "pot", icon: "🍲", ja: "鍋", en: "Pot", perPerson: false },
  { id: "lid", icon: "🍳", ja: "蓋・落し蓋", en: "Lid", perPerson: false },
  { id: "bowl", icon: "🥣", ja: "ボウル", en: "Bowl", perPerson: false },
  { id: "zaru", icon: "🧺", ja: "ザル", en: "Colander", perPerson: false },
  { id: "bat", icon: "⬜", ja: "バット・袋", en: "Tray / Bag", perPerson: false },
  { id: "oroshi", icon: "🧄", ja: "おろし器", en: "Grater", perPerson: false },
  { id: "kobachi", icon: "🥣", ja: "小鉢", en: "Small Bowl", perPerson: false },
  { id: "kozara", icon: "🍽", ja: "小皿", en: "Small Dish", perPerson: false },
  { id: "chuzara", icon: "🍽", ja: "中皿", en: "Medium Plate", perPerson: false },
  { id: "donburi", icon: "🍚", ja: "丼", en: "Rice Bowl", perPerson: true },
  { id: "sara", icon: "🍛", ja: "盛皿", en: "Serving Plate", perPerson: true },
  { id: "measure", icon: "🥛", ja: "計量カップ", en: "Measuring Cup", perPerson: false },
  { id: "hashi_raw", icon: "🥢", ja: "生肉箸", en: "Raw Meat Tongs", perPerson: false },
  { id: "hashi", icon: "🥢", ja: "菜箸", en: "Chopsticks", perPerson: false },
  { id: "tongs", icon: "🥢", ja: "トング", en: "Tongs", perPerson: false },
  { id: "hera", icon: "🥄", ja: "木べら・ゴムべら", en: "Spatula", perPerson: false },
  { id: "otama", icon: "🥄", ja: "お玉", en: "Ladle", perPerson: false },
  { id: "scissors", icon: "✂️", ja: "キッチンバサミ", en: "Kitchen Shears", perPerson: false },
  { id: "peeler", icon: "🥕", ja: "ピーラー", en: "Peeler", perPerson: false },
  { id: "tenpan", icon: "🔲", ja: "天板・耐熱皿", en: "Sheet Pan / Dish", perPerson: false },
  { id: "toaster", icon: "🍞", ja: "トースター・オーブン", en: "Toaster / Oven", perPerson: false },
  { id: "microwave", icon: "♨️", ja: "電子レンジ", en: "Microwave", perPerson: false },
  { id: "cooker", icon: "🍚", ja: "炊飯器・電気圧力鍋", en: "Rice / Pressure Cooker", perPerson: false },
  { id: "whisk", icon: "🫧", ja: "泡立て器・ミキサー", en: "Whisk / Mixer", perPerson: false },
  { id: "container", icon: "🥡", ja: "保存容器・製氷皿", en: "Storage Container / Tray", perPerson: false }
];

// --- 火力・時間スタンプ選択肢 ---
const HeatChoices = [
  {
    key: "none",
    ja: "⚪ 火なし・冷まし", en: "⚪ Prep / Rest",
    viewJa: "⚪ 火なし（準備・冷まし）", viewEn: "⚪ Prep / Rest",
    barColor: "#b8b2a8", bg: "#ffffff", border: "#d8d3ca", tagBg: "#eeebe6", tagText: "#57524b", barW: ExportBarNoneWidthPx
  },
  {
    key: "simmer",
    ja: "🔥 並走可", en: "🔥 Simmer (Multitask)",
    viewJa: "🔥 ゆるく監視・並走", viewEn: "🔥 Simmer (Multitask)",
    barColor: "#d99b26", bg: "#fffdf6", border: "#ecd196", tagBg: "#fef2d2", tagText: "#8a5a00", barW: ExportBarSimmerWidthPx
  },
  {
    key: "watch",
    ja: "🔥🔥 離れない", en: "🔥🔥 Watch Closely",
    viewJa: "🔥🔥 コンロ張り付き", viewEn: "🔥🔥 Watch Closely",
    barColor: "#c94a38", bg: "#fff8f7", border: "#eab3ab", tagBg: "#fde5e2", tagText: "#9e2a1b", barW: ExportBarWatchWidthPx
  }
];

const TimeChoicesSec = [
  { sec: 0, ja: "時間なし", en: "No time" },
  { sec: 15, ja: "15秒", en: "15s" },
  { sec: 30, ja: "30秒", en: "30s" },
  { sec: 60, ja: "1分", en: "1m" },
  { sec: 120, ja: "2分", en: "2m" },
  { sec: 150, ja: "2.5分", en: "2.5m" },
  { sec: 180, ja: "3分", en: "3m" },
  { sec: 240, ja: "4分", en: "4m" },
  { sec: 300, ja: "5分", en: "5m" },
  { sec: 420, ja: "7分", en: "7m" },
  { sec: 480, ja: "8分", en: "8m" },
  { sec: 600, ja: "10分", en: "10m" },
  { sec: 900, ja: "15分", en: "15m" },
  { sec: 1200, ja: "20分", en: "20m" },
  { sec: 1800, ja: "30分", en: "30m" },
  { sec: 2700, ja: "45分", en: "45m" },
  { sec: 3600, ja: "60分", en: "1h" },
  { sec: 4500, ja: "75分", en: "1h 15m" }
];

// --- 見本メニュー定義（プルダウン用・左揃え表記） ---
const PresetMenuItems = [
  { key: "chashu", lang: "ja", labelJa: "見本：チャーシューエッグ", labelEn: "JP: Braised Pork & Eggs" },
  { key: "buri_teri", lang: "ja", labelJa: "見本：ぶりの照り焼き", labelEn: "JP: Teriyaki Yellowtail" },
  { key: "curry", lang: "ja", labelJa: "見本：まかないチキンカレー", labelEn: "JP: Home Chicken Curry" },
  { key: "oyakodon", lang: "ja", labelJa: "見本：わが家の親子丼", labelEn: "JP: Oyakodon Chicken Bowl" },
  { key: "shogayaki", lang: "ja", labelJa: "見本：豚の生姜焼き", labelEn: "JP: Ginger Pork" },
  { key: "nikujaga", lang: "ja", labelJa: "見本：王道・肉じゃが", labelEn: "JP: Nikujaga Beef & Potato" },
  { key: "en_eggs", lang: "en", labelJa: "EN見本：Scrambled Eggs & Salmon", labelEn: "Sample: Scrambled Eggs & Salmon" },
  { key: "en_japchae", lang: "en", labelJa: "EN見本：Sheet-Pan Japchae", labelEn: "Sample: Sheet-Pan Japchae" }
];

// --- 見本データ ---
const SamplePresets = {
  en_eggs: {
    lang: "en",
    title: "Scrambled Eggs & Smoked Salmon",
    baseServings: 2,
    draft: [
      "croissants  2 pcs  slice into rounds  skillet  medium heat  toast in a dry pan  2 min  transfer to a plate",
      "",
      "cold saucepan  eggs  6 pcs  butter  1 knob",
      "medium heat  stir constantly with rubber spatula  on and off heat  3 min",
      "Meanwhile  chives  1 tbsp  finely chop",
      "",
      "remove from heat  crème fraîche  1 tbsp  fold in  salt  a pinch  black pepper  a pinch",
      "smoked salmon  4 slice  garnish and serve"
    ].join("\n"),
    blocks: [
      { heat: "watch", durationSec: 120, utensils: { frypan: 1, tongs: 1 } },
      { heat: "watch", durationSec: 180, utensils: { pot: 1, hera: 1, kozara: 1 } },
      { heat: "none", durationSec: 60, utensils: { sara: 2 } }
    ]
  },
  en_japchae: {
    lang: "en",
    title: "30-Minute Sheet-Pan Japchae",
    baseServings: 4,
    draft: [
      "preheat oven  425 °F  bell peppers  2 pcs  remove seeds and ribs  cut into strips",
      "cremini mushrooms  8 oz  thinly slice  frozen spinach  1 pack  squeeze out excess water",
      "sheet pan  arrange in a single layer  olive oil  3 tbsp  salt  1 tsp  black pepper  1/2 tsp  roast in oven  20 min",
      "Meanwhile  large pot  bring to a boil  small bowl  garlic  2 clove  mince  soy sauce  2 tbsp  brown sugar  1 tbsp  maple syrup  1 tbsp  sesame oil  2 tbsp  toasted sesame seeds  1 tbsp  whisk together",
      "Clean up  🔪Knife & Board",
      "",
      "sweet potato starch noodles  6 oz  boil until al dente  7 min",
      "transfer directly to pan  cut with kitchen shears  toss to coat  taste and adjust seasoning"
    ].join("\n"),
    blocks: [
      { heat: "simmer", durationSec: 1200, utensils: { tenpan: 1, toaster: 1, pot: 1, kobachi: 1 } },
      { heat: "watch", durationSec: 420, utensils: { tongs: 1, scissors: 1, sara: 4 } }
    ]
  },
  buri_teri: {
    title: "ぶりの照り焼き（ししとう添え）",
    baseServings: 2,
    draft: [
      "ししとう　4本　ヘタを取る　包丁で切れ目を入れる",
      "ぶり　2切れ　キッチンペーパーで拭く　バット　薄力粉をまぶす　余分な粉をはたく",
      "小鉢　料理酒　25cc　みりん　25cc　醤油　10cc　合わせておく",
      "",
      "フライパン　サラダ油　大さじ1/2　中火　ししとう　焼き色がつくまで焼く　2分　ボウル　一度取り出す",
      "",
      "ぶり　盛り付ける表側を下にして焼く　3分　裏返す　側面に立てかけて皮を焼く　2分",
      "待ち時間　大根　100g　大根おろしにする　水気を切る",
      "片付ける　🔪まな板・包丁　⬜バット・袋",
      "",
      "余分な脂をペーパーで拭き取る　小鉢　煮立たせる　フライパンをゆすりながら絡める　2分　とろみがつく寸前で火を止める",
      "",
      "ししとう　塩　少々　かつお節　2g　おかか和えにする　皿に盛る　上からかける　添える"
    ].join("\n"),
    blocks: [
      { heat: "none", durationSec: 240, utensils: { bat: 1, kobachi: 1 } },
      { heat: "watch", durationSec: 120, utensils: { frypan: 1, hashi: 1, bowl: 1 } },
      { heat: "simmer", durationSec: 300, utensils: { lid: 1, oroshi: 1 } },
      { heat: "watch", durationSec: 120, utensils: {} },
      { heat: "none", durationSec: 60, utensils: { sara: 2 } }
    ]
  },
  chashu: {
    title: "チャーシューエッグ",
    baseServings: 2,
    draft: [
      "鍋　水　400ml　料理酒　80ml　醤油　大さじ5　砂糖　大さじ3　長ねぎ　青い部分　豚肩ロースブロック　400g",
      "煮立たせる　アクを取る　蓋をして弱火で煮込む　30分　途中上下を返す",
      "待ち時間　キャベツ　1/4個　千切り　長ねぎ　白い部分　1/2本　斜め薄切り　ボウル　水にさらす　ザル　水気を切る　冷蔵庫で冷やす",
      "片付ける　🔪まな板・包丁　🧺ザル",
      "",
      "火を止める　汁ごと冷ます　味を含ませる　20分",
      "",
      "豚肩ロースブロック　一度取り出す　食べやすい厚さに切る",
      "フライパン　サラダ油　少々　中火　両面焼く",
      "",
      "鍋　お玉　1杯　フライパン　あいた所に　卵　4個　割り入れる",
      "蓋をして蒸し焼きにする　3分　半熟手前で火を止める",
      "",
      "キャベツ　皿に敷く　盛り付ける　黒こしょう　マヨネーズ　からし"
    ].join("\n"),
    blocks: [
      { heat: "simmer", durationSec: 1800, utensils: { pot: 1, lid: 1, measure: 1, tongs: 1, bowl: 1, zaru: 1 } },
      { heat: "none", durationSec: 1200, utensils: {} },
      { heat: "watch", durationSec: 180, utensils: { frypan: 1, hashi: 1 } },
      { heat: "simmer", durationSec: 180, utensils: { otama: 1, lid: 1 } },
      { heat: "none", durationSec: 60, utensils: { sara: 2 } }
    ]
  },
  curry: {
    title: "まかないチキンカレー",
    baseServings: 2,
    draft: [
      "玉ねぎ　1個　薄切り",
      "にんにく　1かけ　みじん切り",
      "しょうが　10g　みじん切り",
      "鶏もも肉　300g　一口大に切る　塩こしょう",
      "カレー粉　大さじ2　カルダモン　小さじ1　一味唐辛子　少々　小皿",
      "",
      "フライパン　サラダ油　大さじ1　中火",
      "鶏もも肉　皮目から焼く　4分　中皿　一度取り出す",
      "待ち時間　だし　500ml　小鉢　ケチャップ　大さじ2　醤油　大さじ1.5　みりん　大さじ1.5　砂糖　小さじ1　合わせておく",
      "",
      "フライパン　バター　10g　玉ねぎ　にんにく　しょうが　中火　しんなりするまで炒める　4分",
      "小皿　カレー粉　香りが出るまで炒める　1分",
      "",
      "だし　鶏もも肉　戻し入れる　小鉢　蓋をして弱火で煮込む　15分",
      "待ち時間　キャベツ　1/4個　千切り　小鉢　水溶き片栗粉　大さじ1　温かいご飯　皿に盛る",
      "片付ける　🔪まな板・包丁　🥢生肉箸　🍽中皿",
      "",
      "塩こしょう　弱火　水溶き片栗粉　少しずつ加える　混ぜ続けながらとろみをつける　上からかける"
    ].join("\n"),
    blocks: [
      { heat: "none", durationSec: 300, utensils: { kozara: 1, hashi_raw: 1 } },
      { heat: "simmer", durationSec: 240, utensils: { frypan: 1, chuzara: 1, measure: 1, kobachi: 1 } },
      { heat: "watch", durationSec: 300, utensils: { hera: 1 } },
      { heat: "simmer", durationSec: 900, utensils: { lid: 1, otama: 1, kobachi: 1, sara: 2 } },
      { heat: "watch", durationSec: 90, utensils: {} }
    ]
  },
  oyakodon: {
    title: "わが家の親子丼（小鍋で1人分ずつ仕上げ）",
    baseServings: 2,
    draft: [
      "長ねぎ　1/2本　斜め薄切り　小皿",
      "三つ葉　4本　葉と軸に分ける　小口切り　小皿によけておく",
      "鶏もも肉　200g　削ぎ切り　ボウル　砂糖　小さじ1　醤油　小さじ2　下味をもみ込む",
      "",
      "ボウル　だし　200ml　みりん　100ml　醤油　50ml　合わせておく",
      "丼に盛る　温かいご飯　刻みのり",
      "",
      "フライパン　鶏もも肉　長ねぎ　中火　煮立たせる",
      "待ち時間　卵　4個　小鉢　軽く溶く",
      "片付ける　🥢生肉箸　🥣ボウル",
      "",
      "三つ葉　卵　半量回し入れる　40秒　半熟手前で火を止める　20秒",
      "",
      "丼に盛る　三つ葉　仕上げにのせる"
    ].join("\n"),
    blocks: [
      { heat: "none", durationSec: 240, utensils: { kozara: 2, bowl: 1, hashi_raw: 1 } },
      { heat: "none", durationSec: 120, utensils: { bowl: 1, otama: 1, donburi: 2 } },
      { heat: "simmer", durationSec: 150, utensils: { frypan: 1, kobachi: 2, hashi: 1 } },
      { heat: "watch", durationSec: 60, utensils: {} },
      { heat: "none", durationSec: 15, utensils: {} }
    ]
  },
  shogayaki: {
    title: "豚の生姜焼き",
    baseServings: 2,
    draft: [
      "キャベツ　1/6個　千切り　ボウル　水にさらす　ザル　水気を切る　皿に盛る",
      "玉ねぎ　1/2個　薄切り",
      "しょうが　40g　皮ごと　すりおろす　小皿",
      "小鉢　料理酒　大さじ2　醤油　大さじ2.5　一味唐辛子　少々　合わせておく",
      "",
      "フライパン　サラダ油　大さじ1　中火　玉ねぎ　しんなりするまで炒める",
      "豚こま切れ　250g　色が変わるまで炒める",
      "",
      "砂糖　大さじ1　小鉢　煮立たせる　しょうが　仕上げに加えて絡める　火を止める",
      "",
      "皿に盛る　マヨネーズ"
    ].join("\n"),
    blocks: [
      { heat: "none", durationSec: 300, utensils: { bowl: 1, zaru: 1, sara: 2, oroshi: 1, kozara: 1, kobachi: 1 } },
      { heat: "simmer", durationSec: 180, utensils: { frypan: 1, hashi_raw: 1, hashi: 1 } },
      { heat: "watch", durationSec: 90, utensils: {} },
      { heat: "none", durationSec: 60, utensils: {} }
    ]
  },
  nikujaga: {
    title: "王道・肉じゃが",
    baseServings: 2,
    draft: [
      "じゃがいも　4個　皮をむく　一口大に切る　ボウル　水にさらす　ザル　水気を切る",
      "玉ねぎ　1/2個　くし切り　いんげん　6本　ヘタを取る　小皿",
      "しらたき　1パック　鍋　下茹でする　3分　ザルにあげる",
      "",
      "フライパン　サラダ油　大さじ1　中火　玉ねぎ　しらたき　炒め合わせる",
      "牛切り落とし　200g　砂糖　大さじ2　料理酒　大さじ3　醤油　大さじ3　絡める",
      "",
      "じゃがいも　水　300ml　だし昆布　3g　落とし蓋をして煮る　10分",
      "片付ける　🔪まな板・包丁　🥢生肉箸　🥣ボウル",
      "",
      "竹串がスッと通るまで　いんげん　2分　一度取り出す",
      "",
      "火を止める　蓋をしておく　味を含ませる　10分　皿に盛る"
    ].join("\n"),
    blocks: [
      { heat: "simmer", durationSec: 360, utensils: { bowl: 1, zaru: 1, kozara: 1, pot: 1 } },
      { heat: "watch", durationSec: 240, utensils: { frypan: 1, hashi_raw: 1, hera: 1 } },
      { heat: "simmer", durationSec: 600, utensils: { measure: 1, lid: 1 } },
      { heat: "simmer", durationSec: 120, utensils: { kozara: 1, hashi: 1 } },
      { heat: "none", durationSec: 600, utensils: { lid: 1, sara: 2 } }
    ]
  }
};

// --- アプリ状態 ---
let currentLang = "ja";
let currentStage = 1;
let currentCategoryId = "meat_fish";
let historyStack = [];

// 2段階バトンタッチ状態：
// mode = "start"（初期） | "group"（親ボタンから部位・別名展開中） | "follow"（選んだ後の次動作展開中）
let middleBarMode = "start";
let activeGroupName = "";
let activeFollowKey = "";
let activeFollowTitle = "";
let usedInCurrentFollow = {};
let learnedChoices = {};

let recipeTitle = "";
let baseServings = DefaultServingsCount;
let targetServings = DefaultServingsCount;
let lastSyncedRawText = "";
let paragraphs = [];
let selectedParaIndex = 0;

let selectedUnitIndex = 0;
let selectedValueIndex = 3;
let suppressUnitScrollSync = false;
let suppressValueScrollSync = false;

function dict() {
  return window.WagayaVocab[currentLang] || window.WagayaVocab.ja;
}

function utensilName(u) {
  return currentLang === "en" ? u.en : u.ja;
}

function loadLearnedChoices() {
  try {
    const raw = localStorage.getItem(LearnedChoiceStorageKey);
    if (raw) learnedChoices = JSON.parse(raw) || {};
  } catch (_e) {
    learnedChoices = {};
  }
}

function recordLearnedChoice(groupKey, chosenWord) {
  const k = currentLang + ":" + groupKey;
  const arr = Array.isArray(learnedChoices[k]) ? learnedChoices[k] : [];
  const filtered = arr.filter(function (w) { return w !== chosenWord; });
  filtered.unshift(chosenWord);
  learnedChoices[k] = filtered.slice(0, 6);
  try {
    localStorage.setItem(LearnedChoiceStorageKey, JSON.stringify(learnedChoices));
  } catch (_e) {}
}

// 自宅で使った呼び名（例：青ねぎ・豚肩ロースブロック）が自動的に先頭へ並ぶ配列を返す
function getOrderedGroupChoices(groupKey, defaultChoices) {
  const k = currentLang + ":" + groupKey;
  const learned = learnedChoices[k];
  if (!Array.isArray(learned) || learned.length === 0) return defaultChoices;
  const head = learned.filter(function (w) { return defaultChoices.indexOf(w) !== -1; });
  const rest = defaultChoices.filter(function (w) { return head.indexOf(w) === -1; });
  return head.concat(rest);
}

// --- 数値正規化・人数換算（半角カナ・Unicode分数・帯分数・略記・複数形単位にも対応） ---
const UnicodeFractionMap = {
  "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅛": "1/8"
};

function normalizeHalfWidthNumbers(str) {
  if (!str) return "";
  // 全角スペース（パッド区切り）や丸数字を壊さず、半角カタカナ（ﾁｭｰﾌﾞ等）のみ全角カナへ正規化する
  const kanaFixed = String(str).replace(/[\uFF61-\uFF9F]+/g, function (m) {
    return m.normalize ? m.normalize("NFKC") : m;
  });
  let out = "";
  for (let i = 0; i < kanaFixed.length; i++) {
    const ch = kanaFixed[i];
    const code = kanaFixed.charCodeAt(i);
    if (UnicodeFractionMap[ch]) {
      const prev = out[out.length - 1] || "";
      out += /[0-9]$/.test(prev) ? (" " + UnicodeFractionMap[ch]) : UnicodeFractionMap[ch];
    } else if (code >= FullWidthZeroCode && code <= FullWidthNineCode) {
      out += String.fromCharCode(code - HalfWidthDigitShift);
    } else if (ch === "．") {
      out += ".";
    } else if (ch === "／") {
      out += "/";
    } else {
      out += ch;
    }
  }
  return out;
}

function parseAmountNumber(numStr) {
  if (!numStr) return NaN;
  const cleaned = String(numStr).trim();
  if (/^[0-9]+半$/.test(cleaned)) {
    return parseFloat(cleaned) + 0.5;
  }
  // 「1・1/2」「1と1/2」「1 1/2」のような帯分数に対応
  const mixedMatch = cleaned.match(/^([0-9]+)\s*(?:[・と+]|\s)\s*([0-9]+)\/([0-9]+)$/);
  if (mixedMatch) {
    const whole = parseFloat(mixedMatch[1]);
    const num = parseFloat(mixedMatch[2]);
    const den = parseFloat(mixedMatch[3]);
    if (!den) return NaN;
    return whole + num / den;
  }
  if (cleaned.indexOf("/") !== -1) {
    const parts = cleaned.split("/");
    const num = parseFloat(parts[0]);
    const den = parseFloat(parts[1]);
    if (!den) return NaN;
    return num / den;
  }
  return parseFloat(cleaned);
}

function formatCookingNumber(val) {
  const roundedInt = Math.round(val);
  if (Math.abs(val - roundedInt) < FractionMatchTolerance) return String(roundedInt);
  const whole = Math.floor(val);
  const frac = val - whole;
  if (whole === 0) {
    if (Math.abs(frac - 0.5) < FractionMatchTolerance) return "1/2";
    if (Math.abs(frac - 0.25) < FractionMatchTolerance) return "1/4";
    if (Math.abs(frac - 0.75) < FractionMatchTolerance) return "3/4";
    if (Math.abs(frac - 1 / 3) < FractionMatchTolerance) return "1/3";
  }
  return String(Math.round(val * 10) / 10);
}

function scaleLineByServings(rawLine, baseSrv, targetSrv) {
  const norm = normalizeHalfWidthNumbers(rawLine);
  if (!baseSrv || !targetSrv || baseSrv === targetSrv) return norm;
  const ratio = targetSrv / baseSrv;
  if (/分量外/.test(norm)) return norm;

  let converted = norm.replace(
    /(大さじ|小さじ|大匙|小匙)\s*([0-9]+(?:\s*(?:[・と]|\s)\s*[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+|半)?)(強|弱)?/g,
    function (_match, unit, numPart, mod) {
      const val = parseAmountNumber(numPart);
      if (isNaN(val)) return _match;
      const scaled = val * ratio;
      const isTbsp = unit === "大さじ" || unit === "大匙";
      const stdUnit = isTbsp ? "大さじ" : "小さじ";
      const suffix = mod || "";
      if (isTbsp && scaled < 1 && Math.abs(scaled - 0.5) >= FractionMatchTolerance) {
        return "小さじ" + formatCookingNumber(scaled * TspPerTbsp) + suffix;
      }
      return stdUnit + formatCookingNumber(scaled) + suffix;
    }
  );

  // スマホ略記「大1」「酒大1」「小1/2」の人数換算（「大1個」等のサイズ表現や「最大1」は除外）
  converted = converted.replace(
    /(?<![最拡縮極A-Za-z0-9])(大|小)\s*([0-9]+(?:\s*(?:[・と]|\s)\s*[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+|半)?)(強|弱)?(?![0-9A-Za-z個コこ本枚玉株袋缶パック切れ尾節房粒丁束杯膳合センチcm㎝mm㎜分秒度℃倍])/g,
    function (_match, shortU, numPart, mod) {
      const val = parseAmountNumber(numPart);
      if (isNaN(val)) return _match;
      const scaled = val * ratio;
      const suffix = mod || "";
      if (shortU === "大" && scaled < 1 && Math.abs(scaled - 0.5) >= FractionMatchTolerance) {
        return "小" + formatCookingNumber(scaled * TspPerTbsp) + suffix;
      }
      return shortU + formatCookingNumber(scaled) + suffix;
    }
  );

  // 温度（°C / °F）・時間（hr / min / sec / 分 / 秒）・倍率（3倍）は人数倍率換算の対象から除外する
  converted = converted.replace(
    /([0-9]+(?:\s+[0-9]+\/[0-9]+|[・と][0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?)\s*(g|kg|ml|L|cc|カップ|C|個分|本分|枚分|杯分|個|コ|こ|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|膳|振り|ふり|つまみ|株|玉|合(?!の目盛り)|尾|節|房|粒|柵|滴|(?:cm|㎝|センチ)(?!\s*(?:角|幅|大|厚|長|四方|間隔|ほどに切|くらいに切|位に切|に切))|inch(?:es)?(?!\s*(?:thick|cubes?|pieces?|strips?|slices?|chunks?))|heaped tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|fl oz|ounces?|oz|pounds?|lbs?|pints?|pt|quarts?|qt|cloves?|stalks?|ribs?|bunches?|sprigs?|heads?|ears?|sticks?|fillets?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?|packages?|pkgs?)(?![a-zA-Z])/gi,
    function (_match, numPart, unit) {
      const val = parseAmountNumber(numPart);
      if (isNaN(val)) return _match;
      const sp = /^[a-zA-Z]/.test(unit) && unit !== "g" && unit !== "kg" && unit !== "ml" && unit !== "L" && unit !== "cc" && unit !== "C" && unit !== "cm" ? " " : "";
      return formatCookingNumber(val * ratio) + sp + unit;
    }
  );

  return converted;
}

function getScaledUtensilCount(utensilObj, rawCount, baseSrv, targetSrv) {
  if (!rawCount || rawCount <= 0) return 0;
  if (!utensilObj.perPerson || !baseSrv || !targetSrv || baseSrv === targetSrv) return rawCount;
  return Math.max(1, Math.round((rawCount * targetSrv) / baseSrv));
}

function getHeatMeta(key) {
  for (let i = 0; i < HeatChoices.length; i++) {
    if (HeatChoices[i].key === key) return HeatChoices[i];
  }
  return HeatChoices[0];
}

function formatDuration(sec) {
  if (!sec || sec <= 0) return "";
  const mins = Math.floor(sec / SecondsPerMinute);
  const rem = sec % SecondsPerMinute;
  if (currentLang === "en") {
    if (mins === 0) return rem + "s";
    if (rem === 0) return mins + "m";
    return mins + "m " + rem + "s";
  }
  if (mins === 0) return rem + "秒";
  if (rem === 0) return mins + "分";
  return mins + "分" + rem + "秒";
}

function formatClock(totalSec) {
  const mins = Math.floor(totalSec / SecondsPerMinute);
  const secs = totalSec % SecondsPerMinute;
  return mins + ":" + (secs < 10 ? "0" + secs : String(secs));
}

function isWaitLine(line) {
  return /^(待ち時間|Meanwhile)/i.test(line);
}

function isCleanupLine(line) {
  return /^(片付ける|Clean up)/i.test(line);
}
