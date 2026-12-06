/* わが家の味レシピ帳 2段階バトンタッチ＋自宅履歴学習＋日英対応 ロジック */
(function () {
  "use strict";

  // --- 定数定義 ---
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
    { id: "microwave", icon: "♨️", ja: "電子レンジ", en: "Microwave", perPerson: false }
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

  // --- 数値正規化・人数換算（Unicode分数・帯分数・複数形単位にも対応） ---
  const UnicodeFractionMap = {
    "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅛": "1/8"
  };

  function normalizeHalfWidthNumbers(str) {
    if (!str) return "";
    let out = "";
    for (let i = 0; i < str.length; i++) {
      const ch = str[i];
      const code = str.charCodeAt(i);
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

    let converted = norm.replace(
      /(大さじ|小さじ)\s*([0-9]+(?:\s*(?:[・と]|\s)\s*[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?)/g,
      function (_match, unit, numPart) {
        const val = parseAmountNumber(numPart);
        if (isNaN(val)) return _match;
        const scaled = val * ratio;
        if (unit === "大さじ" && scaled < 1 && Math.abs(scaled - 0.5) >= FractionMatchTolerance) {
          return "小さじ" + formatCookingNumber(scaled * TspPerTbsp);
        }
        return unit + formatCookingNumber(scaled);
      }
    );

    // 温度（°C / °F）・時間（hr / min / sec / 分 / 秒）・寸法（cm / inch / mm）は人数倍率換算の対象から除外する
    converted = converted.replace(
      /([0-9]+(?:\s+[0-9]+\/[0-9]+|[・と][0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?)\s*(g|kg|ml|L|cc|カップ|個|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|振り|つまみ|株|玉|合|heaped tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|ounces?|oz|pounds?|lbs?|cloves?|stalks?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?)(?![a-zA-Z])/gi,
      function (_match, numPart, unit) {
        const val = parseAmountNumber(numPart);
        if (isNaN(val)) return _match;
        const sp = /^[a-zA-Z]/.test(unit) ? " " : "";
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

  // ===== 2連スナップドラム制御 =====
  function getCurrentQuantityPhrase() {
    const units = dict().units;
    const uSpec = units[selectedUnitIndex] || units[0];
    const val = uSpec.values[selectedValueIndex] || uSpec.values[0];
    if (currentLang === "en") {
      return val + " " + uSpec.unit;
    }
    return uSpec.isPrefix ? uSpec.unit + val : val + uSpec.unit;
  }

  function updateDrumInsertButtonLabel() {
    const btn = document.getElementById("btnDrumInsert");
    if (btn) btn.textContent = "＋ " + getCurrentQuantityPhrase();
  }

  function highlightDrumSelection(reelEl, activeIndex) {
    reelEl.querySelectorAll(".drum-item").forEach(function (el, idx) {
      el.classList.toggle("selected", idx === activeIndex);
    });
  }

  function scrollReelToIndex(reelEl, idx, smooth) {
    const topPx = idx * DrumItemHeightPx;
    if (smooth) {
      reelEl.scrollTo({ top: topPx, behavior: "smooth" });
    } else {
      reelEl.scrollTop = topPx;
    }
  }

  function buildUnitDrum() {
    const units = dict().units;
    selectedUnitIndex = Math.min(selectedUnitIndex, units.length - 1);
    const reel = document.getElementById("unitDrumReel");
    reel.innerHTML = "";

    const topSp = document.createElement("div");
    topSp.className = "drum-spacer";
    reel.appendChild(topSp);

    units.forEach(function (spec, idx) {
      const item = document.createElement("div");
      item.className = "drum-item" + (idx === selectedUnitIndex ? " selected" : "");
      item.textContent = spec.unit;
      item.addEventListener("click", function () {
        selectDrumUnitByIndex(idx, true);
      });
      reel.appendChild(item);
    });

    const botSp = document.createElement("div");
    botSp.className = "drum-spacer";
    reel.appendChild(botSp);
  }

  function bindDrumScrollEventsOnce() {
    const uReel = document.getElementById("unitDrumReel");
    const vReel = document.getElementById("valueDrumReel");

    uReel.addEventListener("scroll", function () {
      if (suppressUnitScrollSync) return;
      const units = dict().units;
      const idx = Math.min(units.length - 1, Math.max(0, Math.round(uReel.scrollTop / DrumItemHeightPx)));
      if (idx !== selectedUnitIndex) {
        selectedUnitIndex = idx;
        highlightDrumSelection(uReel, idx);
        rebuildValueDrumForCurrentUnit(false);
      }
    });

    vReel.addEventListener("scroll", function () {
      if (suppressValueScrollSync) return;
      const units = dict().units;
      const spec = units[selectedUnitIndex] || units[0];
      const idx = Math.min(spec.values.length - 1, Math.max(0, Math.round(vReel.scrollTop / DrumItemHeightPx)));
      if (idx !== selectedValueIndex) {
        selectedValueIndex = idx;
        highlightDrumSelection(vReel, idx);
        updateDrumInsertButtonLabel();
      }
    });
  }

  function rebuildValueDrumForCurrentUnit(smoothUnit) {
    const units = dict().units;
    const spec = units[selectedUnitIndex] || units[0];
    selectedValueIndex = Math.max(0, spec.values.indexOf(spec.defaultVal));

    const vReel = document.getElementById("valueDrumReel");
    vReel.innerHTML = "";

    const topSp = document.createElement("div");
    topSp.className = "drum-spacer";
    vReel.appendChild(topSp);

    spec.values.forEach(function (vStr, idx) {
      const item = document.createElement("div");
      item.className = "drum-item" + (idx === selectedValueIndex ? " selected" : "");
      item.textContent = vStr;
      item.addEventListener("click", function () {
        selectedValueIndex = idx;
        highlightDrumSelection(vReel, idx);
        scrollReelToIndex(vReel, idx, true);
        updateDrumInsertButtonLabel();
      });
      vReel.appendChild(item);
    });

    const botSp = document.createElement("div");
    botSp.className = "drum-spacer";
    vReel.appendChild(botSp);

    suppressValueScrollSync = true;
    scrollReelToIndex(vReel, selectedValueIndex, Boolean(smoothUnit));
    setTimeout(function () { suppressValueScrollSync = false; }, 120);
    updateDrumInsertButtonLabel();
  }

  function selectDrumUnitByIndex(uIdx, smooth) {
    const units = dict().units;
    if (uIdx < 0 || uIdx >= units.length) return;
    selectedUnitIndex = uIdx;
    const uReel = document.getElementById("unitDrumReel");
    highlightDrumSelection(uReel, uIdx);
    suppressUnitScrollSync = true;
    scrollReelToIndex(uReel, uIdx, smooth);
    setTimeout(function () { suppressUnitScrollSync = false; }, 160);
    rebuildValueDrumForCurrentUnit(false);
  }

  function alignDrumToPreferredUnit(unitName) {
    if (!unitName) return;
    const units = dict().units;
    for (let i = 0; i < units.length; i++) {
      if (units[i].unit === unitName) {
        selectDrumUnitByIndex(i, true);
        return;
      }
    }
  }

  // ===== Line-aligned 式 左右スライド矢印 =====
  function bindHorizontalSlideArrows() {
    document.querySelectorAll("[data-slide-target]").forEach(function (arrowBtn) {
      arrowBtn.addEventListener("click", function () {
        const targetId = arrowBtn.getAttribute("data-slide-target");
        const dir = Number(arrowBtn.getAttribute("data-slide-dir")) || 1;
        const track = document.getElementById(targetId);
        if (!track) return;
        track.scrollBy({ left: dir * HorizontalSlideStepPx, behavior: "smooth" });
      });
    });
  }

  // ===== 言語・テキストUI反映 =====
  function applyUiLanguageStrings() {
    const ui = dict().ui;
    document.getElementById("nav1").textContent = ui.nav1;
    document.getElementById("nav2").textContent = ui.nav2;
    document.getElementById("nav3").textContent = ui.nav3;
    document.getElementById("lblBaseServings").textContent = ui.baseServings;
    document.getElementById("lblTargetServings").textContent = ui.targetServings;
    document.getElementById("btnClear").textContent = ui.clear;
    document.getElementById("draftBox").placeholder = ui.placeholderDraft;
    document.getElementById("btnQuickShoushou").textContent = ui.quickPinch;
    document.getElementById("btnUndo").textContent = ui.undo;
    document.getElementById("btnNewLine").textContent = ui.newline;
    document.getElementById("btnParaBreak").textContent = ui.paraBreak;
    document.getElementById("lblTotalUtensils").textContent = ui.totalUtensilsLabel;
    document.getElementById("recipeTitleInput").placeholder = ui.titlePlaceholder;
    document.getElementById("lblSummaryUtensils").textContent = ui.summaryUtensils;
    document.getElementById("btnSharePng").textContent = ui.shareBtn;

    document.getElementById("langJa").classList.toggle("active", currentLang === "ja");
    document.getElementById("langEn").classList.toggle("active", currentLang === "en");
    renderPresetSelect();
  }

  function switchLanguage(lang) {
    if (lang !== "ja" && lang !== "en") return;
    currentLang = lang;
    middleBarMode = "start";
    activeGroupName = "";
    activeFollowKey = "";
    usedInCurrentFollow = {};
    currentCategoryId = dict().categories[0].id;
    selectedUnitIndex = 0;

    applyUiLanguageStrings();
    buildUnitDrum();
    selectDrumUnitByIndex(0, false);
    renderServingsBars();
    renderNextBar();
    renderCategoryTabsAndPad();
    if (currentStage === 2) renderStage2();
    if (currentStage === 3) renderStage3();
    if (window.FamilyRecipeAuth && typeof window.FamilyRecipeAuth.syncLanguage === "function") {
      window.FamilyRecipeAuth.syncLanguage(currentLang);
    }
  }

  // ===== Stage 1: 2段階バトンタッチ入力 =====
  function pushHistory(val) {
    historyStack.push(val);
    if (historyStack.length > MaxHistoryCount) historyStack.shift();
  }

  function insertTextToken(token) {
    const box = document.getElementById("draftBox");
    pushHistory(box.value);
    const cur = box.value;
    const spacer = currentLang === "en" ? "  " : "　";
    const sep = cur.length === 0 || /[\n\s　]$/.test(cur) ? "" : spacer;
    box.value = cur + sep + token;
    box.scrollTop = box.scrollHeight;
  }

  // 親ボタン（豚肉▸、ねぎ▸ など）を押したとき：本文はまだ汚さず、中段に部位・別名リストを広げる
  function openGroupInMiddleBar(groupKey) {
    const gSpec = dict().groups[groupKey];
    if (!gSpec) return;
    middleBarMode = "group";
    activeGroupName = groupKey;
    document.getElementById("nextChips").scrollLeft = 0;
    renderNextBar();
    renderCategoryTabsAndPad();
  }

  // 展開された部位・別名（豚肩ロースブロック、万能ねぎ等）を押したとき：本文へ入れ、学習し、次動作へバトンタッチ
  function pickWordFromGroup(groupKey, word) {
    const d = dict();
    const gSpec = d.groups[groupKey];
    insertTextToken(word);
    recordLearnedChoice(groupKey, word);

    if (d.wordUnits[word]) {
      alignDrumToPreferredUnit(d.wordUnits[word]);
    } else if (gSpec && gSpec.unit) {
      alignDrumToPreferredUnit(gSpec.unit);
    }

    const followKey = d.followUps[word] ? word : (gSpec ? gSpec.followKey : null);
    if (followKey && d.followUps[followKey]) {
      middleBarMode = "follow";
      activeFollowKey = followKey;
      activeFollowTitle = word;
      usedInCurrentFollow = {};
    } else {
      middleBarMode = "start";
      activeGroupName = "";
    }
    document.getElementById("nextChips").scrollLeft = 0;
    renderNextBar();
    renderCategoryTabsAndPad();
  }

  // 単独語ボタンを押したとき：即座に本文へ入れ、続く動作候補があれば中段へ出す
  function tapDirectWord(word, fromFollowBar) {
    const d = dict();
    insertTextToken(word);

    if (d.wordUnits[word]) {
      alignDrumToPreferredUnit(d.wordUnits[word]);
    }

    if (fromFollowBar) {
      usedInCurrentFollow[word] = true;
    } else if (d.followUps[word]) {
      middleBarMode = "follow";
      activeFollowKey = word;
      activeFollowTitle = word;
      usedInCurrentFollow = {};
      activeGroupName = "";
      document.getElementById("nextChips").scrollLeft = 0;
    }
    renderNextBar();
    renderCategoryTabsAndPad();
  }

  function appendBreak(doubleBreak) {
    const box = document.getElementById("draftBox");
    if (!box.value) return;
    pushHistory(box.value);
    box.value = box.value.replace(/\n+$/, "") + (doubleBreak ? "\n\n" : "\n");
    box.scrollTop = box.scrollHeight;
    middleBarMode = "start";
    activeGroupName = "";
    activeFollowKey = "";
    usedInCurrentFollow = {};
    renderNextBar();
    renderCategoryTabsAndPad();
  }

  function renderNextBar() {
    const d = dict();
    const zone = document.getElementById("nextSuggestZone");
    const labelEl = document.getElementById("nextLabel");
    const host = document.getElementById("nextChips");
    host.innerHTML = "";

    zone.classList.toggle("group-mode", middleBarMode === "group");

    if (middleBarMode === "group" && d.groups[activeGroupName]) {
      const gSpec = d.groups[activeGroupName];
      const ordered = getOrderedGroupChoices(activeGroupName, gSpec.choices);
      labelEl.textContent = d.ui.groupPickHintPrefix + activeGroupName;
      ordered.forEach(function (choiceWord) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "next-btn group-choice-btn";
        btn.textContent = choiceWord;
        btn.addEventListener("click", function () {
          pickWordFromGroup(activeGroupName, choiceWord);
        });
        host.appendChild(btn);
      });
      return;
    }

    if (middleBarMode === "follow" && d.followUps[activeFollowKey]) {
      labelEl.textContent = d.ui.followHintPrefix + activeFollowTitle;
      d.followUps[activeFollowKey].forEach(function (fw) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "next-btn" + (usedInCurrentFollow[fw] ? " used-chip" : "");
        btn.textContent = fw;
        btn.addEventListener("click", function () {
          tapDirectWord(fw, true);
        });
        host.appendChild(btn);
      });
      return;
    }

    labelEl.textContent = d.ui.defaultHint;
    d.defaultStartWords.forEach(function (sw) {
      const btn = document.createElement("button");
      btn.type = "button";
      const isGrp = Boolean(d.groups[sw]);
      btn.className = "next-btn";
      btn.textContent = isGrp ? sw + " ▸" : sw;
      btn.addEventListener("click", function () {
        if (isGrp) {
          openGroupInMiddleBar(sw);
        } else {
          tapDirectWord(sw, false);
        }
      });
      host.appendChild(btn);
    });
  }

  function renderCategoryTabsAndPad() {
    const cats = dict().categories;
    const tabsHost = document.getElementById("catTabGrid");
    const padHost = document.getElementById("padWordsGrid");
    tabsHost.innerHTML = "";
    padHost.innerHTML = "";

    let activeCat = cats[0];
    cats.forEach(function (c) {
      if (c.id === currentCategoryId) activeCat = c;
    });

    cats.forEach(function (c) {
      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.className = "cat-tab-btn" + (c.id === activeCat.id ? " active" : "");
      tBtn.textContent = c.label;
      tBtn.addEventListener("click", function () {
        currentCategoryId = c.id;
        renderCategoryTabsAndPad();
      });
      tabsHost.appendChild(tBtn);
    });

    activeCat.items.forEach(function (item) {
      const btn = document.createElement("button");
      btn.type = "button";
      if (item.group) {
        const isOpen = middleBarMode === "group" && activeGroupName === item.group;
        btn.className = "word-btn group-parent-btn" + (isOpen ? " anchor-active" : "");
        btn.textContent = item.label;
        btn.addEventListener("click", function () {
          openGroupInMiddleBar(item.group);
        });
      } else {
        const badgeCls = item.badge ? " badge-" + item.badge : "";
        btn.className = "word-btn" + badgeCls;
        btn.textContent = item.word;
        btn.addEventListener("click", function () {
          tapDirectWord(item.word, false);
        });
      }
      padHost.appendChild(btn);
    });
  }

  // ===== 何人前・段落同期・Stage 2 / Stage 3 =====
  function renderServingsBars() {
    const baseHost = document.getElementById("baseServingsNums");
    const targetHost = document.getElementById("targetServingsNums");
    baseHost.innerHTML = "";
    targetHost.innerHTML = "";

    ServingsChoices.forEach(function (n) {
      const bBtn = document.createElement("button");
      bBtn.type = "button";
      bBtn.className = "srv-num-btn" + (baseServings === n ? " active" : "");
      bBtn.textContent = String(n);
      bBtn.addEventListener("click", function () {
        baseServings = n;
        targetServings = n;
        renderServingsBars();
      });
      baseHost.appendChild(bBtn);

      const tBtn = document.createElement("button");
      tBtn.type = "button";
      tBtn.className = "srv-num-btn" + (targetServings === n ? " active" : "");
      tBtn.textContent = String(n);
      tBtn.addEventListener("click", function () {
        targetServings = n;
        renderServingsBars();
        renderStage3();
      });
      targetHost.appendChild(tBtn);
    });

    const unitTxt = dict().ui.servingsUnit;
    const bUnit = document.createElement("span");
    bUnit.className = "srv-unit-text";
    bUnit.textContent = unitTxt;
    baseHost.appendChild(bUnit);

    const tUnit = document.createElement("span");
    tUnit.className = "srv-unit-text";
    tUnit.textContent = unitTxt;
    targetHost.appendChild(tUnit);
  }

  let activePresetKey = "";

  function renderPresetSelect() {
    const sel = document.getElementById("presetSelect");
    if (!sel) return;
    const ui = dict().ui;
    sel.innerHTML = "";

    const newOpt = document.createElement("option");
    newOpt.value = "__new__";
    newOpt.textContent = ui.newRecipeOption || (currentLang === "en" ? "New Recipe" : "新規作成");
    sel.appendChild(newOpt);

    if (currentEditingRecipeId) {
      const editOpt = document.createElement("option");
      editOpt.value = "__editing__";
      const curName = (recipeTitle || "").trim() || (ui.untitledEmpty || (currentLang === "en" ? "Untitled Recipe" : "無題のレシピ"));
      editOpt.textContent = (ui.editingOptionPrefix || (currentLang === "en" ? "Editing: " : "編集中：")) + curName;
      sel.appendChild(editOpt);
    }

    PresetMenuItems.forEach(function (item) {
      const opt = document.createElement("option");
      opt.value = item.key;
      opt.textContent = currentLang === "en" ? item.labelEn : item.labelJa;
      sel.appendChild(opt);
    });

    if (activePresetKey) {
      sel.value = activePresetKey;
    } else if (currentEditingRecipeId) {
      sel.value = "__editing__";
    } else {
      sel.value = "__new__";
    }
  }

  let importedHeaderIngredients = [];

  function loadSamplePreset(key) {
    const preset = SamplePresets[key];
    if (!preset) return;
    const targetLang = preset.lang || "ja";
    activePresetKey = key;
    importedHeaderIngredients = [];
    if (currentLang !== targetLang) {
      switchLanguage(targetLang);
    }
    const box = document.getElementById("draftBox");
    box.value = preset.draft;
    recipeTitle = preset.title;
    baseServings = Number(preset.baseServings) || DefaultServingsCount;
    targetServings = baseServings;
    document.getElementById("recipeTitleInput").value = recipeTitle;
    middleBarMode = "start";
    activeGroupName = "";
    usedInCurrentFollow = {};
    syncTextToParagraphs(true);

    paragraphs.forEach(function (p, i) {
      if (preset.blocks[i]) {
        p.heat = preset.blocks[i].heat;
        p.durationSec = preset.blocks[i].durationSec;
        p.utensils = JSON.parse(JSON.stringify(preset.blocks[i].utensils));
      }
    });
    lastSyncedRawText = serializeParagraphsToRawText();
    renderPresetSelect();
    renderServingsBars();
    renderNextBar();
    renderCategoryTabsAndPad();
    if (currentStage === 2) renderStage2();
    if (currentStage === 3) renderStage3();
    if (window.FamilyRecipeAuth && typeof window.FamilyRecipeAuth.syncLanguage === "function") {
      window.FamilyRecipeAuth.syncLanguage(currentLang);
    }
  }

  // ===== 貼り付け・自由文レシピのスマート自動分解エンジン =====
  const MaxCandidateTitleLength = 42;
  const IngredientHeadingRegex = /^(?:[【［<＜■◆●★*#\-=＝\s]*)(?:材料|食材|用意するもの|ingredients?)(?:[\s（(].*?)?[】］>＞:：=\s]*$/i;
  const StepHeadingRegex = /^(?:[【［<＜■◆●★*#\-=＝\s]*)(?:作り方|つくり方|手順|調理手順|レシピ|directions?|instructions?|method|steps?|preparation)(?:[\s（(].*?)?[】］>＞:：=\s]*$/i;
  const StepNumberPrefixRegex = /^(?:step\s*[0-9]{1,2}[:.)．\s]+|[0-9]{1,2}\s*[.)．、]\s*|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫]\s*|[（(][0-9]{1,2}[)）]\s*)/i;
  const MaterialBulletLineRegex = /^(?:[・●▪▫\-*☆◎]|[A-CＡ-Ｃ][)）:：\s])\s*.+(?:(?:大さじ|小さじ)\s*[0-9]|[0-9./]+\s*(?:g|kg|ml|L|cc|カップ|個|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|tbsp|tsp|cup|oz|lb|clove|pcs|slice|can|pack)|少々|適量|ひとつまみ)/i;

  function detectServingsFromText(line) {
    const jaMatch = line.match(/(?:約)?\s*([1-6])\s*(?:〜[1-6]\s*)?(?:人前|人分)/);
    if (jaMatch) return Number(jaMatch[1]);
    const enMatch = line.match(/(?:serves|servings?\s*:?)\s*([1-6])\b|\b([1-6])\s*(?:servings?|srv)\b/i);
    if (enMatch) return Number(enMatch[1] || enMatch[2]);
    return 0;
  }

  function isPadTokenizedText(raw) {
    return (raw.indexOf("　") !== -1 || /[A-Za-z0-9]\s{2,}[A-Za-z0-9]/.test(raw)) &&
      !IngredientHeadingRegex.test((raw.split("\n")[0] || "").trim()) &&
      !/\n\s*[【［■]?(?:材料|作り方|Ingredients|Instructions)/i.test(raw);
  }

  // 空行も番号もないベタ書き手順文を、調理工程の切れ目（句点・フェーズ転換）で段落配列に分割する
  function splitFreeformStepsIntoBlocks(stepLines) {
    const blocks = [];
    let currentLines = [];

    function flushCurrent() {
      if (currentLines.length > 0) {
        blocks.push(currentLines);
        currentLines = [];
      }
    }

    const hasExplicitNumbers = stepLines.some(function (l) { return StepNumberPrefixRegex.test(l); });

    stepLines.forEach(function (rawLine) {
      if (rawLine === "__PARA_BREAK__") {
        flushCurrent();
        return;
      }
      const line = rawLine.replace(StepNumberPrefixRegex, "").trim();
      if (!line) return;

      if (hasExplicitNumbers && StepNumberPrefixRegex.test(rawLine)) {
        flushCurrent();
        currentLines.push(line);
        return;
      }

      // 1行の中に複数の文（「〜する。〜する。」）が詰まっている場合は文単位に分解してフェーズ分けする
      const jaSentences = line.indexOf("。") !== -1
        ? line.split(/(?<=。)\s*/).map(function (s) { return s.trim(); }).filter(Boolean)
        : null;

      if (jaSentences && jaSentences.length >= 2) {
        jaSentences.forEach(function (sent) {
          const normalizedSent = sent.replace(/^(?:その間に|煮ている間に|焼いている間に|茹でている間に|待ち時間に)[、\s]*/, "待ち時間　");
          if (/^待ち時間　/.test(normalizedSent) && currentLines.length > 0) {
            currentLines.push(normalizedSent);
            return;
          }
          const isNewPhase = /^(?:次に|続いて|別の|フライパン|鍋|小鍋|ボウル|耐熱|オーブン|トースター|火を止め|器に|皿に|丼に|盛り付)/.test(normalizedSent);
          if (currentLines.length > 0 && (isNewPhase || currentLines.length >= 2)) {
            flushCurrent();
          }
          currentLines.push(normalizedSent);
        });
        return;
      }

      const enSentences = (!jaSentences && /\.\s+[A-Z]/.test(line))
        ? line.split(/(?<=[.!?])\s+(?=[A-Z])/).map(function (s) { return s.trim(); }).filter(Boolean)
        : null;

      if (enSentences && enSentences.length >= 2) {
        enSentences.forEach(function (sent) {
          const normalizedSent = sent.replace(/^Meanwhile[,:\s]+/i, "Meanwhile  ");
          if (/^Meanwhile\s{2}/i.test(normalizedSent) && currentLines.length > 0) {
            currentLines.push(normalizedSent);
            return;
          }
          const isNewPhase = /^(?:Next|Then|In a |Heat |Preheat |Bring |Remove from heat|Transfer |Plate |Serve |Garnish )/i.test(normalizedSent);
          if (currentLines.length > 0 && (isNewPhase || currentLines.length >= 2)) {
            flushCurrent();
          }
          currentLines.push(normalizedSent);
        });
        return;
      }

      currentLines.push(line);
    });

    flushCurrent();
    return blocks;
  }

  // 段落テキストから「使う食器・器具」「加熱時間（秒）」「火の監視度合い」を自動推定する
  function inferBlockMetadataFromLines(lines, seenSingleUtensils) {
    const joined = lines.join(" ");
    const utensils = {};

    function markSingle(id) {
      if (!seenSingleUtensils[id]) {
        seenSingleUtensils[id] = true;
        utensils[id] = 1;
      }
    }

    if (/フライパン|\bskillet\b|\bfrying pan\b/i.test(joined)) markSingle("frypan");
    if (/(?:^|[^a-zA-Z])(?:小鍋|大鍋|深鍋|土鍋|圧力鍋|鍋(?!底|肌))|\b(?:saucepan|pot|dutch oven)\b/i.test(joined)) markSingle("pot");
    if (/蓋|ふた|フタ|\blid\b|\bcover\b/i.test(joined)) markSingle("lid");
    if (/ザル|ざる|\bcolander\b|\bstrainer\b|\bsieve\b/i.test(joined)) markSingle("zaru");
    if (/すりおろ|おろし金|おろし器|大根おろし|\bgrate|\bgrater\b/i.test(joined)) markSingle("oroshi");
    if (/皮をむ|ピーラー|\bpeel|\bpeeler\b/i.test(joined)) markSingle("peeler");
    if (/キッチンバサミ|ハサミ|\bshears\b|\bscissors\b/i.test(joined)) markSingle("scissors");
    if (/天板|耐熱皿|耐熱容器|グラタン皿|\bsheet pan\b|\bbaking sheet\b|\broasting pan\b|\bbaking dish\b/i.test(joined)) markSingle("tenpan");
    if (/トースター|オーブン|グリル|\boven\b|\btoaster\b|\broast\b|\bbake\b|\bbroil\b/i.test(joined)) markSingle("toaster");
    if (/電子レンジ|レンジ|[56]00\s*W|\bmicrowave\b/i.test(joined)) markSingle("microwave");
    if (/お玉|レードル|\bladle\b/i.test(joined)) markSingle("otama");
    if (/木べら|ゴムべら|ヘラ|\bspatula\b/i.test(joined)) markSingle("hera");
    if (/トング|\btongs\b/i.test(joined)) markSingle("tongs");
    if (/菜箸|\bchopsticks\b/i.test(joined)) markSingle("hashi");

    if (/ボウル|\bbowl\b/i.test(joined) && !/\brice bowl\b|\bsmall bowl\b/i.test(joined)) utensils.bowl = 1;
    if (/バット|ポリ袋|アイラップ|保存袋|\bzip-top\b|\btray\b/i.test(joined)) utensils.bat = 1;
    if (/小鉢|\bsmall bowl\b/i.test(joined)) utensils.kobachi = 1;
    if (/小皿|ココット/i.test(joined)) utensils.kozara = 1;

    if (/丼|\brice bowl\b/i.test(joined)) {
      if (!seenSingleUtensils.donburi) {
        seenSingleUtensils.donburi = true;
        utensils.donburi = baseServings;
      }
    } else if (/皿に盛|器に盛|盛り付け|皿に敷|\bserving plate\b|\btransfer to a plate\b|\bgarnish and serve\b|\bserve\b/i.test(joined)) {
      if (!seenSingleUtensils.sara) {
        seenSingleUtensils.sara = true;
        utensils.sara = baseServings;
      }
    }

    // 時間抽出（「4等分」「2人分」「半分」を除外）
    let durationSec = 0;
    const timeRe = /(?:約|about\s*)?([0-9]+(?:\.[0-9]+)?)(?:\s*[〜~\-–]\s*([0-9]+(?:\.[0-9]+)?))?\s*(時間|分(?!前)|秒|hours?|hrs?|minutes?|mins?|seconds?|secs?)(?![a-zA-Z])/gi;
    let tm;
    while ((tm = timeRe.exec(joined)) !== null) {
      const idx = tm.index;
      const prevChar = idx > 0 ? joined[idx - 1] : "";
      if (prevChar === "等" || prevChar === "人" || prevChar === "半") continue;
      const n1 = parseFloat(tm[1]);
      const n2 = tm[2] ? parseFloat(tm[2]) : n1;
      const avg = (n1 + n2) / 2;
      const unit = tm[3].toLowerCase();
      if (unit === "時間" || /^h/.test(unit)) durationSec += Math.round(avg * 3600);
      else if (unit === "分" || /^m/.test(unit)) durationSec += Math.round(avg * 60);
      else durationSec += Math.round(avg);
    }

    // 火の監視度合い推定
    let heat = "none";
    if (/強火|炒め|焼き色|こんがり|焦が|とろみ|絡め|からめ|半熟|揚げ|\bhigh heat\b|\bmedium-high\b|\bsear\b|\bstir-fry\b|\bsaut[eé]\b|\bbaste\b|\bgolden brown\b/i.test(joined)) {
      heat = "watch";
    } else if (/弱火|中火|煮込|煮る|煮立|茹で|ゆで|蒸し|沸か|オーブン|トースター|レンジ|[56]00\s*W|\bsimmer\b|\bboil\b|\broast\b|\bbake\b|\bsteam\b|\bmicrowave\b|\boven\b|\bmedium heat\b|\blow heat\b/i.test(joined)) {
      heat = "simmer";
    }

    return { heat: heat, durationSec: durationSec, utensils: utensils };
  }

  function syncTextToParagraphs(forceRebuild) {
    const box = document.getElementById("draftBox");
    const raw = normalizeHalfWidthNumbers(box.value.replace(/\r\n/g, "\n"));
    box.value = raw;
    if (!forceRebuild && raw === lastSyncedRawText && paragraphs.length > 0) return;

    if (!raw.trim()) {
      paragraphs = [{ lines: ["—"], heat: "none", durationSec: 0, utensils: {} }];
      selectedParaIndex = 0;
      lastSyncedRawText = raw;
      return;
    }

    // 自由文（貼り付けレシピ文・メモ文）の場合は、タイトル・人数・【材料】セクション・手順分割を実行する
    if (!activePresetKey && !isPadTokenizedText(raw)) {
      const rawLines = raw.split("\n");
      const headerIngLines = [];
      const stepRawLines = [];
      let mode = "auto";
      let detectedSrv = 0;
      let nonEmptySeen = 0;

      for (let i = 0; i < rawLines.length; i++) {
        const trimmed = rawLines[i].trim();
        if (!trimmed) {
          if (mode !== "ing" && stepRawLines.length > 0 && stepRawLines[stepRawLines.length - 1] !== "__PARA_BREAK__") {
            stepRawLines.push("__PARA_BREAK__");
          }
          continue;
        }
        nonEmptySeen += 1;

        const srvInLine = detectServingsFromText(trimmed);
        if (srvInLine > 0 && !detectedSrv) detectedSrv = srvInLine;

        if (IngredientHeadingRegex.test(trimmed)) {
          mode = "ing";
          continue;
        }
        if (StepHeadingRegex.test(trimmed)) {
          mode = "step";
          continue;
        }

        // 先頭行が短い料理名見出し（例：「肉じゃが（2人前）」）の場合はタイトルに自動設定する
        if (
          nonEmptySeen === 1 &&
          trimmed.length <= MaxCandidateTitleLength &&
          !/[。.!?]$/.test(trimmed) &&
          !StepNumberPrefixRegex.test(trimmed) &&
          !MaterialBulletLineRegex.test(trimmed) &&
          !/(?:大さじ|小さじ|[0-9]+\s*(?:g|ml|cc|個|本|枚|tbsp|tsp|cup|oz|lb))/i.test(trimmed) &&
          rawLines.length >= 3
        ) {
          const cleanedTitle = trimmed
            .replace(/^[【［<＜■◆●★*#\-\s]+|[】］>＞\s]+$/g, "")
            .replace(/[（(][^）)]*(?:人前|人分|serves|servings?|srv)[^）)]*[）)]/gi, "")
            .replace(/\s*(?:[1-6]\s*(?:人前|人分)|serves\s*[1-6]).*$/i, "")
            .replace(/[\s（(]+$/, "")
            .trim();
          if (cleanedTitle && !recipeTitle.trim()) {
            recipeTitle = cleanedTitle;
            const titleIn = document.getElementById("recipeTitleInput");
            if (titleIn) titleIn.value = recipeTitle;
          }
          continue;
        }

        if (mode === "ing") {
          // 【作り方】見出しが省略されて急に「1. 玉ねぎを切る。」が始まった場合は手順へ切り替える
          if (StepNumberPrefixRegex.test(trimmed) || (trimmed.length > 22 && /[。]$/.test(trimmed))) {
            mode = "step";
            stepRawLines.push(trimmed);
          } else {
            headerIngLines.push(trimmed);
          }
        } else if (mode === "auto" && stepRawLines.length === 0 && MaterialBulletLineRegex.test(trimmed) && !/[。]$/.test(trimmed)) {
          headerIngLines.push(trimmed);
        } else {
          stepRawLines.push(trimmed);
        }
      }

      if (detectedSrv >= 1 && detectedSrv <= 6) {
        baseServings = detectedSrv;
        targetServings = detectedSrv;
        renderServingsBars();
      }

      // もし材料リストだけしか貼られておらず手順が0行だった場合は、本文としてそのまま残す
      const effectiveStepLines = stepRawLines.filter(function (l) { return l !== "__PARA_BREAK__"; }).length > 0
        ? stepRawLines
        : headerIngLines;

      if (headerIngLines.length > 0 && effectiveStepLines !== headerIngLines) {
        importedHeaderIngredients = parseHeaderIngredientLines(headerIngLines);
      }

      const freeBlocks = splitFreeformStepsIntoBlocks(effectiveStepLines);
      if (freeBlocks.length > 0) {
        const seenSingle = {};
        paragraphs = freeBlocks.map(function (lines, idx) {
          const prev = (!forceRebuild && paragraphs[idx]) ? paragraphs[idx] : null;
          const inferred = inferBlockMetadataFromLines(lines, seenSingle);
          const hasPrevUtensils = prev && Object.keys(prev.utensils || {}).some(function (k) { return prev.utensils[k] > 0; });
          return {
            lines: lines,
            heat: (prev && prev.heat !== "none") ? prev.heat : inferred.heat,
            durationSec: (prev && prev.durationSec > 0) ? prev.durationSec : inferred.durationSec,
            utensils: hasPrevUtensils ? prev.utensils : inferred.utensils
          };
        });
        selectedParaIndex = Math.min(selectedParaIndex, paragraphs.length - 1);
        const normalizedStepsText = serializeParagraphsToRawText();
        if (headerIngLines.length > 0 && effectiveStepLines !== headerIngLines) {
          box.value = normalizedStepsText;
        }
        lastSyncedRawText = box.value;
        lastIngSourceSignature = "";
        return;
      }
    }

    const chunks = raw
      .split(/\n\s*\n+/)
      .map(function (block) {
        return block.split("\n").map(function (line) { return line.trim(); }).filter(Boolean);
      })
      .filter(function (lines) { return lines.length > 0; });

    if (chunks.length === 0) {
      paragraphs = [{ lines: ["—"], heat: "none", durationSec: 0, utensils: {} }];
      selectedParaIndex = 0;
      lastSyncedRawText = raw;
      return;
    }

    const seenSinglePad = {};
    paragraphs = chunks.map(function (lines, idx) {
      const prev = paragraphs[idx];
      const inferred = inferBlockMetadataFromLines(lines, seenSinglePad);
      const hasPrevUtensils = prev && Object.keys(prev.utensils || {}).some(function (k) { return prev.utensils[k] > 0; });
      return {
        lines: lines,
        heat: (prev && prev.heat !== "none") ? prev.heat : inferred.heat,
        durationSec: (prev && prev.durationSec > 0) ? prev.durationSec : inferred.durationSec,
        utensils: hasPrevUtensils ? prev.utensils : inferred.utensils
      };
    });
    selectedParaIndex = Math.min(selectedParaIndex, paragraphs.length - 1);
    lastSyncedRawText = raw;
  }

  function serializeParagraphsToRawText() {
    return paragraphs.map(function (p) { return p.lines.join("\n"); }).join("\n\n");
  }

  function writeBackParagraphsToText() {
    const text = serializeParagraphsToRawText();
    document.getElementById("draftBox").value = text;
    lastSyncedRawText = text;
  }

  function computeTotalUtensils(applyTargetScale) {
    const totals = {};
    paragraphs.forEach(function (p) {
      Object.keys(p.utensils).forEach(function (uid) {
        const count = p.utensils[uid] || 0;
        if (count > 0) totals[uid] = (totals[uid] || 0) + count;
      });
    });
    if (applyTargetScale) {
      UtensilCatalog.forEach(function (u) {
        if (totals[u.id]) {
          totals[u.id] = getScaledUtensilCount(u, totals[u.id], baseServings, targetServings);
        }
      });
    }
    return totals;
  }

  function computeTotalTimes() {
    let totalSec = 0;
    let watchSec = 0;
    paragraphs.forEach(function (p) {
      const d = Number(p.durationSec) || 0;
      totalSec += d;
      if (p.heat === "watch") watchSec += d;
    });
    return { totalSec: totalSec, watchSec: watchSec };
  }

  function switchStage(stageNum) {
    if (stageNum !== 1) syncTextToParagraphs(false);
    currentStage = stageNum;

    document.getElementById("nav1").classList.toggle("active", stageNum === 1);
    document.getElementById("nav2").classList.toggle("active", stageNum === 2);
    document.getElementById("nav3").classList.toggle("active", stageNum === 3);

    document.getElementById("stage1").classList.toggle("hidden", stageNum !== 1);
    document.getElementById("stage2").classList.toggle("hidden", stageNum !== 2);
    document.getElementById("stage3").classList.toggle("hidden", stageNum !== 3);

    if (stageNum === 2) renderStage2();
    if (stageNum === 3) {
      renderServingsBars();
      renderStage3();
    }
  }

  function splitParagraphAt(paraIdx, lineIdxAfter) {
    const target = paragraphs[paraIdx];
    if (!target || lineIdxAfter < 0 || lineIdxAfter >= target.lines.length - 1) return;

    const firstLines = target.lines.slice(0, lineIdxAfter + 1);
    const secondLines = target.lines.slice(lineIdxAfter + 1);
    target.lines = firstLines;

    paragraphs.splice(paraIdx + 1, 0, {
      lines: secondLines,
      heat: "none",
      durationSec: 0,
      utensils: {}
    });
    selectedParaIndex = paraIdx + 1;
    writeBackParagraphsToText();
    renderStage2();
  }

  function mergeWithPrevious(paraIdx) {
    if (paraIdx <= 0 || paraIdx >= paragraphs.length) return;
    const prev = paragraphs[paraIdx - 1];
    const cur = paragraphs[paraIdx];
    prev.lines = prev.lines.concat(cur.lines);

    Object.keys(cur.utensils).forEach(function (uid) {
      prev.utensils[uid] = (prev.utensils[uid] || 0) + (cur.utensils[uid] || 0);
    });
    if (prev.heat === "none" && cur.heat !== "none") prev.heat = cur.heat;
    prev.durationSec = (Number(prev.durationSec) || 0) + (Number(cur.durationSec) || 0);

    paragraphs.splice(paraIdx, 1);
    selectedParaIndex = paraIdx - 1;
    writeBackParagraphsToText();
    renderStage2();
  }

  function collectCleanupCandidates(upToIdx) {
    const ui = dict().ui;
    const candidates = [ui.knifeBoardToken];
    const seen = {};
    seen[ui.knifeBoardToken] = true;
    const excludeIds = { frypan: true, pot: true, lid: true, donburi: true, sara: true, toaster: true, microwave: true };

    for (let i = 0; i <= upToIdx && i < paragraphs.length; i++) {
      const uMap = paragraphs[i].utensils || {};
      UtensilCatalog.forEach(function (u) {
        if (excludeIds[u.id]) return;
        if ((uMap[u.id] || 0) > 0) {
          const token = u.icon + utensilName(u);
          if (!seen[token]) {
            seen[token] = true;
            candidates.push(token);
          }
        }
      });
    }
    return candidates;
  }

  function toggleCleanupItemInParagraph(paraObj, itemToken) {
    if (!paraObj) return;
    const prefix = dict().ui.cleanupPrefix;
    const sep = currentLang === "en" ? "  " : "　";
    let cleanIdx = -1;
    for (let i = 0; i < paraObj.lines.length; i++) {
      if (isCleanupLine(paraObj.lines[i])) {
        cleanIdx = i;
        break;
      }
    }
    if (cleanIdx === -1) {
      paraObj.lines.push(prefix + sep + itemToken);
    } else {
      const body = paraObj.lines[cleanIdx].replace(/^(片付ける|Clean up)\s*/i, "");
      const parts = body.split(/\s{2,}|　/).map(function (s) { return s.trim(); }).filter(Boolean);
      const pos = parts.indexOf(itemToken);
      if (pos >= 0) {
        parts.splice(pos, 1);
      } else {
        parts.push(itemToken);
      }
      if (parts.length === 0) {
        paraObj.lines.splice(cleanIdx, 1);
      } else {
        paraObj.lines[cleanIdx] = prefix + sep + parts.join(sep);
      }
    }
    writeBackParagraphsToText();
    renderStage2();
  }

  function renderStage2() {
    const ui = dict().ui;
    const totals = computeTotalUtensils(false);
    const stripHost = document.getElementById("stripItems");
    stripHost.innerHTML = "";
    let hasAny = false;
    UtensilCatalog.forEach(function (u) {
      const c = totals[u.id] || 0;
      if (c <= 0) return;
      hasAny = true;
      const pill = document.createElement("span");
      pill.className = "strip-pill";
      pill.textContent = u.icon + utensilName(u) + "×" + c;
      stripHost.appendChild(pill);
    });
    if (!hasAny) {
      const empty = document.createElement("span");
      empty.style.color = "#6e685f";
      empty.textContent = ui.emptyUtensils;
      stripHost.appendChild(empty);
    }

    const blocksHost = document.getElementById("blocksScroll");
    blocksHost.innerHTML = "";

    paragraphs.forEach(function (p, pIdx) {
      if (pIdx > 0) {
        const mergeDiv = document.createElement("div");
        mergeDiv.className = "merge-divider";
        const mBtn = document.createElement("button");
        mBtn.type = "button";
        mBtn.className = "merge-btn";
        mBtn.textContent = ui.mergeAbove;
        mBtn.addEventListener("click", function () { mergeWithPrevious(pIdx); });
        mergeDiv.appendChild(mBtn);
        blocksHost.appendChild(mergeDiv);
      }

      const card = document.createElement("div");
      const selClass = pIdx === selectedParaIndex ? " selected" : "";
      const heatClass = p.heat !== "none" ? " heat-" + p.heat : "";
      card.className = "para-card" + selClass + heatClass;
      card.addEventListener("click", function () {
        selectedParaIndex = pIdx;
        renderStage2();
      });

      const topRow = document.createElement("div");
      topRow.className = "para-top-row";
      const idxSpan = document.createElement("span");
      idxSpan.className = "para-index";
      idxSpan.textContent = ui.paraPrefix + (pIdx + 1) + (pIdx === selectedParaIndex ? ui.selectedSuffix : "");
      topRow.appendChild(idxSpan);

      const hm = getHeatMeta(p.heat);
      const badges = document.createElement("div");
      badges.className = "para-meta-badges";
      if (p.heat !== "none") {
        const ht = document.createElement("span");
        ht.className = "mini-tag " + p.heat;
        ht.textContent = currentLang === "en" ? hm.en : hm.ja;
        badges.appendChild(ht);
      }
      if (p.durationSec > 0) {
        const tt = document.createElement("span");
        tt.className = "mini-tag time";
        tt.textContent = formatDuration(p.durationSec);
        badges.appendChild(tt);
      }
      topRow.appendChild(badges);
      card.appendChild(topRow);

      const uKeys = UtensilCatalog.filter(function (u) { return (p.utensils[u.id] || 0) > 0; });
      if (uKeys.length > 0) {
        const uRow = document.createElement("div");
        uRow.className = "para-utensils-row";
        uKeys.forEach(function (u) {
          const count = p.utensils[u.id];
          const chip = document.createElement("button");
          chip.type = "button";
          chip.className = "attached-chip";
          chip.textContent = u.icon + utensilName(u) + (count > 1 ? "×" + count : "") + " ×";
          chip.addEventListener("click", function (ev) {
            ev.stopPropagation();
            p.utensils[u.id] = Math.max(0, count - 1);
            renderStage2();
          });
          uRow.appendChild(chip);
        });
        card.appendChild(uRow);
      }

      p.lines.forEach(function (lineText, lIdx) {
        const lineDiv = document.createElement("div");
        const wait = isWaitLine(lineText);
        const clean = isCleanupLine(lineText);
        const cls = clean ? " cleanup-line" : wait ? " wait-line" : "";
        lineDiv.className = "para-line" + cls;
        lineDiv.textContent = clean ? "🚰 " + lineText : wait ? "💡 " + lineText : lineText;
        card.appendChild(lineDiv);

        if (lIdx < p.lines.length - 1) {
          const spBtn = document.createElement("button");
          spBtn.type = "button";
          spBtn.className = "split-line-btn";
          spBtn.textContent = ui.splitHere;
          spBtn.addEventListener("click", function (ev) {
            ev.stopPropagation();
            splitParagraphAt(pIdx, lIdx);
          });
          card.appendChild(spBtn);
        }
      });

      blocksHost.appendChild(card);
    });

    renderStampDock();
  }

  function renderStampDock() {
    const ui = dict().ui;
    const sel = paragraphs[selectedParaIndex] || paragraphs[0];
    document.getElementById("dockTargetText").textContent =
      ui.dockHintPrefix + (selectedParaIndex + 1) + ui.dockHintSuffix;

    const uHost = document.getElementById("dockUtensils");
    uHost.innerHTML = "";
    UtensilCatalog.forEach(function (u) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stamp-btn";
      btn.textContent = "＋" + u.icon + utensilName(u);
      btn.addEventListener("click", function () {
        if (!sel) return;
        sel.utensils[u.id] = (sel.utensils[u.id] || 0) + 1;
        renderStage2();
      });
      uHost.appendChild(btn);
    });

    const htHost = document.getElementById("dockHeatTime");
    htHost.innerHTML = "";
    HeatChoices.forEach(function (hc) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stamp-btn" + (sel && sel.heat === hc.key ? " active" : "");
      btn.textContent = currentLang === "en" ? hc.en : hc.ja;
      btn.addEventListener("click", function () {
        if (!sel) return;
        sel.heat = hc.key;
        renderStage2();
      });
      htHost.appendChild(btn);
    });

    TimeChoicesSec.forEach(function (tc) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stamp-btn" + (sel && sel.durationSec === tc.sec ? " active" : "");
      btn.textContent = currentLang === "en" ? tc.en : tc.ja;
      btn.addEventListener("click", function () {
        if (!sel) return;
        sel.durationSec = tc.sec;
        renderStage2();
      });
      htHost.appendChild(btn);
    });

    const clHost = document.getElementById("dockCleanup");
    clHost.innerHTML = "";
    const currentCleanLine = sel
      ? (sel.lines.filter(function (l) { return isCleanupLine(l); })[0] || "")
      : "";
    const candidates = collectCleanupCandidates(selectedParaIndex);
    candidates.forEach(function (token) {
      const active = currentCleanLine.indexOf(token) !== -1;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stamp-btn" + (active ? " active" : "");
      btn.textContent = ui.cleanupBtnPrefix + token;
      btn.addEventListener("click", function () {
        toggleCleanupItemInParagraph(sel, token);
      });
      clHost.appendChild(btn);
    });
  }

  // ===== Stage 3（完成写真1枚添付 ＆ PNG書き出し） =====
  const MaxPhotoLongSidePx = 1200;
  const ExportPhotoHeightRatio = 0.625;
  let dishPhotoImg = null;
  let dishPhotoDataUrl = "";

  function handleDishPhotoFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = function () {
      const rawImg = new Image();
      rawImg.onload = function () {
        const w = rawImg.naturalWidth || rawImg.width;
        const h = rawImg.naturalHeight || rawImg.height;
        if (!w || !h) return;
        const scale = Math.min(1, MaxPhotoLongSidePx / Math.max(w, h));
        const rw = Math.max(1, Math.round(w * scale));
        const rh = Math.max(1, Math.round(h * scale));
        const c = document.createElement("canvas");
        c.width = rw;
        c.height = rh;
        const cx = c.getContext("2d");
        cx.drawImage(rawImg, 0, 0, rw, rh);
        const compressedUrl = c.toDataURL("image/jpeg", 0.88);
        const readyImg = new Image();
        readyImg.onload = function () {
          dishPhotoImg = readyImg;
          dishPhotoDataUrl = compressedUrl;
          renderStage3();
        };
        readyImg.src = compressedUrl;
      };
      rawImg.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  }

  function drawCoverImageRounded(ctx, img, x, y, boxW, boxH, radius) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const boxRatio = boxW / boxH;
    const imgRatio = iw / ih;
    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;
    if (imgRatio > boxRatio) {
      sw = ih * boxRatio;
      sx = (iw - sw) / 2;
    } else {
      sh = iw / boxRatio;
      sy = (ih - sh) / 2;
    }
    ctx.save();
    drawRoundBox(ctx, x, y, boxW, boxH, radius, null, null);
    ctx.clip();
    ctx.drawImage(img, sx, sy, sw, sh, x, y, boxW, boxH);
    ctx.restore();
    drawRoundBox(ctx, x, y, boxW, boxH, radius, null, "#d8d3ca");
  }

  // --- 本文から二度打ち不要で「食材・調味料＋換算済み分量」を自動抽出する（温度・時間・寸法は除外） ---
  const QuantityTokenRegex = /^(?:(?:大さじ|小さじ)\s*[0-9./]+|[0-9./]+\s*(?:g|kg|ml|L|cc|カップ|個|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|振り|つまみ|heaped tbsp|tbsp|tsp|cup|oz|lb|clove|stalk|knob|splash|pcs|slice|can|pack)|少々|適量|ひとつまみ|ふたつまみ|ふたつかみ|a pinch)$/i;
  const PartModifiers = { "青い部分": true, "白い部分": true };
  let cachedIngredientLookup = null;
  let cachedExcludeLookup = null;
  let cachedSortedJaIngredients = [];
  let cachedSortedEnIngredients = [];

  function ensureIngredientLookups() {
    if (cachedIngredientLookup) return;
    cachedIngredientLookup = {};
    cachedExcludeLookup = {
      "待ち時間": true, "Meanwhile": true, "片付ける": true, "Clean up": true,
      "お玉": true, "茹で汁": true, "煮汁": true, "水気": true, "水分": true,
      "厚さ": true, "幅": true, "長さ": true, "大きさ": true, "全体": true, "表面": true, "片面": true, "両面": true,
      "鍋": true, "フライパン": true, "ボウル": true, "耐熱容器": true, "耐熱皿": true, "皿": true, "器": true
    };
    UtensilCatalog.forEach(function (u) {
      cachedExcludeLookup[u.ja] = true;
      cachedExcludeLookup[u.en] = true;
    });

    const jaList = [];
    const enList = [];

    ["ja", "en"].forEach(function (lk) {
      const vd = window.WagayaVocab[lk];
      if (!vd) return;
      const ingCatIds = { meat_fish: true, veg_staple: true, seasoning: true };
      vd.categories.forEach(function (cat) {
        const isIngCat = Boolean(ingCatIds[cat.id]);
        cat.items.forEach(function (it) {
          if (it.word) {
            if (isIngCat) {
              cachedIngredientLookup[it.word] = true;
              if (lk === "ja") jaList.push(it.word);
              else enList.push(it.word);
            } else {
              cachedExcludeLookup[it.word] = true;
            }
          }
          if (it.group && vd.groups[it.group]) {
            vd.groups[it.group].choices.forEach(function (ch) {
              if (isIngCat) {
                cachedIngredientLookup[ch] = true;
                if (lk === "ja") jaList.push(ch);
                else enList.push(ch);
              } else {
                cachedExcludeLookup[ch] = true;
              }
            });
          }
        });
      });
    });

    // 一般的な別名・表記ゆれも辞書に追加
    ["しょうゆ", "酒", "こしょう", "塩・こしょう", "サラダオイル", "オリーブオイル", "ごま", "片栗粉", "小麦粉", "豚こま肉", "鶏もも", "鶏むね", "牛こま肉"].forEach(function (alias) {
      cachedIngredientLookup[alias] = true;
      jaList.push(alias);
    });

    cachedSortedJaIngredients = Array.from(new Set(jaList)).sort(function (a, b) { return b.length - a.length; });
    cachedSortedEnIngredients = Array.from(new Set(enList)).sort(function (a, b) { return b.length - a.length; });
  }

  const PrepNoteTokens = {
    "すりおろし": { text: "すりおろし", keepWithQty: true },
    "すりおろす": { text: "すりおろし", keepWithQty: true },
    "おろす": { text: "すりおろし", keepWithQty: true },
    "大根おろしにする": { text: "すりおろし", keepWithQty: true },
    "みじん切り": { text: "みじん切り", keepWithQty: false },
    "細かめのみじん切り": { text: "細みじん切り", keepWithQty: false },
    "粗みじん切り": { text: "粗みじん切り", keepWithQty: false },
    "薄切り": { text: "薄切り", keepWithQty: false },
    "斜め薄切り": { text: "斜め薄切り", keepWithQty: false },
    "千切り": { text: "千切り", keepWithQty: false },
    "細切り": { text: "細切り", keepWithQty: false },
    "小口切り": { text: "小口切り", keepWithQty: false },
    "輪切り": { text: "輪切り", keepWithQty: false },
    "くし切り": { text: "くし切り", keepWithQty: false },
    "厚めのくし切り": { text: "厚めくし切り", keepWithQty: false },
    "乱切り": { text: "乱切り", keepWithQty: false },
    "斜め乱切り": { text: "斜め乱切り", keepWithQty: false },
    "ざく切り": { text: "ざく切り", keepWithQty: false },
    "一口大に切る": { text: "一口大", keepWithQty: false },
    "削ぎ切り": { text: "削ぎ切り", keepWithQty: false },
    "grate": { text: "grated", keepWithQty: true },
    "grated": { text: "grated", keepWithQty: true },
    "mince": { text: "minced", keepWithQty: false },
    "finely chop": { text: "finely chopped", keepWithQty: false },
    "thinly slice": { text: "thinly sliced", keepWithQty: false },
    "slice into rounds": { text: "sliced", keepWithQty: false },
    "slice at an angle": { text: "sliced", keepWithQty: false },
    "cut into strips": { text: "strips", keepWithQty: false },
    "cut into chunks": { text: "chunks", keepWithQty: false },
    "roughly chop": { text: "roughly chopped", keepWithQty: false },
    "dice": { text: "diced", keepWithQty: false },
    "halve": { text: "halved", keepWithQty: false }
  };

  let editableIngredients = [];
  let lastIngSourceSignature = "";

  function stepLabelForNumber(stepNum) {
    if (!stepNum) return "";
    return currentLang === "en" ? "Step " + stepNum : "手順" + stepNum;
  }

  // 同じ食材名（例：玉ねぎ）が複数の手順で出てきたら、離さずその食材の直下へ隣り合わせに挿入する
  function insertIngredientGrouped(list, newEntry) {
    let lastSameIdx = -1;
    for (let i = 0; i < list.length; i++) {
      if (list[i].baseName === newEntry.baseName) {
        lastSameIdx = i;
      }
    }
    if (lastSameIdx >= 0) {
      list.splice(lastSameIdx + 1, 0, newEntry);
    } else {
      list.push(newEntry);
    }
  }

  // --- 自由文・【材料】リスト行からの食材・分量抽出ヘルパー ---
  const FreeQtyPatternSrc = "(?:(?:大さじ|小さじ)\\s*[0-9]+(?:\\s*(?:[・と]|\\s)\\s*[0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+)?|[0-9]+(?:\\s+[0-9]+\\/[0-9]+|[・と][0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+)?\\s*(?:g|kg|ml|L|cc|カップ|個|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|振り|つまみ|株|玉|合)(?![a-zA-Z])|少々|適量|ひとつまみ|ふたつまみ|ふたつかみ)";
  const EnLeadingQtyRegex = /^([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|ounces?|oz|pounds?|lbs?|g|kg|ml|L|cloves?|stalks?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?|packages?)|a\s+pinch)\s+(?:of\s+)?(.+)$/i;

  function cleanExtractedJaName(rawPrefix, isFromMaterialList) {
    ensureIngredientLookups();
    let s = String(rawPrefix || "")
      .replace(/^[\s　・●▪▫\-*☆◎A-CＡ-Ｃ)）:：、。/／]+/, "")
      .replace(/[:：…・\s　約〜~（(]+$/, "")
      .trim();
    if (!s) return "";

    // 材料リスト行の左辺はすでに食材名単体のため、複合語（「牛切り落とし肉」等）を壊さずそのまま返す
    if (isFromMaterialList) {
      return cachedExcludeLookup[s] ? "" : s;
    }

    // 1) 末尾が既知の食材名（または「〜肉」）と一致すれば最長一致で採用する
    for (let i = 0; i < cachedSortedJaIngredients.length; i++) {
      const kw = cachedSortedJaIngredients[i];
      if (s === kw || s.endsWith(kw)) {
        return kw;
      }
      if (s === kw + "肉" || s.endsWith(kw + "肉")) {
        return kw + "肉";
      }
    }

    // 2) 未知の食材名は、複合名詞（「切り落とし肉」「こま切れ肉」等）を壊さないよう「動詞連用形＋て/、」または1文字助詞で切る
    const parts = s.split(/(?:[、。（）「」『』【】・\s　/／]|フライパンに|小鍋に|大鍋に|鍋に|ボウルに|耐熱容器に|小鉢に|小鉢で|器に|皿に|中に|上に|後に|(?:入れ|加え|混ぜ|切っ|炒め|焼い|煮て|茹で|ゆで|熱し|ひい|引い|敷い|溶い|溶かし|振っ|まぶし|漬け|添え|のせ|かけ|和え)て?|[でにをとがはへやも])/);
    const tail = (parts[parts.length - 1] || "").replace(/^[の]+/, "").trim();
    if (!tail || tail.length > 18 || cachedExcludeLookup[tail]) return "";
    if (/^(?:中火|弱火|強火|火|水気|時間|半分|[0-9]+)$/.test(tail)) return "";
    return tail;
  }

  function cleanExtractedEnName(rawRest) {
    let s = String(rawRest || "")
      .replace(/\(.*?\)/g, "")
      .split(/,|\b(?:and|in|into|to|for|until|over|with|on|at|then)\b/i)[0]
      .replace(/\b(?:finely|roughly|thinly|freshly|chopped|minced|diced|sliced|grated|peeled|melted|softened|divided|to taste|optional)\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!s || s.split(" ").length > 5 || cachedExcludeLookup[s]) return "";
    return s;
  }

  function parseHeaderIngredientLines(lines) {
    ensureIngredientLookups();
    const out = [];

    lines.forEach(function (rawLine) {
      const cleanedLine = normalizeHalfWidthNumbers(rawLine)
        .replace(/^[・●▪▫\-*☆◎]+\s*/, "")
        .replace(/^[A-CＡ-Ｃ][)）:：\s]+/, "")
        .trim();
      if (!cleanedLine) return;

      // 「醤油・みりん・酒 各大さじ2」パターン
      const eachMatch = cleanedLine.match(new RegExp("^(.+?)\\s*各\\s*(" + FreeQtyPatternSrc + ")", "i"));
      if (eachMatch) {
        const names = eachMatch[1].split(/[・、,／/＆&]|(?<=[^\s])と(?=[^\s])/).map(function (x) {
          return cleanExtractedJaName(x, true);
        }).filter(Boolean);
        names.forEach(function (nm) {
          out.push({ baseName: nm, baseQty: eachMatch[2].trim(), prepText: "" });
        });
        return;
      }

      // 英語の材料行「2 tbsp olive oil, minced」または「1 1/2 lbs chicken thighs」
      const enMatch = cleanedLine.match(EnLeadingQtyRegex);
      if (enMatch) {
        const enName = cleanExtractedEnName(enMatch[2]);
        if (enName) {
          out.push({ baseName: enName, baseQty: enMatch[1].trim(), prepText: "" });
          return;
        }
      }

      // 1行に「醤油 大さじ2、砂糖 大さじ1」のようにカンマ区切りで複数ある場合に対応
      const segments = cleanedLine.split(/[、，]/).map(function (s) { return s.trim(); }).filter(Boolean);
      segments.forEach(function (seg) {
        let prepMemo = "";
        const parenMatch = seg.match(/[（(]([^）)]+)[）)]/);
        if (parenMatch && PrepNoteTokens[parenMatch[1].trim()]) {
          prepMemo = PrepNoteTokens[parenMatch[1].trim()].text;
        }
        const noParen = seg.replace(/[（(][^）)]*[）)]/g, " ").trim();

        const jaQtyRe = new RegExp("^(.*?)[:：…・\\s　]*(" + FreeQtyPatternSrc + ")\\s*$", "i");
        const m = noParen.match(jaQtyRe);
        if (m) {
          const nm = cleanExtractedJaName(m[1], true);
          if (nm) {
            out.push({ baseName: nm, baseQty: m[2].trim(), prepText: prepMemo });
            return;
          }
        }

        // 「卵 2個」以外の単位や「塩・こしょう 少々」「黒こしょう（適量）」などのフォールバック
        const spMatch = noParen.match(/^([^\s:：…]+?)[\s:：…]+([0-9./]+[^\s]*|適量|少々|お好みで|to taste)$/i);
        if (spMatch) {
          const nm2 = cleanExtractedJaName(spMatch[1], true);
          if (nm2) {
            out.push({ baseName: nm2, baseQty: spMatch[2].trim(), prepText: prepMemo });
          }
        }
      });
    });

    return out;
  }

  function extractIngredientsFromFreeformStepLine(normLine, stepNum, outItems, existingNamesMap) {
    let working = normLine;

    // 1) 文中の「醤油・みりん 各大さじ2」パターンを先に抽出してマスクする
    const inlineEachRe = new RegExp("([^。！？\\n]{2,28}?)\\s*各\\s*(" + FreeQtyPatternSrc + ")", "gi");
    working = working.replace(inlineEachRe, function (_full, leftPart, qtyPart) {
      const names = leftPart.split(/[・、,／/＆&]|と/).map(function (x) {
        return cleanExtractedJaName(x, false);
      }).filter(Boolean);
      names.forEach(function (nm) {
        if (existingNamesMap && existingNamesMap[nm]) return;
        insertIngredientGrouped(outItems, {
          baseName: nm,
          parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyPart.trim(), prepText: "", keepPrepWithQty: false }]
        });
      });
      return " ";
    });

    // 2) 英語の自然文「2 tbsp olive oil」「3 cloves garlic」を抽出
    const enInlineRe = /\b([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|ounces?|oz|pounds?|lbs?|cloves?|stalks?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?)|a\s+pinch\s+of)\s+(?:of\s+)?([a-zA-Z][a-zA-Z\s-]{1,26})/gi;
    let em;
    while ((em = enInlineRe.exec(working)) !== null) {
      const qtyStr = em[1].replace(/\s+of$/i, "").trim();
      const enName = cleanExtractedEnName(em[2]);
      if (enName && !(existingNamesMap && existingNamesMap[enName.toLowerCase()])) {
        insertIngredientGrouped(outItems, {
          baseName: enName,
          parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyStr, prepText: "", keepPrepWithQty: false }]
        });
      }
    }

    // 3) 日本語の自然文「豚こま肉250gと玉ねぎ1/2個を薄切りにし、醤油大さじ2を加える」を抽出
    const jaInlineRe = new RegExp("(" + FreeQtyPatternSrc + ")", "gi");
    let lastEnd = 0;
    let jm;
    const pickedInLine = {};
    while ((jm = jaInlineRe.exec(working)) !== null) {
      const qtyStr = jm[1].trim();
      const prefixSlice = working.slice(Math.max(lastEnd, jm.index - 22), jm.index);
      const afterSlice = working.slice(jm.index + jm[0].length, jm.index + jm[0].length + 12);
      lastEnd = jm.index + jm[0].length;

      const jaName = cleanExtractedJaName(prefixSlice, false);
      if (!jaName || (existingNamesMap && existingNamesMap[jaName])) continue;

      let prepText = "";
      let keepPrep = false;
      if (/^(?:を?\s*すりおろ)/.test(afterSlice)) {
        prepText = "すりおろし";
        keepPrep = true;
      }
      pickedInLine[jaName] = true;
      insertIngredientGrouped(outItems, {
        baseName: jaName,
        parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyStr, prepText: prepText, keepPrepWithQty: keepPrep }]
      });
    }

    // 4) 【材料】欄が無い場合のみ、分量なしで登場した定番調味料（塩こしょう・マヨネーズ等）を補完する
    if (!existingNamesMap) {
      ["塩こしょう", "黒こしょう", "粗びき黒こしょう", "七味唐辛子", "一味唐辛子", "マヨネーズ", "からし", "わさび", "白ごま", "刻みのり", "かつお節"].forEach(function (condiment) {
        if (!pickedInLine[condiment] && working.indexOf(condiment) !== -1) {
          insertIngredientGrouped(outItems, {
            baseName: condiment,
            parts: [{ stepNum: stepNum, partStr: "", baseQty: "", prepText: "", keepPrepWithQty: false }]
          });
        }
      });
    }
  }

  function rebuildEditableIngredientsFromText() {
    ensureIngredientLookups();
    const items = [];
    const headerNamesMap = importedHeaderIngredients.length > 0 ? {} : null;

    if (importedHeaderIngredients.length > 0) {
      importedHeaderIngredients.forEach(function (hi) {
        headerNamesMap[hi.baseName] = true;
        headerNamesMap[hi.baseName.toLowerCase()] = true;
        insertIngredientGrouped(items, {
          baseName: hi.baseName,
          parts: [{
            stepNum: 0,
            partStr: "",
            baseQty: hi.baseQty || "",
            prepText: hi.prepText || "",
            keepPrepWithQty: Boolean(hi.prepText)
          }]
        });
      });
    }

    paragraphs.forEach(function (p, pIdx) {
      const stepNum = pIdx + 1;
      p.lines.forEach(function (rawLine) {
        if (!rawLine || rawLine === "—" || isCleanupLine(rawLine)) return;
        const normLine = normalizeHalfWidthNumbers(rawLine).replace(/^(待ち時間|Meanwhile)\s*/i, "");

        // スペース区切りが無い自然文（貼り付けレシピ・手打ち文）は自然文パーサーで抽出する
        const hasPadDelimiters = normLine.indexOf("　") !== -1 || /\s{2,}/.test(normLine);
        if (!hasPadDelimiters) {
          extractIngredientsFromFreeformStepLine(normLine, stepNum, items, headerNamesMap);
          return;
        }

        const tokens = normLine.split(/\s{2,}|　/).map(function (t) { return t.trim(); }).filter(Boolean);

        let i = 0;
        while (i < tokens.length) {
          const tok = tokens[i];
          const next1 = tokens[i + 1] || "";
          const isKnownIng = Boolean(cachedIngredientLookup[tok]);
          const isHandTypedWithQty = !cachedExcludeLookup[tok] && !QuantityTokenRegex.test(tok) && QuantityTokenRegex.test(next1);

          if (isKnownIng || isHandTypedWithQty) {
            const ingName = tok;
            let cursor = i + 1;
            let partStr = "";
            if (PartModifiers[tokens[cursor]]) {
              partStr = tokens[cursor];
              cursor += 1;
            }
            let baseQty = "";
            if (tokens[cursor] && QuantityTokenRegex.test(tokens[cursor])) {
              baseQty = tokens[cursor];
              cursor += 1;
            }
            let prepText = "";
            let keepPrepWithQty = false;
            if (tokens[cursor] && PrepNoteTokens[tokens[cursor]]) {
              prepText = PrepNoteTokens[tokens[cursor]].text;
              keepPrepWithQty = PrepNoteTokens[tokens[cursor]].keepWithQty;
              cursor += 1;
            }

            if (!(headerNamesMap && headerNamesMap[ingName])) {
              insertIngredientGrouped(items, {
                baseName: ingName,
                parts: [{
                  stepNum: stepNum,
                  partStr: partStr,
                  baseQty: baseQty,
                  prepText: prepText,
                  keepPrepWithQty: keepPrepWithQty
                }]
              });
            }
            i = cursor;
          } else {
            i += 1;
          }
        }
      });
    });

    editableIngredients = items;
    lastIngSourceSignature = serializeParagraphsToRawText();
  }

  function ensureEditableIngredientsSynced() {
    const sig = serializeParagraphsToRawText();
    if (sig !== lastIngSourceSignature) {
      rebuildEditableIngredientsFromText();
    }
  }

  function countSameIngredientRows(baseName) {
    let c = 0;
    for (let i = 0; i < editableIngredients.length; i++) {
      if (editableIngredients[i].baseName === baseName) c += 1;
    }
    return c;
  }

  function formatSinglePartAmount(pt, showCutHint) {
    const scaledQty = pt.baseQty
      ? scaleLineByServings(pt.baseQty, baseServings, targetServings)
      : "";
    const pieces = [];
    if (pt.partStr) pieces.push(pt.partStr);
    if (scaledQty) pieces.push(scaledQty);
    if (pt.prepText) {
      if (!scaledQty || pt.keepPrepWithQty || showCutHint) {
        pieces.push(pt.prepText);
      }
    }
    return pieces.join(" ");
  }

  // 合算済み（partsが複数）の場合は「手順1 1個 ＋ 手順4 すりおろし」の形式で返す
  function formatEntryDisplayQty(entry, hasUnresolvedSibling) {
    const parts = entry.parts || [];
    if (parts.length === 0) return "";
    if (parts.length === 1) {
      return formatSinglePartAmount(parts[0], hasUnresolvedSibling);
    }

    const joiner = currentLang === "en" ? " + " : " ＋ ";
    let allSameStep = true;
    for (let i = 1; i < parts.length; i++) {
      if (parts[i].stepNum !== parts[0].stepNum) {
        allSameStep = false;
        break;
      }
    }

    return parts.map(function (pt) {
      const amt = formatSinglePartAmount(pt, false);
      const sLbl = (!allSameStep && pt.stepNum) ? stepLabelForNumber(pt.stepNum) : "";
      if (sLbl && amt) return sLbl + " " + amt;
      return sLbl || amt;
    }).filter(Boolean).join(joiner);
  }

  // Stage 3 画面と PNG 書き出しの両方で使う換算済み食材配列を返す
  function extractIngredientsSummary() {
    ensureEditableIngredientsSynced();
    return editableIngredients.map(function (entry) {
      const sibCount = countSameIngredientRows(entry.baseName);
      const hasSibling = sibCount > 1;
      const qtyText = formatEntryDisplayQty(entry, hasSibling);
      let stepPrefix = "";
      if (hasSibling && entry.parts.length === 1 && entry.parts[0].stepNum) {
        stepPrefix = stepLabelForNumber(entry.parts[0].stepNum);
      }
      const fullQty = stepPrefix && qtyText
        ? stepPrefix + " " + qtyText
        : (stepPrefix || qtyText);
      return {
        name: entry.baseName,
        stepBadge: stepPrefix,
        bodyQty: qtyText,
        qty: fullQty
      };
    });
  }

  // 2行目以降の同食材で［＋］を押したとき、上の同食材行へ「手順1 1個 ＋ 手順4 すりおろし」として合算する
  function mergeIngredientIntoFirst(targetIdx) {
    const cur = editableIngredients[targetIdx];
    if (!cur) return;
    for (let i = 0; i < targetIdx; i++) {
      if (editableIngredients[i].baseName === cur.baseName) {
        editableIngredients[i].parts = (editableIngredients[i].parts || []).concat(cur.parts || []);
        editableIngredients.splice(targetIdx, 1);
        renderStage3();
        return;
      }
    }
  }

  function renderStage3() {
    ensureEditableIngredientsSynced();
    const totals = computeTotalUtensils(true);
    const times = computeTotalTimes();
    const ingredients = extractIngredientsSummary();
    const ui = dict().ui;
    const srvUnit = ui.servingsUnit;

    const photoLbl = document.getElementById("lblPhotoLabel");
    const photoBtn = document.getElementById("btnPickPhoto");
    const removeBtn = document.getElementById("btnRemovePhoto");
    const previewWrap = document.getElementById("dishPhotoPreviewWrap");
    const previewImg = document.getElementById("dishPhotoPreviewImg");

    if (photoLbl) {
      photoLbl.textContent = ui.photoLabel || (currentLang === "en" ? "📷 Photo" : "📷 完成写真");
    }

    if (dishPhotoDataUrl) {
      photoBtn.textContent = ui.changePhotoBtn || (currentLang === "en" ? "Change" : "変える");
      removeBtn.textContent = ui.removePhotoBtn || (currentLang === "en" ? "Remove" : "外す");
      removeBtn.classList.remove("hidden");
      previewWrap.classList.remove("hidden");
      previewImg.src = dishPhotoDataUrl;
    } else {
      photoBtn.textContent = ui.addPhotoBtn || (currentLang === "en" ? "Choose" : "選ぶ");
      removeBtn.classList.add("hidden");
      previewWrap.classList.add("hidden");
      previewImg.removeAttribute("src");
    }

    const scaleNotice = document.getElementById("scaleNotice");
    if (baseServings !== targetServings) {
      scaleNotice.classList.remove("hidden");
      scaleNotice.textContent = currentLang === "en"
        ? "Scaled from " + baseServings + " to " + targetServings + " servings (cooking times unchanged)"
        : "基準 " + baseServings + "人前 ➔ " + targetServings + "人前に分量と盛り皿を自動換算中（調理時間はそのまま）";
    } else {
      scaleNotice.classList.add("hidden");
    }

    const timeInfo = document.getElementById("summaryTimeText");
    const timeParts = [targetServings + srvUnit];
    if (times.totalSec > 0) {
      timeParts.push((currentLang === "en" ? "Total " : "計 ") + formatDuration(times.totalSec));
    }
    if (times.watchSec > 0) {
      timeParts.push((currentLang === "en" ? "Active " : "張り付き ") + formatDuration(times.watchSec));
    }
    timeInfo.textContent = timeParts.join(" ／ ");

    const uHost = document.getElementById("summaryChips");
    uHost.innerHTML = "";
    let anyU = false;
    UtensilCatalog.forEach(function (u) {
      const c = totals[u.id] || 0;
      if (c <= 0) return;
      anyU = true;
      const sp = document.createElement("span");
      sp.className = "summary-chip";
      sp.textContent = u.icon + " " + utensilName(u) + " ×" + c;
      uHost.appendChild(sp);
    });
    if (!anyU) {
      const sp = document.createElement("span");
      sp.style.fontSize = "12.5px";
      sp.style.color = "#6e685f";
      sp.textContent = "—";
      uHost.appendChild(sp);
    }

    // 食材・調味料一覧（同食材は隣り合わせで並べ、［＋］合算 ／ ［－］削除）の描画
    const ingHead = document.getElementById("lblSummaryIngredients");
    const resetBtn = document.getElementById("btnResetIngredients");
    const ingListHost = document.getElementById("ingredientsGrid");
    ingHead.textContent = (ui.summaryIngredients || (currentLang === "en" ? "Ingredients" : "食材・調味料")) +
      "（" + targetServings + srvUnit + "）";
    resetBtn.textContent = ui.resetIngBtn || (currentLang === "en" ? "↻ Reset" : "↻ 戻す");
    resetBtn.onclick = function () {
      rebuildEditableIngredientsFromText();
      renderStage3();
    };

    ingListHost.innerHTML = "";
    const seenFirstOfName = {};
    ingredients.forEach(function (scaledItem, idx) {
      const isSecondOrLater = Boolean(seenFirstOfName[scaledItem.name]);
      seenFirstOfName[scaledItem.name] = true;

      const row = document.createElement("div");
      row.className = "ing-edit-row" + (isSecondOrLater ? " grouped-child" : "");

      const main = document.createElement("div");
      main.className = "ing-edit-main";

      const nSpan = document.createElement("span");
      nSpan.className = "ing-name";
      nSpan.textContent = (isSecondOrLater ? "↳ " : "") + scaledItem.name;
      main.appendChild(nSpan);

      if (scaledItem.stepBadge) {
        const sBadge = document.createElement("span");
        sBadge.className = "ing-step-badge";
        sBadge.textContent = scaledItem.stepBadge;
        main.appendChild(sBadge);
      }

      if (scaledItem.bodyQty) {
        const qSpan = document.createElement("span");
        qSpan.className = "ing-qty";
        qSpan.textContent = scaledItem.bodyQty;
        main.appendChild(qSpan);
      }

      const actions = document.createElement("div");
      actions.className = "ing-edit-actions";

      if (isSecondOrLater) {
        const plusBtn = document.createElement("button");
        plusBtn.type = "button";
        plusBtn.className = "ing-plus-btn";
        plusBtn.title = currentLang === "en" ? "Add to above" : "上の行に合算する";
        plusBtn.textContent = "＋";
        plusBtn.addEventListener("click", function () {
          mergeIngredientIntoFirst(idx);
        });
        actions.appendChild(plusBtn);
      }

      const minusBtn = document.createElement("button");
      minusBtn.type = "button";
      minusBtn.className = "ing-minus-btn";
      minusBtn.title = currentLang === "en" ? "Remove" : "この行を消す";
      minusBtn.textContent = "－";
      minusBtn.addEventListener("click", function () {
        editableIngredients.splice(idx, 1);
        renderStage3();
      });
      actions.appendChild(minusBtn);

      row.appendChild(main);
      row.appendChild(actions);
      ingListHost.appendChild(row);
    });

    const addNameIn = document.getElementById("ingAddName");
    const addQtyIn = document.getElementById("ingAddQty");
    const addBtn = document.getElementById("btnIngAdd");
    addNameIn.placeholder = currentLang === "en" ? "Ingredient" : "食材";
    addQtyIn.placeholder = currentLang === "en" ? "Amount" : "分量";
    addBtn.textContent = ui.addIngBtn || (currentLang === "en" ? "Add" : "足す");
    addBtn.onclick = function () {
      const nVal = addNameIn.value.trim();
      const qVal = normalizeHalfWidthNumbers(addQtyIn.value.trim());
      if (!nVal) return;
      insertIngredientGrouped(editableIngredients, {
        baseName: nVal,
        parts: [{
          stepNum: 0,
          partStr: "",
          baseQty: qVal,
          prepText: "",
          keepPrepWithQty: false
        }]
      });
      addNameIn.value = "";
      addQtyIn.value = "";
      renderStage3();
    };

    const tlHost = document.getElementById("cardTimeline");
    tlHost.innerHTML = "";
    let elapsed = 0;

    paragraphs.forEach(function (p, idx) {
      const hm = getHeatMeta(p.heat);
      const row = document.createElement("div");
      row.className = "tl-row";

      const rail = document.createElement("div");
      rail.className = "tl-rail";
      const clk = document.createElement("div");
      clk.className = "tl-clock";
      clk.textContent = times.totalSec > 0 ? formatClock(elapsed) : "#" + (idx + 1);
      const bar = document.createElement("div");
      bar.className = "tl-bar " + hm.key;
      rail.appendChild(clk);
      rail.appendChild(bar);

      const card = document.createElement("div");
      card.className = "tl-card " + hm.key;

      const top = document.createElement("div");
      top.className = "tl-card-top";

      const leftBadges = document.createElement("div");
      leftBadges.className = "para-meta-badges";
      const hTag = document.createElement("span");
      hTag.className = "mini-tag " + (hm.key === "none" ? "time" : hm.key);
      hTag.textContent = currentLang === "en" ? hm.viewEn : hm.viewJa;
      leftBadges.appendChild(hTag);

      UtensilCatalog.forEach(function (u) {
        const rawC = p.utensils[u.id] || 0;
        const c = getScaledUtensilCount(u, rawC, baseServings, targetServings);
        if (c > 0) {
          const uSpan = document.createElement("span");
          uSpan.className = "mini-tag time";
          uSpan.textContent = u.icon + utensilName(u) + (c > 1 ? "×" + c : "");
          leftBadges.appendChild(uSpan);
        }
      });
      top.appendChild(leftBadges);

      if (p.durationSec > 0) {
        const dur = document.createElement("span");
        dur.style.fontSize = "12px";
        dur.style.fontWeight = "700";
        dur.style.color = "#6e685f";
        dur.textContent = formatDuration(p.durationSec);
        top.appendChild(dur);
      }
      card.appendChild(top);

      p.lines.forEach(function (ln) {
        const scaledText = scaleLineByServings(ln, baseServings, targetServings);
        const div = document.createElement("div");
        const wait = isWaitLine(scaledText);
        const clean = isCleanupLine(scaledText);
        const cls = clean ? " cleanup-line" : wait ? " wait-line" : "";
        div.className = "para-line" + cls;
        div.textContent = clean ? "🚰 " + scaledText : wait ? "💡 " + scaledText : scaledText;
        card.appendChild(div);
      });

      row.appendChild(rail);
      row.appendChild(card);
      tlHost.appendChild(row);

      elapsed += Number(p.durationSec) || 0;
    });
  }

  // 英数字の単語塊は途中で分断せず、日本語文字は1字単位で折り返す
  function wrapTextLines(ctx, text, maxWidth) {
    const tokens = String(text || "").match(/[A-Za-z0-9'./°+-]+|[\s\S]/gu) || [];
    const out = [];
    let cur = "";
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (cur === "" && /^[ \t]+$/.test(tok)) continue;
      const test = cur + tok;
      if (ctx.measureText(test).width > maxWidth && cur.length > 0) {
        out.push(cur.replace(/[ \t]+$/, ""));
        cur = /^[ \t]+$/.test(tok) ? "" : tok;
        while (cur.length > 1 && ctx.measureText(cur).width > maxWidth) {
          let splitAt = 1;
          while (splitAt < cur.length && ctx.measureText(cur.slice(0, splitAt + 1)).width <= maxWidth) {
            splitAt += 1;
          }
          out.push(cur.slice(0, splitAt));
          cur = cur.slice(splitAt);
        }
      } else {
        cur = test;
      }
    }
    if (cur) out.push(cur.replace(/[ \t]+$/, ""));
    return out;
  }

  function drawRoundBox(ctx, x, y, w, h, r, fill, stroke) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2; ctx.stroke(); }
  }

  function exportPngCard() {
    const fontFamily = '"Hiragino Kaku Gothic ProN", "Yu Gothic UI", "Meiryo", sans-serif';
    const mCanvas = document.createElement("canvas");
    const mCtx = mCanvas.getContext("2d");

    const innerW = ExportCanvasWidthPx - ExportOuterPadPx * 2;
    const cardW = innerW - ExportRailWidthPx;
    const cardTextW = cardW - ExportCardPadPx * 2;
    const totals = computeTotalUtensils(true);
    const times = computeTotalTimes();
    const ui = dict().ui;
    const photoBoxH = dishPhotoImg ? Math.round(innerW * ExportPhotoHeightRatio) : 0;

    const utensilLabels = [];
    UtensilCatalog.forEach(function (u) {
      const c = totals[u.id] || 0;
      if (c > 0) utensilLabels.push(u.icon + " " + utensilName(u) + " ×" + c);
    });

    let yCalc = ExportOuterPadPx;
    mCtx.font = "700 " + ExportTitleFontPx + "px " + fontFamily;
    const baseTitle = (recipeTitle || "").trim() || (currentLang === "en" ? "Family Recipe" : "わが家のレシピ");
    const titleStr = baseTitle + " (" + targetServings + " " + ui.servingsUnit + ")";
    const titleLines = wrapTextLines(mCtx, titleStr, innerW);
    yCalc += titleLines.length * (ExportTitleFontPx + ExportTitleLineGapPx) + ExportMetaFontPx + ExportSectionGapPx;

    if (photoBoxH > 0) {
      yCalc += photoBoxH + ExportSectionGapPx;
    }

    mCtx.font = "700 " + ExportSubFontPx + "px " + fontFamily;
    let uRows = 1;
    let rx = 0;
    utensilLabels.forEach(function (lbl) {
      const w = mCtx.measureText(lbl).width + ExportChipPadXPx * 2;
      if (rx > 0 && rx + w > innerW - ExportCardPadPx * 2) {
        uRows += 1;
        rx = w + ExportChipGapPx;
      } else {
        rx += w + ExportChipGapPx;
      }
    });
    const summaryH =
      ExportCardPadPx * 2 + ExportHeadingFontPx + 12 +
      (utensilLabels.length > 0 ? uRows * (ExportChipHeightPx + ExportChipGapPx) : ExportSubLineHeightPx);
    yCalc += summaryH + ExportSectionGapPx;

    const ingredients = extractIngredientsSummary();
    const ingRowCount = Math.ceil(ingredients.length / 2);
    const ingBoxH = ingredients.length > 0
      ? (ExportCardPadPx * 2 + ExportHeadingFontPx + 12 + ingRowCount * (ExportSubLineHeightPx + 6))
      : 0;
    if (ingBoxH > 0) {
      yCalc += ingBoxH + ExportSectionGapPx;
    }

    const cardLayouts = paragraphs.map(function (p) {
      const hm = getHeatMeta(p.heat);
      const lineItems = p.lines.map(function (ln) {
        const scaled = scaleLineByServings(ln, baseServings, targetServings);
        const wait = isWaitLine(scaled);
        const clean = isCleanupLine(scaled);
        const isBoxed = wait || clean;
        mCtx.font = (clean ? "600 " : "400 ") + (isBoxed ? ExportSubFontPx : ExportBodyFontPx) + "px " + fontFamily;
        const availW = isBoxed ? cardTextW - ExportCardPadPx : cardTextW;
        const prefix = clean ? "🚰 " : wait ? "💡 " : "";
        const wrapped = wrapTextLines(mCtx, prefix + scaled, availW);
        return { isWait: wait, isClean: clean, wrapped: wrapped };
      });

      const localUtensils = [];
      UtensilCatalog.forEach(function (u) {
        const rawC = p.utensils[u.id] || 0;
        const c = getScaledUtensilCount(u, rawC, baseServings, targetServings);
        if (c > 0) localUtensils.push(u.icon + utensilName(u) + (c > 1 ? "×" + c : ""));
      });

      let ch = ExportCardPadPx * 2 + ExportTagHeightPx + 10;
      if (localUtensils.length > 0) ch += ExportSubLineHeightPx + 4;
      lineItems.forEach(function (item) {
        if (item.isWait || item.isClean) {
          ch += item.wrapped.length * ExportSubLineHeightPx + 16;
        } else {
          ch += item.wrapped.length * ExportBodyLineHeightPx + 4;
        }
      });
      return { hm: hm, p: p, localUtensils: localUtensils, lineItems: lineItems, cardH: ch };
    });

    cardLayouts.forEach(function (cl) { yCalc += cl.cardH + ExportCardGapPx; });
    const totalH = yCalc + ExportOuterPadPx;

    const canvas = document.createElement("canvas");
    canvas.width = ExportCanvasWidthPx * ExportCanvasScale;
    canvas.height = totalH * ExportCanvasScale;
    const ctx = canvas.getContext("2d");
    ctx.scale(ExportCanvasScale, ExportCanvasScale);

    ctx.fillStyle = "#fcfbf9";
    ctx.fillRect(0, 0, ExportCanvasWidthPx, totalH);

    let y = ExportOuterPadPx;
    ctx.textBaseline = "top";
    ctx.fillStyle = "#22201d";
    ctx.font = "700 " + ExportTitleFontPx + "px " + fontFamily;
    titleLines.forEach(function (tl) {
      ctx.fillText(tl, ExportOuterPadPx, y);
      y += ExportTitleFontPx + ExportTitleLineGapPx;
    });

    const metaArr = [targetServings + " " + ui.servingsUnit];
    if (times.totalSec > 0) metaArr.push((currentLang === "en" ? "Total " : "合計 約") + formatDuration(times.totalSec));
    if (times.watchSec > 0) metaArr.push((currentLang === "en" ? "Active " : "張り付き 計") + formatDuration(times.watchSec));
    ctx.fillStyle = "#6e685f";
    ctx.font = "600 " + ExportMetaFontPx + "px " + fontFamily;
    ctx.fillText(metaArr.join("  |  "), ExportOuterPadPx, y);
    y += ExportMetaFontPx + ExportSectionGapPx;

    if (dishPhotoImg && photoBoxH > 0) {
      drawCoverImageRounded(ctx, dishPhotoImg, ExportOuterPadPx, y, innerW, photoBoxH, ExportCardRadiusPx);
      y += photoBoxH + ExportSectionGapPx;
    }

    drawRoundBox(ctx, ExportOuterPadPx, y, innerW, summaryH, ExportCardRadiusPx, "#e6f0ec", "#9fc2b5");
    ctx.fillStyle = "#26594a";
    ctx.font = "700 " + ExportHeadingFontPx + "px " + fontFamily;
    ctx.fillText(ui.summaryUtensils, ExportOuterPadPx + ExportCardPadPx, y + ExportCardPadPx);

    let cx = ExportOuterPadPx + ExportCardPadPx;
    let cy = y + ExportCardPadPx + ExportHeadingFontPx + 12;
    ctx.font = "700 " + ExportSubFontPx + "px " + fontFamily;
    if (utensilLabels.length === 0) {
      ctx.fillStyle = "#6e685f";
      ctx.fillText("—", cx, cy);
    } else {
      utensilLabels.forEach(function (lbl) {
        const w = ctx.measureText(lbl).width + ExportChipPadXPx * 2;
        if (cx > ExportOuterPadPx + ExportCardPadPx && cx + w > ExportOuterPadPx + innerW - ExportCardPadPx) {
          cx = ExportOuterPadPx + ExportCardPadPx;
          cy += ExportChipHeightPx + ExportChipGapPx;
        }
        drawRoundBox(ctx, cx, cy, w, ExportChipHeightPx, 8, "#ffffff", "#9fc2b5");
        ctx.fillStyle = "#22201d";
        ctx.fillText(lbl, cx + ExportChipPadXPx, cy + 8);
        cx += w + ExportChipGapPx;
      });
    }
    y += summaryH + ExportSectionGapPx;

    // 食材・調味料一覧2列ボックス描画
    if (ingBoxH > 0) {
      drawRoundBox(ctx, ExportOuterPadPx, y, innerW, ingBoxH, ExportCardRadiusPx, "#ffffff", "#d8d3ca");
      ctx.fillStyle = "#26594a";
      ctx.font = "700 " + ExportHeadingFontPx + "px " + fontFamily;
      const ingTitle = (ui.summaryIngredients || (currentLang === "en" ? "Ingredients" : "食材・調味料")) +
        " (" + targetServings + " " + ui.servingsUnit + ")";
      ctx.fillText(ingTitle, ExportOuterPadPx + ExportCardPadPx, y + ExportCardPadPx);

      const colGap = 24;
      const colW = Math.floor((innerW - ExportCardPadPx * 2 - colGap) / 2);
      const startY = y + ExportCardPadPx + ExportHeadingFontPx + 12;

      ingredients.forEach(function (it, idx) {
        const colIdx = idx % 2;
        const rowIdx = Math.floor(idx / 2);
        const ix = ExportOuterPadPx + ExportCardPadPx + colIdx * (colW + colGap);
        const iyRow = startY + rowIdx * (ExportSubLineHeightPx + 6);

        ctx.fillStyle = "#22201d";
        ctx.font = "600 " + ExportSubFontPx + "px " + fontFamily;
        ctx.fillText(it.name, ix, iyRow);
        const nameW = ctx.measureText(it.name).width;

        if (it.qty) {
          ctx.fillStyle = "#26594a";
          ctx.font = "700 " + ExportSubFontPx + "px " + fontFamily;
          const maxQtyW = Math.max(ExportRailWidthPx, colW - nameW - ExportChipPadXPx);
          const qw = Math.min(ctx.measureText(it.qty).width, maxQtyW);
          ctx.fillText(it.qty, ix + colW - qw, iyRow, maxQtyW);
        }

        ctx.strokeStyle = "#eae5dc";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ix, iyRow + ExportSubLineHeightPx);
        ctx.lineTo(ix + colW, iyRow + ExportSubLineHeightPx);
        ctx.stroke();
      });

      y += ingBoxH + ExportSectionGapPx;
    }

    let elapsed = 0;
    cardLayouts.forEach(function (cl, idx) {
      const railX = ExportOuterPadPx + Math.floor(ExportRailWidthPx / 2) - 6;
      const cardX = ExportOuterPadPx + ExportRailWidthPx;

      const clkStr = times.totalSec > 0 ? formatClock(elapsed) : "#" + (idx + 1);
      ctx.fillStyle = "#6e685f";
      ctx.font = "700 " + ExportClockFontPx + "px " + fontFamily;
      const clkW = ctx.measureText(clkStr).width;
      ctx.fillText(clkStr, railX - clkW / 2, y + 4);

      const barTop = y + ExportClockFontPx + 10;
      const barH = Math.max(18, cl.cardH - (ExportClockFontPx + 6));
      ctx.fillStyle = cl.hm.barColor;
      ctx.fillRect(railX - cl.hm.barW / 2, barTop, cl.hm.barW, barH);

      drawRoundBox(ctx, cardX, y, cardW, cl.cardH, ExportCardRadiusPx, cl.hm.bg, cl.hm.border);

      let iy = y + ExportCardPadPx;
      const tagLabel = currentLang === "en" ? cl.hm.viewEn : cl.hm.viewJa;
      ctx.font = "700 " + ExportTagFontPx + "px " + fontFamily;
      const tagW = ctx.measureText(tagLabel).width + ExportTagPadXPx * 2;
      drawRoundBox(ctx, cardX + ExportCardPadPx, iy, tagW, ExportTagHeightPx, 6, cl.hm.tagBg, null);
      ctx.fillStyle = cl.hm.tagText;
      ctx.fillText(tagLabel, cardX + ExportCardPadPx + ExportTagPadXPx, iy + 4);

      if (cl.p.durationSec > 0) {
        const ds = formatDuration(cl.p.durationSec);
        ctx.fillStyle = "#6e685f";
        const dw = ctx.measureText(ds).width;
        ctx.fillText(ds, cardX + cardW - ExportCardPadPx - dw, iy + 4);
      }
      iy += ExportTagHeightPx + 10;

      if (cl.localUtensils.length > 0) {
        ctx.fillStyle = "#26594a";
        ctx.font = "700 " + ExportSubFontPx + "px " + fontFamily;
        const uPrefix = currentLang === "en" ? "Use: " : "出す器：";
        ctx.fillText(uPrefix + cl.localUtensils.join("  "), cardX + ExportCardPadPx, iy);
        iy += ExportSubLineHeightPx + 4;
      }

      cl.lineItems.forEach(function (item) {
        if (item.isWait || item.isClean) {
          const boxH = item.wrapped.length * ExportSubLineHeightPx + 12;
          const bx = cardX + ExportCardPadPx;
          const bg = item.isClean ? "#eaf4fa" : "#f5eedb";
          const accentBar = item.isClean ? "#4a8db0" : "#d99b26";
          drawRoundBox(ctx, bx, iy, cardTextW, boxH, 8, bg, null);
          ctx.fillStyle = accentBar;
          ctx.fillRect(bx, iy, ExportWaitBorderWidthPx, boxH);

          let wy = iy + 6;
          ctx.fillStyle = item.isClean ? "#1f536e" : "#22201d";
          ctx.font = (item.isClean ? "600 " : "400 ") + ExportSubFontPx + "px " + fontFamily;
          item.wrapped.forEach(function (wl) {
            ctx.fillText(wl, bx + 14, wy);
            wy += ExportSubLineHeightPx;
          });
          iy += boxH + 4;
        } else {
          ctx.fillStyle = "#22201d";
          ctx.font = "400 " + ExportBodyFontPx + "px " + fontFamily;
          item.wrapped.forEach(function (wl) {
            ctx.fillText(wl, cardX + ExportCardPadPx, iy);
            iy += ExportBodyLineHeightPx;
          });
          iy += 4;
        }
      });

      y += cl.cardH + ExportCardGapPx;
      elapsed += Number(cl.p.durationSec) || 0;
    });

    const safeName = (baseTitle || "recipe").replace(/[\\/:*?"<>|]/g, "_") + ".png";
    canvas.toBlob(function (blob) {
      if (!blob) return;
      const file = new File([blob], safeName, { type: "image/png" });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ title: titleStr, files: [file] }).catch(function () {});
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = safeName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, "image/png");
  }

  // ===== スマホ内 IndexedDB レシピ帳 ＆ まるごと控えファイル共有 =====
  const RecipeDbName = "wagaya_recipe_book_v1";
  const RecipeDbVersion = 1;
  const RecipeStoreName = "recipes";
  const BackupFormatVersion = 1;
  const ToastShowDurationMs = 2000;
  const AutoTitleSliceLength = 16;

  let currentEditingRecipeId = "";
  let savedRecipesCache = [];
  let toastTimerId = null;

  function showAppToast(msg) {
    const el = document.getElementById("appToast");
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.remove("hidden");
    if (toastTimerId) clearTimeout(toastTimerId);
    toastTimerId = setTimeout(function () {
      el.classList.add("hidden");
    }, ToastShowDurationMs);
  }

  function openRecipeDatabase() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = window.indexedDB.open(RecipeDbName, RecipeDbVersion);
      req.onupgradeneeded = function (ev) {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(RecipeStoreName)) {
          db.createObjectStore(RecipeStoreName, { keyPath: "id" });
        }
      };
      req.onsuccess = function (ev) { resolve(ev.target.result); };
      req.onerror = function () { reject(req.error || new Error("DB open error")); };
    });
  }

  function dbLoadAllRecipes() {
    return openRecipeDatabase().then(function (db) {
      return new Promise(function (resolve) {
        const tx = db.transaction(RecipeStoreName, "readonly");
        const store = tx.objectStore(RecipeStoreName);
        const req = store.getAll();
        req.onsuccess = function () {
          const list = Array.isArray(req.result) ? req.result : [];
          list.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
          savedRecipesCache = list;
          updateBookBadgeCount();
          resolve(list);
        };
        req.onerror = function () { resolve(savedRecipesCache); };
      });
    }).catch(function () {
      updateBookBadgeCount();
      return savedRecipesCache;
    });
  }

  function dbPutRecipe(record) {
    return openRecipeDatabase().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(RecipeStoreName, "readwrite");
        tx.objectStore(RecipeStoreName).put(record);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      const idx = savedRecipesCache.findIndex(function (r) { return r.id === record.id; });
      if (idx >= 0) savedRecipesCache[idx] = record;
      else savedRecipesCache.unshift(record);
    });
  }

  function dbDeleteRecipe(id) {
    return openRecipeDatabase().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(RecipeStoreName, "readwrite");
        tx.objectStore(RecipeStoreName).delete(id);
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      savedRecipesCache = savedRecipesCache.filter(function (r) { return r.id !== id; });
    });
  }

  function updateBookBadgeCount() {
    const badge = document.getElementById("bookCountBadge");
    if (badge) badge.textContent = String(savedRecipesCache.length);
  }

  function applyBookUiStrings() {
    const ui = dict().ui;
    const lblBook = document.getElementById("lblBookBtn");
    const btnSave = document.getElementById("btnSaveRecipe");
    const btnShare = document.getElementById("btnSharePng");
    const modalTitle = document.getElementById("lblBookModalTitle");
    const btnNewBlank = document.getElementById("btnModalNewBlank");
    const searchIn = document.getElementById("bookSearchInput");
    const backupHint = document.getElementById("lblBackupHint");
    const btnExp = document.getElementById("btnExportBackup");
    const btnImp = document.getElementById("btnImportBackup");

    if (lblBook && ui.bookBtn) lblBook.textContent = ui.bookBtn;
    if (btnSave && ui.saveShortBtn) btnSave.textContent = ui.saveShortBtn;
    if (btnShare && ui.shareShortBtn) btnShare.textContent = ui.shareShortBtn;
    if (modalTitle && ui.bookModalTitle) modalTitle.textContent = ui.bookModalTitle;
    if (btnNewBlank && ui.newBlankBtn) btnNewBlank.textContent = ui.newBlankBtn;
    if (searchIn && ui.bookSearchPlaceholder) searchIn.placeholder = ui.bookSearchPlaceholder;
    if (backupHint && ui.backupSectionTitle) backupHint.textContent = ui.backupSectionTitle;
    if (btnExp && ui.exportBackupBtn) btnExp.textContent = ui.exportBackupBtn;
    if (btnImp && ui.importBackupBtn) btnImp.textContent = ui.importBackupBtn;
    refreshModalTopActionLabels();
  }

  function refreshModalTopActionLabels() {
    const ui = dict().ui;
    const btnSaveCur = document.getElementById("btnModalSaveCurrent");
    const btnSaveCopy = document.getElementById("btnModalSaveCopy");
    if (!btnSaveCur || !btnSaveCopy) return;
    if (currentEditingRecipeId) {
      btnSaveCur.textContent = ui.saveCurrentOverwrite || "💾 上書き保存";
      btnSaveCopy.textContent = ui.saveAsCopy || "＋別名で保存";
      btnSaveCopy.classList.remove("hidden");
    } else {
      btnSaveCur.textContent = ui.saveCurrentNew || "💾 いまの内容をレシピ帳に保存";
      btnSaveCopy.classList.add("hidden");
    }
  }

  function getDisplayTitleForRecord(rec) {
    const ui = dict().ui;
    const rawTitle = (rec.title || "").trim();
    if (rawTitle) return rawTitle;
    const firstLine = ((rec.draft || "").split("\n")[0] || "").replace(/\s+/g, " ").trim();
    if (firstLine && firstLine !== "—") {
      const clipped = firstLine.length > AutoTitleSliceLength
        ? firstLine.slice(0, AutoTitleSliceLength) + "…"
        : firstLine;
      return clipped + (ui.untitledFallbackSuffix || " のレシピ");
    }
    return ui.untitledEmpty || "無題のレシピ";
  }

  function formatShortDate(ts) {
    if (!ts) return "";
    const d = new Date(ts);
    const m = d.getMonth() + 1;
    const day = d.getDate();
    return m + "/" + (day < 10 ? "0" + day : day);
  }

  function saveCurrentRecipeToBook(forceNewCopy) {
    const ui = dict().ui;
    syncTextToParagraphs(false);
    ensureEditableIngredientsSynced();
    const draftStr = document.getElementById("draftBox").value.trim();
    const cleanTitle = (recipeTitle || "").trim();

    if ((!draftStr || draftStr === "—") && !cleanTitle) {
      showAppToast(ui.toastEmptyDraft || "手順を書いてから保存してください");
      return Promise.resolve(false);
    }

    const isUpdatingExisting = Boolean(
      !forceNewCopy &&
      currentEditingRecipeId &&
      savedRecipesCache.some(function (r) { return r.id === currentEditingRecipeId; })
    );
    if (
      window.FamilyRecipeAuth &&
      typeof window.FamilyRecipeAuth.checkSaveRecipeAllowed === "function" &&
      !window.FamilyRecipeAuth.checkSaveRecipeAllowed(savedRecipesCache.length, isUpdatingExisting)
    ) {
      return Promise.resolve(false);
    }

    const id = (!forceNewCopy && currentEditingRecipeId)
      ? currentEditingRecipeId
      : ("rcp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7));

    const record = {
      id: id,
      title: cleanTitle,
      lang: currentLang,
      baseServings: baseServings,
      draft: document.getElementById("draftBox").value,
      paragraphs: JSON.parse(JSON.stringify(paragraphs)),
      ingredients: JSON.parse(JSON.stringify(editableIngredients)),
      ingSignature: lastIngSourceSignature,
      photoDataUrl: dishPhotoDataUrl || "",
      updatedAt: Date.now()
    };

    return dbPutRecipe(record).then(function () {
      currentEditingRecipeId = id;
      activePresetKey = "";
      renderPresetSelect();
      refreshModalTopActionLabels();
      return dbLoadAllRecipes();
    }).then(function () {
      renderRecipeBookList();
      showAppToast(ui.toastSaved || "✓ 保存しました");
      return true;
    });
  }

  function openSavedRecipeRecord(rec) {
    if (!rec) return;
    currentEditingRecipeId = rec.id;
    activePresetKey = "";
    if (rec.lang && (rec.lang === "ja" || rec.lang === "en") && rec.lang !== currentLang) {
      switchLanguage(rec.lang);
      applyBookUiStrings();
    }
    baseServings = Number(rec.baseServings) || DefaultServingsCount;
    targetServings = baseServings;
    recipeTitle = rec.title || "";
    document.getElementById("recipeTitleInput").value = recipeTitle;
    document.getElementById("draftBox").value = rec.draft || "";

    if (Array.isArray(rec.paragraphs) && rec.paragraphs.length > 0) {
      paragraphs = JSON.parse(JSON.stringify(rec.paragraphs));
      lastSyncedRawText = serializeParagraphsToRawText();
    } else {
      syncTextToParagraphs(true);
    }
    selectedParaIndex = 0;

    if (Array.isArray(rec.ingredients)) {
      editableIngredients = JSON.parse(JSON.stringify(rec.ingredients));
      lastIngSourceSignature = rec.ingSignature || lastSyncedRawText;
    } else {
      lastIngSourceSignature = "";
      ensureEditableIngredientsSynced();
    }

    if (rec.photoDataUrl) {
      const img = new Image();
      img.onload = function () {
        dishPhotoImg = img;
        dishPhotoDataUrl = rec.photoDataUrl;
        if (currentStage === 3) renderStage3();
      };
      img.src = rec.photoDataUrl;
    } else {
      dishPhotoImg = null;
      dishPhotoDataUrl = "";
    }

    renderPresetSelect();
    renderServingsBars();
    renderNextBar();
    renderCategoryTabsAndPad();
    closeRecipeBookModal();
    switchStage(3);
  }

  function resetToBlankRecipe() {
    const box = document.getElementById("draftBox");
    pushHistory(box.value);
    box.value = "";
    recipeTitle = "";
    currentEditingRecipeId = "";
    activePresetKey = "";
    importedHeaderIngredients = [];
    dishPhotoImg = null;
    dishPhotoDataUrl = "";
    document.getElementById("recipeTitleInput").value = "";
    paragraphs = [];
    editableIngredients = [];
    lastSyncedRawText = "";
    lastIngSourceSignature = "";
    middleBarMode = "start";
    activeGroupName = "";
    usedInCurrentFollow = {};
    refreshModalTopActionLabels();
    renderPresetSelect();
    renderNextBar();
    renderCategoryTabsAndPad();
  }

  function renderRecipeBookList() {
    const host = document.getElementById("bookListContainer");
    const searchIn = document.getElementById("bookSearchInput");
    if (!host) return;
    const ui = dict().ui;
    const q = (searchIn ? searchIn.value : "").trim().toLowerCase();
    host.innerHTML = "";

    const filtered = savedRecipesCache.filter(function (rec) {
      if (!q) return true;
      const hay = ((rec.title || "") + "\n" + (rec.draft || "")).toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    if (filtered.length === 0) {
      const empty = document.createElement("div");
      empty.className = "book-empty-msg";
      empty.textContent = ui.emptyBookMsg || "まだ保存されたレシピはありません。";
      host.appendChild(empty);
      return;
    }

    filtered.forEach(function (rec) {
      const card = document.createElement("div");
      card.className = "book-item-card" + (rec.id === currentEditingRecipeId ? " current-open" : "");
      card.addEventListener("click", function () {
        openSavedRecipeRecord(rec);
      });

      if (rec.photoDataUrl) {
        const thumb = document.createElement("img");
        thumb.className = "book-item-thumb";
        thumb.src = rec.photoDataUrl;
        thumb.alt = "";
        card.appendChild(thumb);
      } else {
        const ph = document.createElement("div");
        ph.className = "book-item-thumb-placeholder";
        ph.textContent = "🍽";
        card.appendChild(ph);
      }

      const body = document.createElement("div");
      body.className = "book-item-body";
      const tDiv = document.createElement("div");
      tDiv.className = "book-item-title";
      tDiv.textContent = getDisplayTitleForRecord(rec);
      body.appendChild(tDiv);

      let totalSec = 0;
      if (Array.isArray(rec.paragraphs)) {
        rec.paragraphs.forEach(function (p) { totalSec += Number(p.durationSec) || 0; });
      }
      const metaParts = [(rec.baseServings || DefaultServingsCount) + ui.servingsUnit];
      if (totalSec > 0) metaParts.push(formatDuration(totalSec));
      if (rec.updatedAt) metaParts.push(formatShortDate(rec.updatedAt));

      const mDiv = document.createElement("div");
      mDiv.className = "book-item-meta";
      mDiv.textContent = metaParts.join(" ・ ");
      body.appendChild(mDiv);
      card.appendChild(body);

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "book-item-del";
      delBtn.textContent = "－";
      delBtn.addEventListener("click", function (ev) {
        ev.stopPropagation();
        if (!window.confirm(ui.confirmDelete || "削除しますか？")) return;
        dbDeleteRecipe(rec.id).then(function () {
          if (currentEditingRecipeId === rec.id) {
            currentEditingRecipeId = "";
            refreshModalTopActionLabels();
          }
          return dbLoadAllRecipes();
        }).then(function () {
          renderRecipeBookList();
          showAppToast(ui.toastDeleted || "削除しました");
        });
      });
      card.appendChild(delBtn);

      host.appendChild(card);
    });
  }

  function openRecipeBookModal() {
    refreshModalTopActionLabels();
    dbLoadAllRecipes().then(function () {
      renderRecipeBookList();
      document.getElementById("recipeBookModal").classList.remove("hidden");
    });
  }

  function closeRecipeBookModal() {
    document.getElementById("recipeBookModal").classList.add("hidden");
  }

  function exportFullBackupJson() {
    if (
      window.FamilyRecipeAuth &&
      typeof window.FamilyRecipeAuth.checkBackupAllowed === "function" &&
      !window.FamilyRecipeAuth.checkBackupAllowed()
    ) {
      return;
    }
    dbLoadAllRecipes().then(function (list) {
      const payload = {
        app: "wagaya_recipe_book",
        formatVersion: BackupFormatVersion,
        exportedAt: new Date().toISOString(),
        learnedChoices: learnedChoices,
        recipes: list
      };
      const jsonText = JSON.stringify(payload, null, 2);
      const d = new Date();
      const ymd = d.getFullYear() +
        String(d.getMonth() + 1).padStart(2, "0") +
        String(d.getDate()).padStart(2, "0");
      const fileName = "wagaya-recipes-" + ymd + ".json";
      const blob = new Blob([jsonText], { type: "application/json" });
      const file = new File([blob], fileName, { type: "application/json" });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        navigator.share({ title: fileName, files: [file] }).catch(function () {});
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    });
  }

  function importFullBackupFile(file) {
    if (!file) return;
    const ui = dict().ui;
    const reader = new FileReader();
    reader.onload = function () {
      try {
        const parsed = JSON.parse(String(reader.result));
        const incoming = Array.isArray(parsed) ? parsed : (parsed && Array.isArray(parsed.recipes) ? parsed.recipes : null);
        if (!incoming) {
          showAppToast(ui.importErrorMsg || "形式エラー");
          return;
        }
        if (parsed && parsed.learnedChoices && typeof parsed.learnedChoices === "object") {
          Object.keys(parsed.learnedChoices).forEach(function (k) {
            if (!learnedChoices[k] && Array.isArray(parsed.learnedChoices[k])) {
              learnedChoices[k] = parsed.learnedChoices[k];
            }
          });
          try {
            localStorage.setItem(LearnedChoiceStorageKey, JSON.stringify(learnedChoices));
          } catch (_e) {}
        }

        let chain = Promise.resolve();
        let validCount = 0;
        incoming.forEach(function (rec) {
          if (!rec || typeof rec !== "object") return;
          const ensuredId = rec.id || ("rcp_" + Date.now() + "_" + validCount);
          validCount += 1;
          chain = chain.then(function () {
            return dbPutRecipe(Object.assign({}, rec, { id: ensuredId }));
          });
        });

        chain.then(function () {
          return dbLoadAllRecipes();
        }).then(function () {
          renderRecipeBookList();
          showAppToast((ui.importedMsgPrefix || "✓ ") + validCount + (ui.importedMsgSuffix || " 件復元"));
        });
      } catch (_err) {
        showAppToast(ui.importErrorMsg || "形式エラー");
      }
    };
    reader.readAsText(file);
  }

  document.addEventListener("DOMContentLoaded", function () {
    loadLearnedChoices();

    document.getElementById("nav1").addEventListener("click", function () { switchStage(1); });
    document.getElementById("nav2").addEventListener("click", function () { switchStage(2); });
    document.getElementById("nav3").addEventListener("click", function () { switchStage(3); });

    document.getElementById("langJa").addEventListener("click", function () {
      switchLanguage("ja");
      applyBookUiStrings();
    });
    document.getElementById("langEn").addEventListener("click", function () {
      switchLanguage("en");
      applyBookUiStrings();
    });

    document.getElementById("btnDrumInsert").addEventListener("click", function () {
      insertTextToken(getCurrentQuantityPhrase());
    });
    document.getElementById("btnQuickShoushou").addEventListener("click", function () {
      insertTextToken(currentLang === "en" ? "a pinch" : "少々");
    });

    document.getElementById("btnUndo").addEventListener("click", function () {
      if (historyStack.length === 0) return;
      document.getElementById("draftBox").value = historyStack.pop();
    });
    document.getElementById("btnNewLine").addEventListener("click", function () { appendBreak(false); });
    document.getElementById("btnParaBreak").addEventListener("click", function () { appendBreak(true); });

    const presetSelectEl = document.getElementById("presetSelect");
    presetSelectEl.addEventListener("change", function () {
      const val = presetSelectEl.value;
      if (val === "__new__") {
        resetToBlankRecipe();
        switchStage(1);
      } else if (val && val !== "__editing__") {
        currentEditingRecipeId = "";
        refreshModalTopActionLabels();
        loadSamplePreset(val);
      }
    });

    document.getElementById("btnClear").addEventListener("click", resetToBlankRecipe);

    // レシピ文を貼り付けた瞬間にタイトル・人数・材料リスト・手順段落を自動分解する
    const draftBoxEl = document.getElementById("draftBox");
    draftBoxEl.addEventListener("paste", function () {
      pushHistory(draftBoxEl.value);
      setTimeout(function () {
        const pastedVal = draftBoxEl.value || "";
        if (!pastedVal.trim() || isPadTokenizedText(pastedVal)) return;
        activePresetKey = "";
        renderPresetSelect();
        syncTextToParagraphs(true);
        rebuildEditableIngredientsFromText();
        showAppToast(
          currentLang === "en"
            ? "✓ Auto-parsed ingredients, dishes & steps"
            : "✓ レシピ文から材料・器・手順を自動分解しました"
        );
      }, 30);
    });

    const photoInput = document.getElementById("dishPhotoInput");
    document.getElementById("btnPickPhoto").addEventListener("click", function () {
      photoInput.click();
    });
    photoInput.addEventListener("change", function () {
      if (photoInput.files && photoInput.files[0]) {
        handleDishPhotoFile(photoInput.files[0]);
        photoInput.value = "";
      }
    });
    document.getElementById("btnRemovePhoto").addEventListener("click", function () {
      dishPhotoImg = null;
      dishPhotoDataUrl = "";
      renderStage3();
    });

    document.getElementById("recipeTitleInput").addEventListener("input", function (e) {
      recipeTitle = e.target.value;
      if (currentEditingRecipeId) renderPresetSelect();
    });
    document.getElementById("btnSaveRecipe").addEventListener("click", function () {
      saveCurrentRecipeToBook(false);
    });
    document.getElementById("btnSharePng").addEventListener("click", exportPngCard);

    // レシピ帳シート・バックアップのイベント（一覧シート内に編集保存・新規作成ボタンは混ぜない）
    document.getElementById("btnOpenBook").addEventListener("click", openRecipeBookModal);
    document.getElementById("btnCloseBook").addEventListener("click", closeRecipeBookModal);
    document.getElementById("recipeBookModal").addEventListener("click", function (ev) {
      if (ev.target.id === "recipeBookModal") closeRecipeBookModal();
    });
    document.getElementById("bookSearchInput").addEventListener("input", renderRecipeBookList);
    document.getElementById("btnExportBackup").addEventListener("click", exportFullBackupJson);

    const backupInput = document.getElementById("backupFileInput");
    document.getElementById("btnImportBackup").addEventListener("click", function () {
      if (
        window.FamilyRecipeAuth &&
        typeof window.FamilyRecipeAuth.checkBackupAllowed === "function" &&
        !window.FamilyRecipeAuth.checkBackupAllowed()
      ) {
        return;
      }
      backupInput.click();
    });
    backupInput.addEventListener("change", function () {
      if (backupInput.files && backupInput.files[0]) {
        importFullBackupFile(backupInput.files[0]);
        backupInput.value = "";
      }
    });

    const qLang = (new URLSearchParams(window.location.search).get("lang") || "").toLowerCase();
    if (qLang === "en") {
      currentLang = "en";
      currentCategoryId = dict().categories[0].id;
    }

    applyUiLanguageStrings();
    applyBookUiStrings();
    buildUnitDrum();
    bindDrumScrollEventsOnce();
    selectDrumUnitByIndex(0, false);
    bindHorizontalSlideArrows();
    renderServingsBars();
    renderNextBar();
    renderCategoryTabsAndPad();
    dbLoadAllRecipes();
  });
})();
