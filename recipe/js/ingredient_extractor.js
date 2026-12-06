/* Family Recipe Note — 食材・ひらがな調味料辞書・分量抽出・合算モデル */
"use strict";

const CustomLearnedIngredientsStorageKey = "wagaya_learned_ingredients_v1";

const CanonicalIngGroups = [
  ["醤油", "しょうゆ", "濃口醤油", "濃口しょうゆ", "こいくちしょうゆ"],
  ["薄口醤油", "薄口しょうゆ", "うすくちしょうゆ"],
  ["味噌", "みそ", "合わせ味噌", "合わせみそ", "あわせみそ"],
  ["砂糖", "さとう", "上白糖"],
  ["料理酒", "酒", "さけ", "お酒"],
  ["塩", "しお", "食塩"],
  ["酢", "お酢", "穀物酢"],
  ["片栗粉", "かたくり粉"],
  ["小麦粉", "こむぎ粉", "薄力粉", "はくりき粉"],
  ["こしょう", "コショウ", "胡椒"],
  ["塩こしょう", "塩・こしょう", "塩コショウ"],
  ["ポン酢", "ぽん酢", "味ぽん", "ポン酢しょうゆ"],
  ["かつお節", "かつおぶし", "鰹節"],
  ["玉ねぎ", "たまねぎ", "玉葱", "タマネギ"],
  ["にんじん", "ニンジン", "人参"],
  ["大根", "だいこん", "ダイコン"],
  ["きゅうり", "キュウリ", "胡瓜"],
  ["なす", "ナス", "茄子"],
  ["かぼちゃ", "カボチャ", "南瓜"],
  ["ごぼう", "ゴボウ", "牛蒡"],
  ["れんこん", "レンコン", "蓮根"],
  ["たけのこ", "タケノコ", "筍"],
  ["白菜", "はくさい"],
  ["ほうれん草", "ほうれんそう", "法蓮草"],
  ["小松菜", "こまつな"],
  ["もやし", "モヤシ"],
  ["じゃがいも", "ジャガイモ", "馬鈴薯"],
  ["さつまいも", "サツマイモ", "さつま芋"],
  ["里芋", "さといも", "里いも"],
  ["長芋", "ながいも", "長いも"],
  ["豆腐", "とうふ"],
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
  ["のり", "海苔", "焼きのり", "焼き海苔"],
  ["パクチー", "香菜", "シャンツァイ"],
  ["大葉", "青じそ", "青しそ"],
  ["ごま", "ゴマ", "胡麻"],
  ["卵", "たまご", "玉子", "鶏卵"],
  ["しょうが", "ショウガ", "生姜"],
  ["にんにく", "ニンニク", "大蒜"],
  ["鶏肉", "とり肉"],
  ["鶏むね肉", "鶏胸肉", "むね肉", "胸肉", "鶏むね"],
  ["鶏もも肉", "もも肉", "鶏もも"],
  ["ささみ", "鶏ささみ", "ササミ"],
  ["豚肉", "ぶた肉"],
  ["牛肉", "ぎゅう肉"]
];
let canonicalGroupByWord = null;

function ensureCanonicalMap() {
  if (canonicalGroupByWord) return;
  canonicalGroupByWord = {};
  CanonicalIngGroups.forEach(function (grp, idx) {
    grp.forEach(function (w) {
      canonicalGroupByWord[w] = idx;
    });
  });
}

function getCanonicalKey(word) {
  ensureCanonicalMap();
  const trimmed = String(word || "").trim();
  if (Object.prototype.hasOwnProperty.call(canonicalGroupByWord, trimmed)) {
    return "cg_" + canonicalGroupByWord[trimmed];
  }
  return "raw_" + trimmed.toLowerCase();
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
  if (!w || w.length > 24) return;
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

// --- 本文から二度打ち不要で「食材・調味料＋換算済み分量」を自動抽出する（温度・時間・寸法は除外） ---
const QuantityTokenRegex = /^(?:(?:大さじ|小さじ)\s*[0-9./]+(?:杯)?|[0-9./]+\s*(?:g|kg|ml|L|cc|カップ|個|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|振り|つまみ|回し|heaped tbsp|tbsp|tsp|cup|oz|lb|clove|stalk|knob|splash|pcs|slice|can|pack)|少々|適量|ひとつまみ|ふたつまみ|ふたつかみ|ひと回し|ふた回し|a pinch)$/i;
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
    "鍋": true, "フライパン": true, "ボウル": true, "耐熱容器": true, "耐熱皿": true, "皿": true, "器": true,
    "鍋肌": true, "火加減": true, "一口大": true, "千切り": true, "薄切り": true, "みじん切り": true, "輪切り": true, "乱切り": true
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

  // 文部科学省「日本食品標準成分表」18群＋USDA準拠の認識専用大辞書（約2,200語）を統合
  if (window.WagayaIngredientDict) {
    (window.WagayaIngredientDict.ja || []).forEach(function (w) {
      if (!cachedExcludeLookup[w]) {
        cachedIngredientLookup[w] = true;
        jaList.push(w);
      }
    });
    (window.WagayaIngredientDict.en || []).forEach(function (w) {
      if (!cachedExcludeLookup[w]) {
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
const FreeQtyPatternSrc = "(?:(?:大さじ|小さじ)\\s*[0-9]+(?:\\s*(?:[・と]|\\s)\\s*[0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+)?(?:杯)?|[0-9]+(?:\\s+[0-9]+\\/[0-9]+|[・と][0-9]+\\/[0-9]+|\\.[0-9]+|\\/[0-9]+)?\\s*(?:g|kg|ml|L|cc|カップ|個|本|枚|切れ|かけ|片|パック|袋|缶|丁|束|杯|振り|つまみ|回し|株|玉|合)(?![a-zA-Z])|少々|適量|お好みで|ひとつまみ|ふたつまみ|ふたつかみ|ひと回し|ふた回し)";
const EnLeadingQtyRegex = /^([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|ounces?|oz|pounds?|lbs?|g|kg|ml|L|cloves?|stalks?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?|packages?)|a\s+pinch)\s+(?:of\s+)?(.+)$/i;

// カッコ内が分量のとき（例：「しょうゆ（大さじ2）」「水(200ml)」）はカッコごと消さずスペースへ展開する
function unwrapQuantityParens(text) {
  const qtyTestRe = new RegExp("^(?:約\\s*)?(?:各\\s*)?(?:" + FreeQtyPatternSrc + "|[0-9./]+\\s*[^\s）)]+)$", "i");
  return String(text || "").replace(/[（(]([^）)]+)[）)]/g, function (full, inner) {
    const trimmed = inner.trim();
    if (qtyTestRe.test(trimmed)) {
      return " " + trimmed + " ";
    }
    return full;
  });
}

function cleanExtractedJaName(rawPrefix, isFromMaterialList) {
  ensureIngredientLookups();
  let s = String(rawPrefix || "")
    .replace(/[（(][^）)]*[）)]/g, " ")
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
  const parts = s.split(/(?:[、。（）「」『』【】・\s　/／]|フライパンに|小鍋に|大鍋に|鍋肌から|鍋に|ボウルに|耐熱容器に|小鉢に|小鉢で|器に|皿に|中に|上に|後に|(?:入れ|加え|混ぜ|切っ|炒め|焼い|煮て|茹で|ゆで|熱し|ひい|引い|敷い|溶い|溶かし|振っ|まぶし|漬け|添え|のせ|かけ|和え|回し入れ)て?|[でにをとがはへやもから])/);
  const tail = (parts[parts.length - 1] || "").replace(/^[の]+/, "").trim();
  if (!tail || tail.length > MaxExtractedJaNameChars || cachedExcludeLookup[tail]) return "";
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
  if (!s || s.split(" ").length > MaxExtractedEnWords || cachedExcludeLookup[s]) return "";
  return s;
}

function parseHeaderIngredientLines(lines) {
  ensureIngredientLookups();
  const out = [];

  lines.forEach(function (rawLine) {
    const cleanedLine = unwrapQuantityParens(normalizeHalfWidthNumbers(rawLine))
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
          return;
        }
      }

      // 分量なしで書かれた材料行（「・きゅうり」「・ライスペーパー」「cucumber, avocado」等）も漏れなく拾う
      if (/^[a-zA-Z]/.test(noParen)) {
        const enBare = cleanExtractedEnName(noParen);
        if (enBare) out.push({ baseName: enBare, baseQty: "", prepText: prepMemo });
      } else {
        const jaBare = cleanExtractedJaName(noParen, true);
        if (jaBare && jaBare.length <= 22) {
          out.push({ baseName: jaBare, baseQty: "", prepText: prepMemo });
        }
      }
    });
  });

  return out;
}

function hasIngredientAlreadyRegistered(outItems, existingNamesMap, candidateName) {
  const candKey = getCanonicalKey(candidateName);
  if (existingNamesMap && (existingNamesMap[candidateName] || existingNamesMap[candKey])) {
    return true;
  }
  for (let i = 0; i < outItems.length; i++) {
    if (getCanonicalKey(outItems[i].baseName) === candKey) {
      return true;
    }
  }
  return false;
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
  const enInlineRe = /\b([0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|ounces?|oz|pounds?|lbs?|cloves?|stalks?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?)|a\s+pinch\s+of)\s+(?:of\s+)?([a-zA-Z][a-zA-Z\s-]{1,26})/gi;
  let em;
  while ((em = enInlineRe.exec(working)) !== null) {
    const qtyStr = em[1].replace(/\s+of$/i, "").trim();
    const enName = cleanExtractedEnName(em[2]);
    if (enName && !(existingNamesMap && existingNamesMap[enName.toLowerCase()])) {
      pickedKeysInLine[getCanonicalKey(enName)] = true;
      insertIngredientGrouped(outItems, {
        baseName: enName,
        parts: [{ stepNum: stepNum, partStr: "", baseQty: qtyStr, prepText: "", keepPrepWithQty: false }]
      });
    }
  }

  // 3) 日本語の自然文「豚こま肉250gと玉ねぎ1/2個を薄切りにし、しょうゆ大さじ2を加える」を抽出
  const jaInlineRe = new RegExp("(" + FreeQtyPatternSrc + ")", "gi");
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

  // 4) 分量なしで手順文に登場した辞書登録食材・調味料（「きゅうりを千切りにする」「ライスペーパーで巻く」等）も最長一致で補完する
  ensureIngredientLookups();
  let scanTarget = working.replace(
    /(?:味噌汁|みそ汁|豚汁|けんちん汁|醤油ラーメン|しょうゆラーメン|塩ラーメン|みそラーメン|砂糖菓子|親子丼|牛丼|豚丼|海鮮丼|中華丼|天丼|かつ丼|麻婆豆腐|麻婆茄子|回鍋肉|青椒肉絲|酢豚|生姜焼き|しょうが焼き|野菜炒め|卵焼き|玉子焼き|目玉焼き|茶碗蒸し|お好み焼き|たこ焼き|焼きそば|焼きうどん|茶漬け|炊き込みご飯|チャーハン|オムライス|カレーライス|ポテトサラダ|春雨サラダ|ふろふき|水気|水分|水洗い|塩ゆで|塩茹で|塩もみ|塩水|塩気|酒蒸し|素揚げ|から揚げ|唐揚げ|竜田揚げ|照り焼き|ホイル焼き|箸休め)/g,
    " "
  );

  // 日本語：文字数降順（2文字以上、最長一致マスクで部分重複を防止）
  for (let idxJa = 0; idxJa < cachedSortedJaIngredients.length; idxJa++) {
    const kw = cachedSortedJaIngredients[idxJa];
    if (kw.length < 2) continue;
    if (scanTarget.indexOf(kw) === -1) continue;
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

  // 英語：文字数降順（単語境界一致で最長一致マスク）
  if (/[a-zA-Z]{3,}/.test(scanTarget)) {
    let enScan = scanTarget;
    for (let idxEn = 0; idxEn < cachedSortedEnIngredients.length; idxEn++) {
      const ekw = cachedSortedEnIngredients[idxEn];
      if (ekw.length < 3) continue;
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
