/* Family Recipe Note — 食材・ひらがな調味料辞書・分量抽出・合算モデル */
"use strict";

const CustomLearnedIngredientsStorageKey = "wagaya_learned_ingredients_v1";
const MaxCustomLearnedWordChars = 24;
const MinFreeScanJaWordChars = 2;
const MinFreeScanEnWordChars = 3;
const MaxBareHeaderJaChars = 22;

const CanonicalIngGroups = [
  ["醤油", "しょうゆ", "濃口醤油", "濃口しょうゆ", "こいくちしょうゆ"],
  ["薄口醤油", "薄口しょうゆ", "うすくちしょうゆ"],
  ["味噌", "みそ", "合わせ味噌", "合わせみそ", "あわせみそ"],
  ["砂糖", "さとう", "上白糖", "三温糖", "きび砂糖"],
  ["料理酒", "酒", "さけ", "お酒", "清酒"],
  ["塩", "しお", "食塩", "粗塩", "自然塩"],
  ["酢", "お酢", "穀物酢", "米酢"],
  ["片栗粉", "かたくり粉"],
  ["小麦粉", "こむぎ粉", "薄力粉", "はくりき粉"],
  ["こしょう", "コショウ", "胡椒", "黒こしょう", "ブラックペッパー"],
  ["塩こしょう", "塩・こしょう", "塩コショウ"],
  ["ポン酢", "ぽん酢", "味ぽん", "ポン酢しょうゆ"],
  ["めんつゆ", "麺つゆ", "ストレートめんつゆ", "めんつゆ2倍濃縮", "めんつゆ3倍濃縮"],
  ["鶏がらスープの素", "鶏ガラスープの素", "鶏ガラ", "鶏がら", "鶏ガラスープ", "鶏がらスープ"],
  ["顆粒コンソメ", "コンソメ顆粒", "固形コンソメ", "コンソメ", "コンソメキューブ"],
  ["だし汁", "だし", "出汁", "和風だし"],
  ["無塩バター", "有塩バター", "食塩不使用バター", "溶かしバター", "バター"],
  ["かつお節", "かつおぶし", "鰹節"],
  ["玉ねぎ", "たまねぎ", "玉葱", "タマネギ", "玉ネギ"],
  ["長ねぎ", "長ネギ", "白ねぎ", "白ネギ"],
  ["小ねぎ", "細ねぎ", "万能ねぎ", "青ねぎ", "刻みねぎ", "小ネギ", "細ネギ", "万能ネギ", "青ネギ", "ねぎ", "ネギ"],
  ["にんじん", "ニンジン", "人参"],
  ["大根", "だいこん", "ダイコン"],
  ["きゅうり", "キュウリ", "胡瓜"],
  ["なす", "ナス", "茄子"],
  ["かぼちゃ", "カボチャ", "南瓜"],
  ["ごぼう", "ゴボウ", "牛蒡"],
  ["れんこん", "レンコン", "蓮根"],
  ["たけのこ", "タケノコ", "筍"],
  ["白菜", "はくさい"],
  ["白菜キムチ", "キムチ"],
  ["ほうれん草", "ほうれんそう", "法蓮草"],
  ["小松菜", "こまつな"],
  ["もやし", "モヤシ"],
  ["じゃがいも", "ジャガイモ", "馬鈴薯"],
  ["さつまいも", "サツマイモ", "さつま芋"],
  ["里芋", "さといも", "里いも"],
  ["長芋", "ながいも", "長いも"],
  ["完熟バナナ", "バナナ"],
  ["豆腐", "とうふ", "絹ごし豆腐", "木綿豆腐"],
  ["油揚げ", "あぶらあげ"],
  ["厚揚げ", "あつあげ", "生揚げ"],
  ["納豆", "なっとう"],
  ["春雨", "はるさめ", "緑豆春雨"],
  ["ライスペーパー", "生春巻きの皮", "なまはるまきの皮"],
  ["生春巻き", "なまはるまき"],
  ["春巻きの皮", "はるまきの皮"],
  ["餃子の皮", "ぎょうざの皮"],
  ["えび", "エビ", "海老"],
  ["むきえび", "むき海老", "冷凍むきえび"],
  ["いか", "イカ", "烏賊"],
  ["たこ", "タコ", "蛸"],
  ["ほたて", "ホタテ", "帆立"],
  ["あさり", "アサリ", "浅利"],
  ["しいたけ", "シイタケ", "椎茸"],
  ["まいたけ", "マイタケ", "舞茸"],
  ["えのき", "エノキ", "えのきだけ"],
  ["わかめ", "ワカメ", "若布"],
  ["昆布", "こんぶ"],
  ["のり", "海苔", "焼きのり", "焼き海苔", "刻みのり", "刻み海苔", "きざみのり"],
  ["パクチー", "香菜", "シャンツァイ"],
  ["大葉", "青じそ", "青しそ"],
  ["ごま", "ゴマ", "胡麻", "いりごま", "すりごま", "白ごま", "黒ごま"],
  ["卵", "たまご", "玉子", "鶏卵", "溶き卵"],
  ["温かいご飯", "ご飯", "ごはん", "白ご飯", "白米"],
  ["しょうが", "ショウガ", "生姜", "おろししょうが", "おろし生姜", "しょうがチューブ", "生姜チューブ", "生おろししょうがチューブ"],
  ["にんにく", "ニンニク", "大蒜", "おろしにんにく", "おろし大蒜", "にんにくチューブ", "生おろしにんにくチューブ"],
  ["鶏肉", "とり肉"],
  ["鶏むね肉", "鶏胸肉", "むね肉", "胸肉", "鶏むね"],
  ["鶏もも肉", "もも肉", "鶏もも"],
  ["ささみ", "鶏ささみ", "ササミ"],
  ["豚肉", "ぶた肉"],
  ["豚こま切れ肉", "豚こま切れ", "豚こま肉", "豚こま"],
  ["豚バラ薄切り", "豚バラ薄切り肉", "豚バラ肉", "豚バラ"],
  ["豚ロース薄切り肉", "豚ロース薄切り", "豚ロースしょうが焼き用"],
  ["牛肉", "ぎゅう肉"],
  ["garlic", "minced garlic", "sliced garlic", "garlic cloves"],
  ["yellow onion", "white onion", "red onion", "onion", "onions"],
  ["baby potatoes", "russet potatoes", "potatoes", "potato"],
  ["old-fashioned rolled oats", "rolled oats", "quick oats", "oats"],
  ["unsalted butter", "salted butter", "butter"],
  ["extra-virgin olive oil", "olive oil"],
  ["fresh basil leaves", "fresh basil", "basil"],
  ["crushed red pepper flakes", "red pepper flakes", "crushed red pepper"],
  ["ground cumin", "cumin"],
  ["ground cinnamon", "cinnamon"],
  ["dried thyme", "thyme"],
  ["dried rosemary", "rosemary"],
  ["fine sea salt", "kosher salt", "sea salt", "table salt", "salt"],
  ["freshly ground black pepper", "black pepper"]
];
let canonicalGroupByWord = null;

function ensureCanonicalMap() {
  if (canonicalGroupByWord) return;
  canonicalGroupByWord = {};
  CanonicalIngGroups.forEach(function (grp, idx) {
    grp.forEach(function (w) {
      canonicalGroupByWord[w] = idx;
      canonicalGroupByWord[w.toLowerCase()] = idx;
    });
  });
}

function getCanonicalKey(word) {
  ensureCanonicalMap();
  const trimmed = String(word || "").trim();
  const low = trimmed.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(canonicalGroupByWord, trimmed)) {
    return "cg_" + canonicalGroupByWord[trimmed];
  }
  if (Object.prototype.hasOwnProperty.call(canonicalGroupByWord, low)) {
    return "cg_" + canonicalGroupByWord[low];
  }
  return "raw_" + low;
}

function loadCustomLearnedIngredients() {
  try {
    const raw = localStorage.getItem(CustomLearnedIngredientsStorageKey);
    const parsed = raw ? JSON.parse(raw) : null;
    return Array.isArray(parsed) ? parsed : [];
  } catch (_e) {
    return [];
  }
}

function rememberUserIngredientWord(rawWord) {
  const w = String(rawWord || "").trim();
  if (!w || w.length > MaxCustomLearnedWordChars) return;
  try {
    const list = loadCustomLearnedIngredients();
    if (list.indexOf(w) === -1) {
      list.push(w);
      localStorage.setItem(CustomLearnedIngredientsStorageKey, JSON.stringify(list));
    }
    cachedIngredientLookup = null;
    ensureIngredientLookups();
  } catch (_e) {
    // ストレージ制限時はメモリ辞書のみ更新
    if (cachedIngredientLookup) {
      cachedIngredientLookup[w] = true;
      if (/^[a-zA-Z]/.test(w)) {
        cachedSortedEnIngredients.push(w);
        cachedSortedEnIngredients.sort(function (a, b) { return b.length - a.length; });
      } else {
        cachedSortedJaIngredients.push(w);
        cachedSortedJaIngredients.sort(function (a, b) { return b.length - a.length; });
      }
    }
  }
}

// 手順文の「分量なしスキャン」で助動詞・副詞・器具名と衝突しやすい短語ガード集合（材料行や数量付き手順ではそのまま認識可）
const AmbiguousShortJaScanSet = new Set([
  "たら", "タラ", "パン", "くり", "なし", "ふき", "フキ", "かぶ", "カブ",
  "かに", "カニ", "うど", "ウド", "いか", "イカ", "かき", "カキ", "たい", "タイ",
  "もち", "もも", "ぶり", "ブリ", "せり", "セリ", "あじ", "アジ", "さけ", "のり",
  "たこ", "タコ", "はも", "ふぐ", "うめ", "まめ", "お湯", "熱湯", "氷水", "お水", "水", "湯"
]);
const AmbiguousShortEnScanSet = new Set(["water", "ice", "oil", "fat", "pan", "pot"]);

// --- 本文から二度打ち不要で「食材・調味料＋換算済み分量」を自動抽出する（温度・時間・寸法は除外） ---
const QuantityTokenRegex = /^(?:(?:大さじ|小さじ|大匙|小匙)\s*[0-9./]+(?:強|弱|半|杯)?|(?<![一-龠々ぁ-んァ-ヶA-Za-z0-9])(?:大|小)\s*[0-9./]+(?:強|弱|半)?|[0-9./]+\s*(?:g|kg|ml|L|cc|カップ|C|個分|本分|枚分|杯分|個|コ|こ|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|膳|振り|ふり|つまみ|回し|合|尾|玉|株|節|房|粒|柵|heaped tbsp|tbsp|tsp|cup|oz|lb|clove|stalk|knob|splash|pcs|slice|can|pack)|少々|適量|適宜|お好みで|ひとつまみ|ふたつまみ|ふたつかみ|ひと回し|ふた回し|ひとふり|a pinch|to taste)$/i;
const PartModifiers = { "青い部分": true, "白い部分": true };
const PadCompoundIngredientMap = {
  "薄力粉をまぶす": "薄力粉",
  "片栗粉をまぶす": "片栗粉",
  "パン粉をつける": "パン粉",
  "溶き卵にくぐらせる": "溶き卵",
  "塩を振る": "塩",
  "酒を振る": "料理酒"
};
let cachedIngredientLookup = null;
let cachedExcludeLookup = null;
let cachedSortedJaIngredients = [];
let cachedSortedEnIngredients = [];

function ensureIngredientLookups() {
  if (cachedIngredientLookup) return;
  cachedIngredientLookup = {};
  cachedExcludeLookup = {
    "待ち時間": true, "Meanwhile": true, "片付ける": true, "Clean up": true,
    "お玉": true, "おたま": true, "茹で汁": true, "ゆで汁": true, "煮汁": true, "水気": true, "水分": true,
    "厚さ": true, "幅": true, "長さ": true, "大きさ": true, "全体": true, "表面": true, "片面": true, "両面": true,
    "まな板": true, "包丁": true, "鍋": true, "小鍋": true, "大鍋": true, "深鍋": true, "土鍋": true, "圧力鍋": true, "別鍋": true,
    "フライパン": true, "深型フライパン": true, "小さいフライパン": true, "卵焼き器": true, "玉子焼き器": true, "中華鍋": true,
    "ボウル": true, "大きめのボウル": true, "耐熱容器": true, "耐熱皿": true, "耐熱ボウル": true, "グラタン皿": true,
    "皿": true, "お皿": true, "小皿": true, "中皿": true, "大皿": true, "盛皿": true, "小鉢": true, "中鉢": true, "ココット": true, "丼": true, "器": true,
    "バット": true, "ポリ袋": true, "アイラップ": true, "ジッパー付き保存袋": true, "ジッパー袋": true, "フリーザーバッグ": true, "保存袋": true,
    "キッチンペーパー": true, "ペーパー": true, "ラップ": true, "アルミホイル": true, "ホイル": true, "クッキングシート": true, "オーブンシート": true, "だしパック": true,
    "蓋": true, "ふた": true, "フタ": true, "落とし蓋": true, "落し蓋": true, "ザル": true, "ざる": true,
    "菜箸": true, "生肉箸": true, "箸": true, "トング": true, "木べら": true, "木ベラ": true, "ゴムべら": true, "ゴムベラ": true, "ヘラ": true, "スパチュラ": true,
    "キッチンバサミ": true, "キッチンばさみ": true, "ハサミ": true, "ピーラー": true, "おろし器": true, "おろし金": true, "すり鉢": true,
    "計量カップ": true, "計量スプーン": true, "肉叩き": true, "竹串": true, "フォーク": true, "キッチンタイマー": true, "ガスバーナー": true, "バーナー": true,
    "電子レンジ": true, "レンジ": true, "トースター": true, "オーブン": true, "グリル": true, "炊飯器": true, "電気圧力鍋": true, "冷蔵庫": true,
    "鍋肌": true, "鍋底": true, "火加減": true, "弱火": true, "中火": true, "強火": true, "弱めの中火": true, "強めの中火": true, "とろ火": true, "余熱": true,
    "一口大": true, "千切り": true, "薄切り": true, "みじん切り": true, "粗みじん切り": true, "細みじん切り": true,
    "輪切り": true, "乱切り": true, "斜め乱切り": true, "くし切り": true, "いちょう切り": true, "半月切り": true, "小口切り": true, "細切り": true, "ざく切り": true, "削ぎ切り": true, "そぎ切り": true, "角切り": true, "短冊切り": true, "ささがき": true, "さいの目切り": true,
    "ヘタを取る": true, "ヘタをとる": true, "種を取る": true, "種をとる": true, "芯を取る": true, "芯をとる": true, "筋を取る": true, "筋をとる": true, "石づきを取る": true, "石づきをとる": true, "背ワタを取る": true, "背ワタをとる": true, "アクを取る": true, "アクをとる": true,
    "切れ目を入れる": true, "切れ目をいれる": true, "穴を開ける": true, "拭く": true, "拭き取る": true, "水切り": true, "まぶす": true, "はたく": true, "つける": true, "くぐらせる": true, "振る": true,
    "tablespoon": true, "tablespoons": true, "tbsp": true, "teaspoon": true, "teaspoons": true, "tsp": true,
    "cup": true, "cups": true, "ounce": true, "ounces": true, "oz": true, "pound": true, "pounds": true, "lb": true, "lbs": true,
    "package": true, "packages": true, "pkg": true, "splash": true, "pinch": true, "dash": true, "handful": true, "drizzle": true,
    "can": true, "cans": true, "jar": true, "jars": true, "bag": true, "box": true, "slice": true, "slices": true, "piece": true, "pieces": true,
    "paper towels": true, "paper towel": true, "foil": true, "plastic wrap": true, "parchment paper": true, "carving knife": true, "knife": true
  };
  UtensilCatalog.forEach(function (u) {
    cachedExcludeLookup[u.ja] = true;
    cachedExcludeLookup[u.en] = true;
    cachedExcludeLookup[u.en.toLowerCase()] = true;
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
            cachedExcludeLookup[it.word.toLowerCase()] = true;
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
              cachedExcludeLookup[ch.toLowerCase()] = true;
            }
          });
        }
      });
    });
    if (vd.followUps) {
      Object.keys(vd.followUps).forEach(function (fk) {
        (vd.followUps[fk] || []).forEach(function (fw) {
          if (!cachedIngredientLookup[fw]) {
            cachedExcludeLookup[fw] = true;
            cachedExcludeLookup[fw.toLowerCase()] = true;
          }
        });
      });
    }
  });

  // 文部科学省「日本食品標準成分表」18群＋USDA準拠の認識専用大辞書を統合
  if (window.WagayaIngredientDict) {
    (window.WagayaIngredientDict.ja || []).forEach(function (w) {
      if (!cachedExcludeLookup[w]) {
        cachedIngredientLookup[w] = true;
        jaList.push(w);
      }
    });
    (window.WagayaIngredientDict.en || []).forEach(function (w) {
      if (!cachedExcludeLookup[w] && !cachedExcludeLookup[w.toLowerCase()]) {
        cachedIngredientLookup[w] = true;
        cachedIngredientLookup[w.toLowerCase()] = true;
        enList.push(w);
      }
    });
  }

  // ユーザーが「足す」「広げる」で登録した家庭固有の食材語彙も合流
  loadCustomLearnedIngredients().forEach(function (cw) {
    if (!cw || cachedExcludeLookup[cw]) return;
    cachedIngredientLookup[cw] = true;
    if (/^[a-zA-Z]/.test(cw)) {
      cachedIngredientLookup[cw.toLowerCase()] = true;
      enList.push(cw);
    } else {
      jaList.push(cw);
    }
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
  "そぎ切り": { text: "削ぎ切り", keepWithQty: false },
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
  return currentLang === "en" ? "Step #" + stepNum : "作り方#" + stepNum;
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
const SpoonFullPatternSrc = "(?:大さじ|小さじ|大匙|小匙)\\s*[0-9]+(?:\\s*(?:[・と]|\\s)\\s*[0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+|半)?(?:\\s*[〜~\\-]\\s*(?:[0-9./]+|お好みで))?(?:強|弱|杯)?";
const SpoonAbbrevPatternSrc = "(?<![最拡縮極A-Za-z0-9])(?:大|小)\\s*[0-9]+(?:\\s*(?:[・と]|\\s)\\s*[0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+|半)?(?:強|弱)?(?![0-9A-Za-z個コこ本枚玉株袋缶パック切れ尾節房粒丁束杯膳合センチcm㎝mm㎜分秒度℃倍])";
const MetricCountPatternSrc = "(?:(?:お玉|茶碗)\\s*)?[0-9]+(?:\\s+[0-9]+\\/[0-9]+|[・と][0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+)?(?:\\s*[〜~\\-]\\s*(?:[0-9./]+|お好みで))?\\s*(?:g|kg|ml|L|cc|カップ|C|個分|本分|枚分|杯分|個|コ|こ|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|膳|合|尾|玉|株|節|房|粒|柵|滴|振り|ふり|つまみ|回し)(?![a-zA-Z])";
const CookerMarkQtyPatternSrc = "[0-9]+(?:\\.[0-9]+)?\\s*合の目盛り(?:まで|より少し上|より少なめ)?";
const VagueQtyPatternSrc = "分量外[・\\s]*(?:適量|少々)|分量外|ごく少量|少量|数滴|少々|適量|適宜|お好みで|ひとつまみ|ふたつまみ|ふたつかみ|ひと回し|ふた回し|ひとふり|たっぷり|ちょい";

const CmQtySafePatternSrc = "[0-9]+(?:\\.[0-9]+)?(?:\\s*[〜~\\-]\\s*[0-9.]+)?\\s*(?:cm|㎝|センチ)(?![a-zA-Z]|\\s*(?:角|幅|大|厚|長|四方|間隔|ほどに切|くらいに切|位に切|に切))";
const FreeQtyPatternSrc = "(?:" + SpoonFullPatternSrc + "|" + SpoonAbbrevPatternSrc + "|" + CookerMarkQtyPatternSrc + "|" + MetricCountPatternSrc + "|" + CmQtySafePatternSrc + "|" + VagueQtyPatternSrc + ")";
const HeaderCmQtyPatternSrc = "[0-9]+(?:\\.[0-9]+)?(?:\\s*[〜~\\-]\\s*[0-9.]+)?\\s*(?:cm|㎝|センチ)(?![a-zA-Z])";
const HeaderFullQtyPatternSrc = "(?:" + FreeQtyPatternSrc + "|" + HeaderCmQtyPatternSrc + ")";

const EnPackagedCanRegex = /^([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*\([^)]+\)\s*(?:cans?|pkgs?|packages?|jars?|boxes?|bags?))\s+(?:of\s+)?(.+)$/i;
const EnLeadingQtyRegex = /^([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|heaping\s+tbsp|scant\s+cup|tablespoons?|tbsp\.?|teaspoons?|tsp\.?|cups?|fl\s+oz|ounces?|oz|pounds?|lbs?\.?|pints?|pt|quarts?|qt|g|kg|ml|L|cm|inch(?:es)?|cloves?|stalks?|ribs?|bunches?|bunch|sprigs?|heads?|ears?|sticks?|fillets?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?|packages?|pkgs?|jars?)|(?:a\s+)?(?:generous\s+)?pinch|a\s+dash|a\s+handful)\s+(?:of\s+)?(.+)$/i;
const EnBareCountItemRegex = /^([0-9]+(?:\s+[0-9]+\/[0-9]+|\/[0-9]+)?(?:\s+(?:small|medium|large|extra-large))?)\s+([a-zA-Z\u00C0-\u024F][a-zA-Z\u00C0-\u024F\s,'-]{1,48})$/i;
const GroupHeaderOnlyLineRegex = /^(?:[【［\[<＜〈《(（]\s*(?:[A-DＡ-Ｄ]|たれ|タレ|合わせ調味料|合わせだれ|下味|衣|ソース|仕上げ|仕上げ用|トッピング|ボトム生地|ボトム|生地|フィリング|シロップ|下準備|準備)[^0-9\n]{0,8}[】］\]>＞〉》)）:：]*|[●○◎☆★◆◇■]\s*(?:たれ|タレ|合わせ調味料|合わせだれ|下味|鶏肉と下味|つくねのタネ|タネ|たね|ソース|ヤンニョムだれ|仕上げ|仕上げ用|トッピング)\s*[:：]?|(?:For\s+[a-z\s&]+|Dry\s+ingredients|Wet\s+ingredients|Sauce|Marinade|Dressing|Topping)\s*:)$/i;

// カッコ内が純粋な分量のとき（例：「しょうゆ（大さじ2）」）のみ展開するヘルパー
function unwrapQuantityParens(text) {
  const qtyTestRe = new RegExp("^(?:約\\s*)?(?:各\\s*)?(?:" + HeaderFullQtyPatternSrc + ")$", "i");
  return String(text || "").replace(/[（(]([^）)]+)[）)]/g, function (full, inner) {
    const trimmed = inner.trim();
    if (qtyTestRe.test(trimmed)) {
      return " " + trimmed + " ";
    }
    return full;
  });
}

function stripLeadingItemMarkers(line) {
  return String(line || "")
    .replace(/^[・●○◎▪▫\-*☆★◆◇▲△]+\s*/, "")
    .replace(/^(?:[【［\[<＜〈《（(](?:[A-DＡ-Ｄ]|下味|合わせ調味料|たれ|タレ|ソース|仕上げ|仕上げ用|トッピング)[】］\]>＞〉》）)]|[A-DＡ-Ｄ](?=[)）:：\s　]))[)）:：\s　]*/, "")
    .trim();
}

function cleanExtractedJaName(rawPrefix, isFromMaterialList) {
  ensureIngredientLookups();
  let s = String(rawPrefix || "")
    .replace(/[（(][^）)]*[）)]/g, " ")
    .replace(/^[\s　・●○◎▪▫\-*☆★◆◇A-DＡ-Ｄ)）:：、。…/／]+/, "")
    .replace(/[:：…・\s　約〜~（(]+$/, "")
    .trim();
  if (!s) return "";

  // 材料リスト行の左辺はすでに食材名単体のため、複合語（「牛切り落とし肉」等）を壊さずそのまま返す
  if (isFromMaterialList) {
    if (GroupHeaderOnlyLineRegex.test(s)) return "";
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
  const parts = s.split(/(?:[、。（）「」『』【】・\s　/／]|フライパンに|小鍋に|大鍋に|鍋肌から|鍋に|ボウルに|耐熱ボウルに|耐熱容器に|耐熱皿に|ポリ袋に|小鉢に|小鉢で|器に|皿に|中に|上に|後に|(?:入れ|加え|混ぜ|切っ|炒め|焼い|煮て|茹で|ゆで|熱し|ひい|引い|敷い|溶い|溶かし|振っ|ふり|まぶし|もみ|揉み|漬け|添え|のせ|かけ|和え|回し入れ)て?|[でにをとがはへやもから])/);
  const tail = (parts[parts.length - 1] || "").replace(/^[の]+/, "").trim();
  if (!tail || tail.length > MaxExtractedJaNameChars || cachedExcludeLookup[tail]) return "";
  if (/^(?:中火|弱火|強火|火|水気|時間|半分|両面|片面|[0-9]+)$/.test(tail)) return "";
  return tail;
}

function cleanExtractedEnName(rawRest) {
  let s = String(rawRest || "")
    .replace(/\(.*?\)/g, "")
    .replace(/\bboneless,\s*skinless\b/gi, "boneless skinless")
    .split(/,|\b(?:and\s+cook|in\s+a|into|for\s+serving|for\s+garnish|for\s+the|plus\s+more|until|over|with|on\s+high|at\s+room)\b/i)[0]
    .replace(/\b(?:finely|roughly|thinly|freshly|lightly|chopped|minced|diced(?!\s+tomatoes)|sliced|grated|peeled|melted|softened|divided|undrained|drained|rinsed|mashed|halved|torn|beaten|to\s+taste|as\s+needed|optional)\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  if (!s || s.split(" ").length > MaxExtractedEnWords || cachedExcludeLookup[s] || cachedExcludeLookup[s.toLowerCase()]) return "";
  return s;
}

function extractTrailingPrepFromJaName(nameStr) {
  const keys = Object.keys(PrepNoteTokens);
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (/^[a-zA-Z]/.test(k)) continue;
    const suffixRe = new RegExp("[\\s　]+" + k + "$");
    if (suffixRe.test(nameStr)) {
      return {
        cleanName: nameStr.replace(suffixRe, "").trim(),
        prep: PrepNoteTokens[k].text
      };
    }
  }
  return { cleanName: nameStr, prep: "" };
}

function tryMatchSingleJaMaterialSegment(segText, fallbackPrepMemo) {
  let prepMemo = fallbackPrepMemo || "";
  const jaQtyRe = new RegExp("^(.*?)[:：…・\\s　]*((?:各\\s*)?(?:約\\s*)?(?:" + HeaderFullQtyPatternSrc + "))\\s*$", "i");
  const m = segText.match(jaQtyRe);
  if (m) {
    const splitPrep = extractTrailingPrepFromJaName(cleanExtractedJaName(m[1], true));
    if (splitPrep.prep && !prepMemo) prepMemo = splitPrep.prep;
    if (splitPrep.cleanName) {
      return { baseName: splitPrep.cleanName, baseQty: m[2].replace(/^約\s*/, "").trim(), prepText: prepMemo };
    }
  }
  const spMatch = segText.match(/^(.+?)[\s　:：…]+([0-9./]+[^\s　]*|適量|適宜|少々|お好みで|ちょい|たっぷり|分量外[・\s]*適量|to taste)$/i);
  if (spMatch) {
    const splitPrep2 = extractTrailingPrepFromJaName(cleanExtractedJaName(spMatch[1], true));
    if (splitPrep2.prep && !prepMemo) prepMemo = splitPrep2.prep;
    if (splitPrep2.cleanName) {
      return { baseName: splitPrep2.cleanName, baseQty: spMatch[2].trim(), prepText: prepMemo };
    }
  }
  return null;
}

function parseHeaderIngredientLines(lines) {
  ensureIngredientLookups();
  const out = [];

  lines.forEach(function (rawLine) {
    const normRaw = normalizeHalfWidthNumbers(rawLine).trim();
    if (!normRaw || GroupHeaderOnlyLineRegex.test(normRaw)) return;

    const markerStripped = stripLeadingItemMarkers(normRaw);
    if (!markerStripped || GroupHeaderOnlyLineRegex.test(markerStripped)) return;

    // 括弧外に主分量がある行（「鶏もも肉：1枚（約250g）」「麺つゆ（3倍）大2」等）を壊さないよう、まず括弧除去文字列を作る
    const outsideParensLine = stripLeadingItemMarkers(markerStripped.replace(/[（(][^）)]*[）)]/g, " ").replace(/\s+/g, " "));

    // 1) 「醤油・みりん・酒 各大さじ2」「にんにく、しょうが：各1片（みじん切り）」パターン（左辺に個別分量が混在する複合行はステップ6のカンマ分割へ回す）
    const eachRe = new RegExp("^(.+?)[:：…\\s　]*各\\s*(" + HeaderFullQtyPatternSrc + ")\\s*$", "i");
    const eachMatch = outsideParensLine.match(eachRe) || stripLeadingItemMarkers(unwrapQuantityParens(markerStripped)).match(eachRe);
    if (eachMatch && !new RegExp(HeaderFullQtyPatternSrc, "i").test(eachMatch[1])) {
      let sharedPrep = "";
      const pMemo = markerStripped.match(/[（(]([^）)]+)[）)]/);
      if (pMemo && PrepNoteTokens[pMemo[1].trim()]) {
        sharedPrep = PrepNoteTokens[pMemo[1].trim()].text;
      }
      const names = eachMatch[1].split(/[・、，,／/＆&]|(?<=[^\s])と(?=[^\s])/).map(function (x) {
        return cleanExtractedJaName(x, true);
      }).filter(Boolean);
      names.forEach(function (nm) {
        out.push({ baseName: nm, baseQty: eachMatch[2].trim(), prepText: sharedPrep });
      });
      return;
    }

    // 2) 英語パッケージ缶・袋表記「1 (14 oz) can diced tomatoes, undrained」
    const pkgMatch = markerStripped.match(EnPackagedCanRegex);
    if (pkgMatch) {
      const pkgName = cleanExtractedEnName(pkgMatch[2]);
      if (pkgName) {
        out.push({ baseName: pkgName, baseQty: pkgMatch[1].trim(), prepText: "" });
        return;
      }
    }

    // 3) 英語の標準単位付き材料行「2 tbsp olive oil」「1 1/2 lbs boneless, skinless chicken breasts」
    const enMatch = outsideParensLine.match(EnLeadingQtyRegex);
    if (enMatch) {
      const enName = cleanExtractedEnName(enMatch[2]);
      if (enName) {
        out.push({ baseName: enName, baseQty: enMatch[1].trim(), prepText: "" });
        return;
      }
    }

    // 4) 英語の「to taste / for the griddle / for serving」末尾行（「Kosher salt and black pepper to taste」等）
    const enTasteMatch = outsideParensLine.match(/^([a-zA-Z\u00C0-\u024F][a-zA-Z\u00C0-\u024F\s,'-]+?)[,\s]+(to\s+taste|as\s+needed|for\s+the\s+[a-z]+|for\s+garnish|for\s+serving)\s*$/i);
    if (enTasteMatch) {
      const leftPart = enTasteMatch[1].replace(/,\s*$/, "").trim();
      const tasteQty = enTasteMatch[2].trim();
      if (/\bsalt\b/i.test(leftPart) && /\bpepper\b/i.test(leftPart) && /\band\b/i.test(leftPart)) {
        const pair = leftPart.split(/\s+and\s+/i).map(cleanExtractedEnName).filter(Boolean);
        if (pair.length === 2) {
          pair.forEach(function (pn) {
            out.push({ baseName: pn, baseQty: tasteQty, prepText: "" });
          });
          return;
        }
      }
      const singleTasteName = leftPart.replace(/\s+/g, " ").trim();
      if (singleTasteName) {
        out.push({ baseName: singleTasteName, baseQty: tasteQty, prepText: "" });
        return;
      }
    }

    // 5) 英語の単位なし個数行「2 ripe bananas, mashed」「2 large eggs」「1 fresh jalapeño, thinly sliced」
    const enBareCount = outsideParensLine.match(EnBareCountItemRegex);
    if (enBareCount) {
      const bareEnName = cleanExtractedEnName(enBareCount[2]);
      if (bareEnName) {
        out.push({ baseName: bareEnName, baseQty: enBareCount[1].trim(), prepText: "" });
        return;
      }
    }

    // 6) 日本語の材料行（1行複数カンマ区切り、および末尾「塩・黒こしょう 各少々」にも対応）
    const segments = markerStripped.split(/[、，]/).map(function (s) { return s.trim(); }).filter(Boolean);
    segments.forEach(function (seg) {
      let prepMemo = "";
      let compoundParenQty = "";
      const parenMatch = seg.match(/[（(]([^）)]+)[）)]/);
      if (parenMatch) {
        const innerTrimmed = parenMatch[1].trim();
        if (PrepNoteTokens[innerTrimmed]) {
          prepMemo = PrepNoteTokens[innerTrimmed].text;
        } else if (/[＋+]/.test(innerTrimmed) && new RegExp(FreeQtyPatternSrc).test(innerTrimmed)) {
          // 例：「水溶き片栗粉（片栗粉 大さじ1＋水 大さじ2）」の複合内訳分量
          compoundParenQty = innerTrimmed;
        }
      }

      const noParenSeg = stripLeadingItemMarkers(seg.replace(/[（(][^）)]*[）)]/g, " ").replace(/\s+/g, " "));
      const segEachMatch = noParenSeg.match(eachRe);
      if (segEachMatch) {
        const subNames = segEachMatch[1].split(/[・／/＆&]|(?<=[^\s])と(?=[^\s])/).map(function (x) {
          return cleanExtractedJaName(x, true);
        }).filter(Boolean);
        subNames.forEach(function (sn) {
          out.push({ baseName: sn, baseQty: segEachMatch[2].trim(), prepText: prepMemo });
        });
        return;
      }

      // まず括弧外のみで主分量を抽出（「鶏もも肉：1枚（約250g）」「麺つゆ（3倍）大2」を保護）
      const matchedOutside = tryMatchSingleJaMaterialSegment(noParenSeg, prepMemo);
      if (matchedOutside) {
        out.push(matchedOutside);
        return;
      }

      // 括弧外に分量が無い場合のみ、括弧内分量（「しょうゆ（大さじ2）」等）を展開して再試行
      const unwrappedSeg = stripLeadingItemMarkers(unwrapQuantityParens(seg).replace(/[（(][^）)]*[）)]/g, " ").replace(/\s+/g, " "));
      const matchedInside = tryMatchSingleJaMaterialSegment(unwrappedSeg, prepMemo);
      if (matchedInside) {
        out.push(matchedInside);
        return;
      }

      // 分量なしで書かれた材料行（「・水溶き片栗粉（片栗粉 大さじ1＋水 大さじ2）」「・きゅうり」等）
      if (/^[a-zA-Z]/.test(noParenSeg)) {
        const enBare = cleanExtractedEnName(noParenSeg);
        if (enBare) out.push({ baseName: enBare, baseQty: compoundParenQty, prepText: prepMemo });
      } else {
        if (/[。！？]$/.test(noParenSeg)) return;
        const jaBare = cleanExtractedJaName(noParenSeg, true);
        if (jaBare && jaBare.length <= MaxBareHeaderJaChars) {
          out.push({ baseName: jaBare, baseQty: compoundParenQty, prepText: prepMemo });
        }
      }
    });
  });

  return out;
}

function hasIngredientAlreadyRegistered(outItems, existingNamesMap, candidateName) {
  const candKey = getCanonicalKey(candidateName);
  if (existingNamesMap && (existingNamesMap[candidateName] || existingNamesMap[candidateName.toLowerCase()] || existingNamesMap[candKey])) {
    return true;
  }
  const genericMeatPrefix = (candidateName === "鶏肉" || candidateName === "豚肉" || candidateName === "牛肉")
    ? candidateName.charAt(0)
    : "";
  for (let i = 0; i < outItems.length; i++) {
    const existingBase = outItems[i].baseName || "";
    if (getCanonicalKey(existingBase) === candKey) {
      return true;
    }
    // すでに「鶏むね肉」「豚こま切れ肉」等の部位肉が登録済みなら、後続手順の総称「鶏肉」「豚肉」重複追加を防ぐ
    if (genericMeatPrefix && existingBase.charAt(0) === genericMeatPrefix) {
      return true;
    }
  }
  return false;
}

function hasSafeKatakanaBoundary(text, idx, kw) {
  const isStartKata = /^[ァ-ヴー]/.test(kw);
  const isEndKata = /[ァ-ヴー]$/.test(kw);
  if (isStartKata && idx > 0 && /[ァ-ヴー]/.test(text.charAt(idx - 1))) return false;
  if (isEndKata && idx + kw.length < text.length && /[ァ-ヴー]/.test(text.charAt(idx + kw.length))) return false;
  return true;
}

function extractIngredientsFromFreeformStepLine(normLine, stepNum, outItems, existingNamesMap) {
  let working = unwrapQuantityParens(normLine);
  const pickedKeysInLine = {};

  // 1) 文中の「しょうゆ・みりん 各大さじ2」パターンを先に抽出してマスクする
  const inlineEachRe = new RegExp("([^。！？\\n]{2,28}?)\\s*各\\s*(" + FreeQtyPatternSrc + ")", "gi");
  working = working.replace(inlineEachRe, function (_full, leftPart, qtyPart) {
    const names = leftPart.split(/[・、,／/＆&]|と/).map(function (x) {
      return cleanExtractedJaName(x, false);
    }).filter(Boolean);
    names.forEach(function (nm) {
      const cKey = getCanonicalKey(nm);
      pickedKeysInLine[cKey] = true;
      if (existingNamesMap && (existingNamesMap[nm] || existingNamesMap[cKey])) return;
      insertIngredientGrouped(outItems, {
        baseName: nm,
        parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyPart.trim(), prepText: "", keepPrepWithQty: false }]
      });
    });
    return " ";
  });

  // 2) 英語の自然文「2 tbsp olive oil」「3 cloves garlic」を抽出
  const enInlineRe = /\b([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|ounces?|oz|pounds?|lbs?|cloves?|stalks?|ribs?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?)|a\s+pinch\s+of)\s+(?:of\s+)?([a-zA-Z][a-zA-Z\s-]{1,26})/gi;
  let em;
  while ((em = enInlineRe.exec(working)) !== null) {
    const qtyStr = em[1].replace(/\s+of$/i, "").trim();
    const enName = cleanExtractedEnName(em[2]);
    if (!enName || /\b(?:pasta\s+water|batter|dough|mixture|liquid)\b/i.test(enName)) continue;
    const cKey = getCanonicalKey(enName);
    if (!(existingNamesMap && (existingNamesMap[enName.toLowerCase()] || existingNamesMap[cKey]))) {
      pickedKeysInLine[cKey] = true;
      insertIngredientGrouped(outItems, {
        baseName: enName,
        parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyStr, prepText: "", keepPrepWithQty: false }]
      });
    }
  }

  // 3) 日本語の自然文「豚こま切れ肉200g」「酒大1、砂糖小1/2」「にんにくチューブ2cm」を抽出
  const inlineStepQtySrc = "(?:" + FreeQtyPatternSrc + "|(?<=チューブ|しょうが|生姜|にんにく|大蒜|わさび|からし|昆布|長ねぎ)\\s*" + HeaderCmQtyPatternSrc + ")";
  const jaInlineRe = new RegExp("(" + inlineStepQtySrc + ")", "gi");
  let lastEnd = 0;
  let jm;
  while ((jm = jaInlineRe.exec(working)) !== null) {
    const qtyStr = jm[1].trim();
    const prefixSlice = working.slice(Math.max(lastEnd, jm.index - FreePrefixLookbackChars), jm.index);
    const afterSlice = working.slice(jm.index + jm[0].length, jm.index + jm[0].length + FreeSuffixLookaheadChars);
    lastEnd = jm.index + jm[0].length;

    const jaName = cleanExtractedJaName(prefixSlice, false);
    if (!jaName) continue;
    const cKey = getCanonicalKey(jaName);
    pickedKeysInLine[cKey] = true;
    if (existingNamesMap && (existingNamesMap[jaName] || existingNamesMap[cKey])) continue;

    let prepText = "";
    let keepPrep = false;
    if (/^(?:を?\s*すりおろ)/.test(afterSlice)) {
      prepText = "すりおろし";
      keepPrep = true;
    }
    insertIngredientGrouped(outItems, {
      baseName: jaName,
      parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyStr, prepText: prepText, keepPrepWithQty: keepPrep }]
    });
  }

  // 4) 分量なしで手順文に登場した辞書登録食材の補完（短語誤爆・カタカナ語中一致を厳密除外）
  ensureIngredientLookups();
  let scanTarget = working.replace(
    /(?:味噌汁|みそ汁|豚汁|けんちん汁|醤油ラーメン|しょうゆラーメン|塩ラーメン|みそラーメン|砂糖菓子|親子丼|牛丼|豚丼|海鮮丼|中華丼|天丼|かつ丼|麻婆豆腐|麻婆茄子|麻婆なす|回鍋肉|青椒肉絲|酢豚|生姜焼き|しょうが焼き|野菜炒め|卵焼き|玉子焼き|目玉焼き|茶碗蒸し|お好み焼き|たこ焼き|焼きそば|焼きうどん|茶漬け|炊き込みご飯|チャーハン|オムライス|カレーライス|ポテトサラダ|春雨サラダ|パングラタン|パウンドケーキ|フライパン|フォーク|クッキングシート|オーブンシート|キッチンペーパー|ふろふき|水気|水分|水洗い|塩ゆで|塩茹で|塩もみ|塩水|塩気|酒蒸し|素揚げ|から揚げ|唐揚げ|竜田揚げ|照り焼き|ホイル焼き|箸休め)/g,
    " "
  );

  for (let idxJa = 0; idxJa < cachedSortedJaIngredients.length; idxJa++) {
    const kw = cachedSortedJaIngredients[idxJa];
    if (kw.length < MinFreeScanJaWordChars || AmbiguousShortJaScanSet.has(kw)) continue;
    const pos = scanTarget.indexOf(kw);
    if (pos === -1) continue;
    if (!hasSafeKatakanaBoundary(scanTarget, pos, kw)) continue;
    scanTarget = scanTarget.split(kw).join(" ");
    const cKey = getCanonicalKey(kw);
    if (pickedKeysInLine[cKey]) continue;
    if (hasIngredientAlreadyRegistered(outItems, existingNamesMap, kw)) continue;
    pickedKeysInLine[cKey] = true;
    insertIngredientGrouped(outItems, {
      baseName: kw,
      parts: [{ stepNum: stepNum, partStr: "", baseQty: "", prepText: "", keepPrepWithQty: false }]
    });
  }

  if (/[a-zA-Z]{3,}/.test(scanTarget)) {
    let enScan = scanTarget;
    for (let idxEn = 0; idxEn < cachedSortedEnIngredients.length; idxEn++) {
      const ekw = cachedSortedEnIngredients[idxEn];
      if (ekw.length < MinFreeScanEnWordChars || AmbiguousShortEnScanSet.has(ekw.toLowerCase())) continue;
      const escaped = ekw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const ere = new RegExp("\\b" + escaped + "\\b", "i");
      const m = enScan.match(ere);
      if (!m) continue;
      enScan = enScan.replace(new RegExp("\\b" + escaped + "\\b", "gi"), " ");
      const cKey = getCanonicalKey(ekw);
      if (pickedKeysInLine[cKey]) continue;
      if (hasIngredientAlreadyRegistered(outItems, existingNamesMap, ekw)) continue;
      pickedKeysInLine[cKey] = true;
      insertIngredientGrouped(outItems, {
        baseName: m[0],
        parts: [{ stepNum: stepNum, partStr: "", baseQty: "", prepText: "", keepPrepWithQty: false }]
      });
    }
  }
}

function applyManualOverridesToIngredients(rawItems) {
  const filtered = [];
  rawItems.forEach(function (item) {
    const orig = item.baseName;
    if (manualExcludedIngNames[orig]) return;
    const renamed = resolveManualRenamedName(orig);
    if (!renamed || manualExcludedIngNames[renamed]) return;
    item.baseName = renamed;
    filtered.push(item);
  });

  manualAddedIngList.forEach(function (ad) {
    const targetName = resolveManualRenamedName(ad.baseName);
    if (!targetName || manualExcludedIngNames[targetName]) return;
    const exists = filtered.some(function (it) { return it.baseName === targetName; });
    if (!exists) {
      insertIngredientGrouped(filtered, {
        baseName: targetName,
        parts: [{ stepNum: ad.stepNum || 1, partStr: "", baseQty: ad.baseQty || "", prepText: "", keepPrepWithQty: false }]
      });
    }
  });

  return filtered;
}

function rebuildEditableIngredientsFromText() {
  ensureIngredientLookups();
  const items = [];
  const matLines = [];

  paragraphs.forEach(function (p) {
    if (p.kind === "ingredients") {
      p.lines.forEach(function (ln) {
        if (ln && ln !== "—") matLines.push(ln);
      });
    }
  });

  const parsedHeaderList = matLines.length > 0
    ? parseHeaderIngredientLines(matLines)
    : (importedHeaderIngredients.length > 0 ? importedHeaderIngredients : []);
  const headerNamesMap = parsedHeaderList.length > 0 ? {} : null;

  if (parsedHeaderList.length > 0) {
    parsedHeaderList.forEach(function (hi) {
      headerNamesMap[hi.baseName] = true;
      headerNamesMap[hi.baseName.toLowerCase()] = true;
      headerNamesMap[getCanonicalKey(hi.baseName)] = true;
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

  let stepCounter = 0;
  paragraphs.forEach(function (p) {
    if (p.kind === "ingredients") return;
    stepCounter += 1;
    const stepNum = stepCounter;
    p.lines.forEach(function (rawLine) {
      if (!rawLine || rawLine === "—" || isCleanupLine(rawLine)) return;
      const normLine = normalizeHalfWidthNumbers(rawLine).replace(/^(待ち時間|Meanwhile)\s*/i, "");

      // 【材料】リストが明示されているレシピでは材料リストをマスターとし、自然文手順からの重複・中間物追加を抑止する
      const hasPadDelimiters = normLine.indexOf("　") !== -1 || /\s{2,}/.test(normLine);
      if (!hasPadDelimiters) {
        if (!headerNamesMap) {
          extractIngredientsFromFreeformStepLine(normLine, stepNum, items, null);
        }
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

          const cKey = getCanonicalKey(ingName);
          if (!(headerNamesMap && (headerNamesMap[ingName] || headerNamesMap[cKey]))) {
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
        } else if (PadCompoundIngredientMap[tok]) {
          const mappedIng = PadCompoundIngredientMap[tok];
          const mappedKey = getCanonicalKey(mappedIng);
          if (!(headerNamesMap && (headerNamesMap[mappedIng] || headerNamesMap[mappedKey])) &&
              !hasIngredientAlreadyRegistered(items, null, mappedIng)) {
            insertIngredientGrouped(items, {
              baseName: mappedIng,
              parts: [{ stepNum: stepNum, partStr: "", baseQty: "", prepText: "", keepPrepWithQty: false }]
            });
          }
          i += 1;
        } else {
          i += 1;
        }
      }
    });
  });

  editableIngredients = applyManualOverridesToIngredients(items);
  lastIngSourceSignature = serializeParagraphsToRawText();
}

function ensureEditableIngredientsSynced() {
  const sig = serializeParagraphsToRawText();
  if (sig !== lastIngSourceSignature) {
    rebuildEditableIngredientsFromText();
  }
}

// カーソル位置記憶イベントとタグ調整リセットのバインド
document.addEventListener("DOMContentLoaded", function () {
  const box = document.getElementById("draftBox");
  if (box && typeof saveDraftCaretFromBox === "function") {
    ["keyup", "mouseup", "touchend", "select", "input", "click"].forEach(function (evName) {
      box.addEventListener(evName, saveDraftCaretFromBox);
    });
    box.addEventListener("paste", function () {
      resetInlineTagAdjustments();
    });
  }
  const clearBtn = document.getElementById("btnClear");
  if (clearBtn) {
    clearBtn.addEventListener("click", function () {
      lastDraftCaret = { start: null, end: null };
      resetInlineTagAdjustments();
    }, true);
  }
  const presetSel = document.getElementById("presetSelect");
  if (presetSel) {
    presetSel.addEventListener("change", function () {
      lastDraftCaret = { start: null, end: null };
      resetInlineTagAdjustments();
    }, true);
  }
  const undoBtn = document.getElementById("btnUndo");
  if (undoBtn) {
    undoBtn.addEventListener("click", function () {
      lastDraftCaret = { start: null, end: null };
    });
  }
  const resetIngBtn = document.getElementById("btnResetIngredients");
  if (resetIngBtn) {
    resetIngBtn.addEventListener("click", function () {
      resetInlineTagAdjustments();
    }, true);
  }
});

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
