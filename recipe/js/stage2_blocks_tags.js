/* Family Recipe Note — Stage 2 大分類カード（材料・手順）＆ 4色枠ハイライト・手動調整・ドック */
"use strict";

const MaxInlineSelectChars = 22;
const MaxExtractedJaNameChars = 18;
const MaxExtractedEnWords = 5;
const FreePrefixLookbackChars = 24;
const FreeSuffixLookaheadChars = 12;
const TagBoundaryCharRegex = /[\s　、。，．・：:；;（）()「」『』【】［］\[\]\/／]/;

// 手順本文中の「食器・道具・消耗品・設備」表現と UtensilCatalog ID の対応定義（複合語・限定表現を先に評価、id:"" は設備・補助道具の紫枠表示用）
const UtensilInlinePatternDefs = [
  { id: "knife", re: /(?:まな板|包丁)|\b(?:carving knife|cutting board|chopping board|knife)\b/gi },
  { id: "frypan", re: /(?:深型フライパン|小さいフライパン|フライパン|卵焼き器|玉子焼き器|中華鍋)|\b(?:cast-iron skillet|frying pan|dry pan|skillet|wok|griddle)\b/gi },
  { id: "cooker", re: /(?:電気圧力鍋|炊飯器|内釜|内鍋|ホットクック)|\b(?:instant pot|slow cooker|rice cooker)\b/gi },
  { id: "pot", re: /(?:圧力鍋|別鍋|小鍋|大鍋|深鍋|土鍋|せいろ|蒸し器|鍋(?!底|肌))|\b(?:cold saucepan|saucepan|large pot|dutch oven|bamboo steamer|pot)\b/gi },
  { id: "lid", re: /(?:落とし蓋|落し蓋|ふた|フタ|蓋)|\b(?:lid|cover)\b/gi },
  { id: "zaru", re: /(?:粉ふるい|裏ごし器|茶こし|ザル|ざる)|\b(?:fine-mesh strainer|mesh sieve|coarse sieve|colander|strainer|sieve)\b/gi },
  { id: "container", re: /(?:保存容器|ホーロー容器|タッパー|製氷皿|フリージングトレー|おかずカップ|アルミカップ)|\b(?:airtight container|meal prep containers?|ice cube tray)\b/gi },
  { id: "bat", re: /(?:ジッパー付き保存袋|ジッパー袋|フリーザーバッグ|保存袋|アイラップ|ポリ袋|バット)|\b(?:zip-top bag|zip-top|ziploc|tray)\b/gi },
  { id: "sheet", re: /(?:キッチンペーパー|クッキングシート|オーブンシート|アルミホイル|だしパック|サランラップ|(?<![ァ-ヴー])ペーパー(?![ァ-ヴー])|(?<![ァ-ヴー])ラップ(?![ァ-ヴー])|(?<![ァ-ヴー])ホイル(?![ァ-ヴー]))|\b(?:paper towels?|plastic wrap|parchment paper|aluminum foil|foil)\b/gi },
  { id: "oroshi", re: /(?:すりおろし器|おろし金|おろし器|すり鉢)|\b(?:grater|mortar)\b/gi },
  { id: "peeler", re: /ピーラー|\bpeeler\b/gi },
  { id: "scissors", re: /(?:キッチンバサミ|キッチンばさみ|ハサミ)|\b(?:kitchen shears|shears|scissors)\b/gi },
  { id: "tenpan", re: /(?:オーブン天板|天板|耐熱皿|耐熱容器|耐熱ボウル|グラタン皿|パウンド型|ケーキ型|マフィン型|タルト型|シフォン型|セルクル)|\b(?:sheet pan|baking sheet|roasting pan|baking dish|springform(?: pan| tin)?|muffin tin|loaf pan)\b/gi },
  { id: "toaster", re: /(?:オーブントースター|トースター|オーブン|魚焼きグリル|グリル|ホームベーカリー)|\b(?:toaster|oven)\b/gi },
  { id: "microwave", re: /(?:電子レンジ|(?<!オ)レンジ|レンチン)|\bmicrowave\b/gi },
  { id: "measure", re: /(?:計量カップ|計量スプーン)|\bmeasuring (?:cups?|spoons?)\b/gi },
  { id: "otama", re: /(?:お玉|おたま|レードル)|\b(?:ladle|basting spoon)\b/gi },
  { id: "whisk", re: /(?:泡立て器|ハンドミキサー|ハンドブレンダー|ブレンダー|ミキサー|フードプロセッサー)|\b(?:stand mixer|hand mixer|immersion blender|blender|food processor)\b/gi },
  { id: "hera", re: /(?:木べら|木ベラ|ゴムべら|ゴムベラ|スパチュラ|(?<![ァ-ヴー])ヘラ(?![ァ-ヴー])|めん棒|スケッパー|刷毛)|\b(?:rubber spatula|spatula|wooden spoon|rolling pin)\b/gi },
  { id: "tongs", re: /トング|\btongs\b/gi },
  { id: "hashi_raw", re: /生肉箸|\braw meat tongs\b/gi },
  { id: "hashi", re: /(?:菜箸|(?<!生肉)箸(?!休))|\bchopsticks\b/gi },
  { id: "kobachi", re: /(?:小鉢|中鉢)|\bsmall bowl\b/gi },
  { id: "donburi", re: /(?<!親子|牛|豚|海鮮|中華|天|かつ|カツ|鉄火|まぐろ|うな)丼|\brice bowl\b/gi },
  { id: "bowl", re: /(?:大きめのボウル|ボウル)|\b(?:mixing bowl|bowl)\b/gi },
  { id: "kozara", re: /(?:小皿|ココット)|\bsmall dish\b/gi },
  { id: "chuzara", re: /中皿|\bmedium plate\b/gi },
  { id: "sara", re: /(?:大皿|盛皿|お皿|(?<![小中大盛グラタン耐熱])皿|(?<![おすり裏ごし蒸し炊飯卵焼き玉子焼き容土])器)|\b(?:serving plate|platter|plate)\b/gi },
  { id: "frypan", re: /\bpan\b/gi },
  { id: "", re: /(?:冷蔵庫|ガスバーナー|(?<![ァ-ヴー])バーナー(?![ァ-ヴー])|キッチンタイマー|肉叩き|竹串|(?<![ァ-ヴー])フォーク(?![ァ-ヴー])|調味料のボトル|生肉の皿と箸)|\b(?:refrigerator|fridge|kitchen timer|meat mallet|skewers?|toothpicks?|fork|seasoning bottles|raw meat board)\b/gi }
];

// 複合フレーズ分解後の動作パーツ・ひらがな表記ゆれ・基本調理動作（vocab_curated.js の全動作語と自動合流）
const ExtraRegisteredActionWords = [
  "切れ目を入れる", "切れ目をいれる", "ヘタを取る", "ヘタをとる", "種とワタをとる", "種を取る", "種をとる",
  "芯をとる", "石づきをとる", "筋をとる", "背ワタをとる", "アクをとる", "粗熱をとる", "水気をきる",
  "水気をよく絞る", "水気をよくしぼる", "水気を絞る", "水気をしぼる", "水気を拭く", "穴を開ける", "穴をあける",
  "押さえながら焼く", "スッと通るまで", "竹串が通るまで", "余分な脂を", "拭き取る", "ふき取る", "水切り", "拭く", "ふく",
  "粉をまぶす", "余分な粉をはたく", "まぶす", "はたく", "くぐらせる", "衣をつける", "つける", "振る", "ふる",
  "溶けるまで混ぜる", "混ぜ続けながらとろみをつける", "少しずつ加える", "蒸し焼きにする", "蒸し焼き",
  "弱火で煮込む", "煮込む", "先に煮立たせる", "煮立たせる", "鍋底に線が描けるまで煮詰める", "線が描けるまで煮詰める", "煮詰める",
  "煮汁に浸す", "浸す", "コトコト煮る", "煮る", "再利用する", "おく", "片付ける", "ゆすりながら絡める", "照りが出るまで絡める", "仕上げに加えて絡める",
  "絡める", "からめる", "半熟手前で", "とろみがつく寸前で", "水分を飛ばす", "火を通す",
  "さっと洗う", "洗い物", "洗う", "調味料を合わせる", "付け合わせを切る", "よけておく",
  "冷やしておく", "味をなじませる", "休ませる", "冷やす", "汁ごと冷ます", "冷ます", "味を含ませる",
  "温める", "かけて加熱", "レンジ加熱", "加熱する", "加熱", "お湯を沸かす", "沸かす",
  "氷水を用意する", "用意する", "氷水で締める", "水でさっと締める", "流水で洗って締める", "締める", "冷水にとる",
  "湯切りする", "湯切り", "塩ゆでする", "塩茹でする", "塩ゆで", "塩茹で", "さっと茹でる", "下茹でする", "下茹で", "表示通り茹でる", "茹でる", "ゆでる",
  "あげる", "大根おろしにする", "おろしにする", "白髪ねぎにする", "白髪", "おかか和えにする", "おかか和え", "和える", "あえる",
  "盛り付ける", "盛り付け", "盛る", "敷く", "上からかける", "かける", "仕上げに散らす", "仕上げにのせる", "のせる", "散らす", "添える",
  "半量回し入れる", "回し入れる", "半量を入れる", "残りの半量を加える", "2回に分けて入れる", "戻し入れる", "一度取り出す", "取り出す",
  "油ごと入れる", "汁ごと使う", "加える", "入れる", "割り入れる", "軽く溶く", "溶きほぐす", "溶く", "溶かす",
  "粘りが出るまでこねる", "こねる", "崩しながら混ぜる", "よく混ぜる", "混ぜ合わせる", "混ぜる", "合わせておく", "合わせる",
  "下味をもみ込む", "もみ込む", "揉み込む", "塩もみする", "塩もみ", "アク抜きをする", "アク抜き", "油抜きをする", "油抜き", "砂抜きをする", "砂抜き",
  "漬ける", "水で戻す", "戻す", "解凍する", "解凍", "水にさらす", "さらす", "水洗いする", "水洗い",
  "手でほぐす", "ほぐす", "手でちぎる", "ちぎる", "観音開きにする", "観音開き", "厚い部分を開く", "叩いて薄く伸ばす",
  "葉と軸に分ける", "芯と葉に分ける", "分ける", "皮ごと", "青い部分", "白い部分", "あいた所に",
  "食べやすい大きさに切る", "食べやすい長さに切る", "食べやすい厚さに切る", "さいの目切り",
  "細かめのみじん切り", "粗みじん切り", "細みじん切り", "みじん切り", "斜め薄切り", "薄切り", "斜め乱切り", "乱切り",
  "厚めのくし切り", "くし切り", "いちょう切り", "半月切り", "小口切り", "輪切り", "千切り", "細切り", "ざく切り",
  "削ぎ切り", "そぎ切り", "角切り", "短冊切り", "ささがき", "一口大に切る", "一口大",
  "すりおろす", "すりおろし", "おろす", "皮をむく", "むく", "切る",
  "皮目から焼く", "両面焼く", "焼き色がつくまで焼く", "こんがり焼く", "触らずに焼く",
  "盛り付ける表側を下にして焼く", "側面に立てかけて皮を焼く", "裏返す", "途中上下を返す", "返す", "焼く", "炙る", "あぶる",
  "しんなりするまで炒める", "香りが出るまで炒める", "色が変わるまで炒める", "サッと炒める", "ほぐしながら炒める", "炒め合わせる",
  "きつね色になるまで焦がす", "香り出し", "油を熱する", "熱する", "炒める",
  "揚げ焼きにする", "揚げ焼き", "油を切る", "揚げる", "とろみをつける", "味を調える", "麺を整える", "整える", "蒸す",
  "pat dry", "bring to room temperature", "season", "toss to coat", "whisk together", "whisk sauce", "whisk", "marinate",
  "preheat", "heat oil", "arrange in a single layer", "roast", "bring to a boil", "boil until al dente", "boil",
  "baste", "fold in", "fold", "scrape the bottom", "wipe excess oil", "transfer directly", "transfer",
  "cut against the grain", "cut into bite-sized pieces", "cut into strips", "cut into chunks", "cut into wedges", "cut",
  "reheat covered", "reheat", "taste and adjust seasoning", "strain", "let rest", "carve thinly", "carve", "slide onto",
  "garnish and serve", "garnish", "serve", "finely chop", "roughly chop", "chop", "mince", "dice",
  "thinly slice", "slice into rounds", "slice at an angle", "slice", "julienne", "halve", "score the fat", "score",
  "remove seeds and ribs", "trim excess fat", "trim", "grate", "peel", "thaw", "rinse and drain", "rinse", "drain",
  "squeeze out excess water", "squeeze out excess", "squeeze", "cook undisturbed until browned", "cook until golden brown", "cook until barely set",
  "sear skin-side down", "sear fat-side down", "sear all over", "sear", "render the fat", "lay away from you",
  "toast in a dry pan", "toast cut-side down", "toast", "brown the butter", "brown",
  "sauté until translucent", "sauté until fragrant", "sauté", "saute", "stir-fry", "flip halfway through", "flip",
  "skim off foam", "skim off fat", "skim", "simmer", "steam", "mash", "pour resting juices into sauce", "pour",
  "thicken sauce", "thicken", "deglaze", "crack", "lightly beat", "beat", "separate", "stir constantly", "stir",
  "add", "put away", "wash hands", "wash", "bake", "broil", "grill", "fry", "mix", "toss",
  "chopped", "minced", "diced", "sliced", "grated", "peeled", "melted", "softened", "drained", "rinsed", "mashed", "halved", "beaten"
];

let cachedActionMatchers = null;

function ensureRegisteredActionMatchers() {
  if (cachedActionMatchers) return cachedActionMatchers;
  ensureIngredientLookups();
  const actionSet = {};

  function addActionPhrase(raw) {
    const w = String(raw || "").trim();
    if (!w || w.length < 2) return;
    if (cachedIngredientLookup && cachedIngredientLookup[w]) return;
    actionSet[w] = true;
  }

  ExtraRegisteredActionWords.forEach(addActionPhrase);

  if (typeof PrepNoteTokens === "object" && PrepNoteTokens) {
    Object.keys(PrepNoteTokens).forEach(function (k) {
      addActionPhrase(k);
      if (PrepNoteTokens[k] && PrepNoteTokens[k].text) {
        addActionPhrase(PrepNoteTokens[k].text);
      }
    });
  }

  ["ja", "en"].forEach(function (lk) {
    const vd = window.WagayaVocab && window.WagayaVocab[lk];
    if (!vd) return;
    const actionCatIds = { prep_cut: true, heat_cook: true };
    (vd.categories || []).forEach(function (cat) {
      if (!actionCatIds[cat.id]) return;
      (cat.items || []).forEach(function (it) {
        if (it.word) addActionPhrase(it.word);
        if (it.group && vd.groups && vd.groups[it.group]) {
          (vd.groups[it.group].choices || []).forEach(addActionPhrase);
        }
      });
    });
    if (vd.followUps) {
      Object.keys(vd.followUps).forEach(function (fk) {
        (vd.followUps[fk] || []).forEach(addActionPhrase);
      });
    }
  });

  cachedActionMatchers = Object.keys(actionSet).sort(function (a, b) {
    return b.length - a.length;
  });
  return cachedActionMatchers;
}

function findUtensilCatalogItem(utensilId) {
  for (let i = 0; i < UtensilCatalog.length; i++) {
    if (UtensilCatalog[i].id === utensilId) return UtensilCatalog[i];
  }
  return null;
}

function detectUtensilIdFromPhrase(phrase) {
  const text = String(phrase || "").trim();
  if (!text) return "";
  for (let i = 0; i < UtensilInlinePatternDefs.length; i++) {
    const def = UtensilInlinePatternDefs[i];
    def.re.lastIndex = 0;
    const m = def.re.exec(text);
    if (m && m.index === 0 && m[0].length === text.length) {
      return def.id;
    }
  }
  return "";
}

let manualExcludedIngNames = {};
let manualRenamedIngMap = {};
let manualAddedIngList = [];
let activeTagEdit = null;
let pendingSelectAdd = null;
let editingLineTarget = null;

function resetInlineTagAdjustments() {
  manualExcludedIngNames = {};
  manualRenamedIngMap = {};
  manualAddedIngList = [];
  activeTagEdit = null;
  pendingSelectAdd = null;
  editingLineTarget = null;
}

function resolveManualRenamedName(name) {
  let cur = name;
  let guard = 0;
  while (manualRenamedIngMap[cur] && manualRenamedIngMap[cur] !== cur && guard < 8) {
    cur = manualRenamedIngMap[cur];
    guard += 1;
  }
  return cur;
}

function collectHighlightMatchersForStage2() {
  ensureIngredientLookups();
  ensureCanonicalMap();
  const mapBySurface = {};

  editableIngredients.forEach(function (entry) {
    const base = (entry.baseName || "").trim();
    if (!base || manualExcludedIngNames[base]) return;
    if (!mapBySurface[base]) {
      mapBySurface[base] = base;
    }
    const grpIdx = canonicalGroupByWord[base];
    if (grpIdx !== undefined) {
      CanonicalIngGroups[grpIdx].forEach(function (syn) {
        if (!manualExcludedIngNames[syn] && !mapBySurface[syn]) {
          mapBySurface[syn] = base;
        }
      });
    }
    // 例：「牛切り落とし肉」が材料にあるとき、手順文の「牛肉」も同系統として緑枠で囲む
    if (base.indexOf("牛") === 0 && base.indexOf("肉") !== -1 && !mapBySurface["牛肉"] && !manualExcludedIngNames["牛肉"]) {
      mapBySurface["牛肉"] = base;
    }
    if (base.indexOf("豚") === 0 && base.indexOf("肉") !== -1 && !mapBySurface["豚肉"] && !manualExcludedIngNames["豚肉"]) {
      mapBySurface["豚肉"] = base;
    }
    if (base.indexOf("鶏") === 0 && base.indexOf("肉") !== -1 && !mapBySurface["鶏肉"] && !manualExcludedIngNames["鶏肉"]) {
      mapBySurface["鶏肉"] = base;
    }
  });

  return Object.keys(mapBySurface)
    .sort(function (a, b) { return b.length - a.length; })
    .map(function (surface) {
      return { surface: surface, targetBaseName: mapBySurface[surface] };
    });
}

function isFalsePositiveSingleCharMatch(lineText, startIdx, surface) {
  if (surface.length !== 1) return false;
  const nextCh = lineText.charAt(startIdx + 1) || "";
  const prevCh = startIdx > 0 ? lineText.charAt(startIdx - 1) : "";
  if (surface === "水" && /^[気分割洗溶切差]/.test(nextCh)) return true;
  if (surface === "塩" && /^[気ゆ茹も揉水焼]/.test(nextCh)) return true;
  if (surface === "酒" && /^[蒸粕]/.test(nextCh)) return true;
  if (surface === "酢" && /^[豚物飯]/.test(nextCh)) return true;
  if (surface === "火" || surface === "器" || surface === "鍋") return true;
  if (prevCh === "お" && surface === "玉") return true;
  return false;
}

// 1行から「青枠＝分量」「橙枠＝時間・火加減」「紫枠＝食器・道具」「緑枠＝食材・調味料」「茶枠＝切る・動き」の5種スパンを重複なく抽出する
function findAllAnnotationSpansInLine(lineText, ingMatchers, isIngBlock, _activeUtensilMap) {
  if (!lineText) return [];
  const occupied = new Array(lineText.length).fill(false);
  const spans = [];

  function tryClaim(startIdx, endIdx, spanType, targetBaseName, utensilId) {
    if (startIdx < 0 || endIdx <= startIdx || endIdx > lineText.length) return false;
    for (let k = startIdx; k < endIdx; k++) {
      if (occupied[k]) return false;
    }
    for (let k = startIdx; k < endIdx; k++) occupied[k] = true;
    spans.push({
      startIdx: startIdx,
      endIdx: endIdx,
      spanType: spanType,
      surfaceWord: lineText.slice(startIdx, endIdx),
      targetBaseName: targetBaseName || "",
      utensilId: utensilId || ""
    });
    return true;
  }

  // 1) 青枠：分量（各大さじ3、大1、小1/2、300g、2cm、少々、1 (14 oz) can、2 tbsp、to taste 等）
  const stage2JaQtySrc = isIngBlock ? HeaderFullQtyPatternSrc : FreeQtyPatternSrc;
  const jaQtyGlobalRe = new RegExp("(?:各\\s*)?(?:約\\s*)?(?:" + stage2JaQtySrc + ")", "gi");
  let qm;
  while ((qm = jaQtyGlobalRe.exec(lineText)) !== null) {
    tryClaim(qm.index, qm.index + qm[0].length, "qty", "", "");
  }
  const enQtyGlobalRe = /\b(?:[0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*\([^)]+\)\s*(?:cans?|pkgs?|packages?|jars?|boxes?|bags?)|[0-9]+(?:\s+[0-9]+\/[0-9]+|\.[0-9]+|\/[0-9]+)?\s*(?:heaped\s+tbsp|tablespoons?|tbsp|teaspoons?|tsp|cups?|fl\s+oz|ounces?|oz|pounds?|lbs?|pints?|pt|quarts?|qt|g|kg|ml|L|inch(?:es)?(?!\s*(?:thick|cubes?|pieces?|strips?|slices?|chunks?))|cloves?|stalks?|ribs?|bunches?|sprigs?|heads?|ears?|sticks?|fillets?|knobs?|splashes?|pcs|pieces?|slices?|cans?|packs?|packages?)|a\s+pinch|a\s+dash|to\s+taste)\b/gi;
  while ((qm = enQtyGlobalRe.exec(lineText)) !== null) {
    tryClaim(qm.index, qm.index + qm[0].length, "qty", "", "");
  }

  // 2) 橙枠：時間・温度・火加減・待ち時間 ＆ 3) 紫枠：食器・道具・消耗品・設備（手順ブロックのみ）
  if (!isIngBlock) {
    const timeGlobalRe = /(?:約|about\s*)?[0-9]+(?:\.[0-9]+)?(?:\s*(?:[〜~\-–]|to)\s*[0-9]+(?:\.[0-9]+)?)?\s*(?:時間|分(?!前|短|長)|秒|hours?|hrs?|minutes?|mins?|seconds?|secs?)(?:半)?(?![a-zA-Z])/gi;
    let tm;
    while ((tm = timeGlobalRe.exec(lineText)) !== null) {
      const prevCh = tm.index > 0 ? lineText.charAt(tm.index - 1) : "";
      if (prevCh === "等" || prevCh === "人" || prevCh === "半") continue;
      tryClaim(tm.index, tm.index + tm[0].length, "meta", "", "");
    }
    const heatGlobalRe = /(?:弱めの中火|強めの中火|強火|中火|弱火|とろ火|火を止める|火を少し弱める|火を弱める|火を強めて|火をつけ直す|余熱|待ち時間|[0-9]{3,4}\s*[Ww](?![a-zA-Z])|[0-9]{2,3}\s*(?:℃|°C|°F|degrees\s*[FC])|\b(?:medium-high heat|medium-low heat|high heat|medium heat|low heat|remove from heat|on and off heat|reduce heat to low|meanwhile)\b)/gi;
    while ((tm = heatGlobalRe.exec(lineText)) !== null) {
      tryClaim(tm.index, tm.index + tm[0].length, "meta", "", "");
    }

    UtensilInlinePatternDefs.forEach(function (def) {
      def.re.lastIndex = 0;
      let um;
      while ((um = def.re.exec(lineText)) !== null) {
        tryClaim(um.index, um.index + um[0].length, "utensil", "", def.id);
      }
    });
  }

  // 4) 緑枠：食材・調味料
  ingMatchers.forEach(function (m) {
    const w = m.surface;
    if (!w) return;
    const isAsciiWord = /^[a-zA-Z\u00C0-\u024F]/.test(w);
    let searchFrom = 0;
    while (searchFrom < lineText.length) {
      const idx = isAsciiWord
        ? lineText.toLowerCase().indexOf(w.toLowerCase(), searchFrom)
        : lineText.indexOf(w, searchFrom);
      if (idx === -1) break;
      const end = idx + w.length;

      if (isAsciiWord) {
        const beforeOk = idx === 0 || !/[a-zA-Z\u00C0-\u024F]/.test(lineText.charAt(idx - 1));
        const afterOk = end >= lineText.length || !/[a-zA-Z\u00C0-\u024F]/.test(lineText.charAt(end));
        if (!beforeOk || !afterOk) {
          searchFrom = idx + 1;
          continue;
        }
      }
      if (isFalsePositiveSingleCharMatch(lineText, idx, w)) {
        searchFrom = idx + 1;
        continue;
      }
      tryClaim(idx, end, "ing", m.targetBaseName, "");
      searchFrom = end;
    }
  });

  // 5) 茶枠：切る・下処理・調理動作・部位指定（登録された全動作キーワードを最長一致で照合）
  const actionList = ensureRegisteredActionMatchers();
  actionList.forEach(function (actWord) {
    if (!actWord) return;
    const isAsciiAct = /^[a-zA-Z\u00C0-\u024F]/.test(actWord);
    let searchFrom = 0;
    while (searchFrom < lineText.length) {
      const idx = isAsciiAct
        ? lineText.toLowerCase().indexOf(actWord.toLowerCase(), searchFrom)
        : lineText.indexOf(actWord, searchFrom);
      if (idx === -1) break;
      const end = idx + actWord.length;
      if (isAsciiAct) {
        const beforeOk = idx === 0 || !/[a-zA-Z\u00C0-\u024F]/.test(lineText.charAt(idx - 1));
        const afterOk = end >= lineText.length || !/[a-zA-Z\u00C0-\u024F]/.test(lineText.charAt(end));
        if (!beforeOk || !afterOk) {
          searchFrom = idx + 1;
          continue;
        }
      }
      tryClaim(idx, end, "action", "", "");
      searchFrom = end;
    }
  });

  spans.sort(function (a, b) { return a.startIdx - b.startIdx; });
  return spans;
}

function applyRenameIngredientTarget(oldTargetBase, oldSurface, newWord) {
  const trimmed = String(newWord || "").trim();
  if (!trimmed) return;
  if (typeof rememberUserIngredientWord === "function") {
    rememberUserIngredientWord(trimmed);
  }
  manualRenamedIngMap[oldTargetBase] = trimmed;
  manualRenamedIngMap[oldSurface] = trimmed;
  delete manualExcludedIngNames[trimmed];

  editableIngredients.forEach(function (it) {
    if (it.baseName === oldTargetBase || it.baseName === oldSurface) {
      it.baseName = trimmed;
    }
  });
  manualAddedIngList.forEach(function (ad) {
    if (ad.baseName === oldTargetBase || ad.baseName === oldSurface) {
      ad.baseName = trimmed;
    }
  });
}

function applyExcludeIngredientTarget(targetBase, surfaceWord) {
  manualExcludedIngNames[targetBase] = true;
  manualExcludedIngNames[surfaceWord] = true;
  manualAddedIngList = manualAddedIngList.filter(function (ad) {
    return ad.baseName !== targetBase && ad.baseName !== surfaceWord;
  });
  editableIngredients = editableIngredients.filter(function (it) {
    return it.baseName !== targetBase && it.baseName !== surfaceWord;
  });
}

function detectFollowingQtyInLine(lineText, afterIdx) {
  const rest = normalizeHalfWidthNumbers(lineText.slice(afterIdx));
  const m = rest.match(new RegExp("^[\\s　:：・（(]*(" + FreeQtyPatternSrc + ")", "i"));
  return m ? m[1].trim() : "";
}

function commitInlineLineEdit(pIdx, lIdx, newRawText) {
  const targetPara = paragraphs[pIdx];
  if (!targetPara) return;
  const trimmed = normalizeHalfWidthNumbers(String(newRawText || "").trim());
  if (!trimmed) {
    if (targetPara.lines.length > 1) {
      targetPara.lines.splice(lIdx, 1);
    } else {
      targetPara.lines[0] = "—";
    }
  } else {
    targetPara.lines[lIdx] = trimmed;
  }
  refreshSingleParagraphMetadata(targetPara);
  editingLineTarget = null;
  activeTagEdit = null;
  pendingSelectAdd = null;
  writeBackParagraphsToText();
  rebuildEditableIngredientsFromText();
  renderStage2();
}

function renderStage2() {
  ensureEditableIngredientsSynced();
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

  // 4色枠の凡例 ＋ 操作ガイド
  const guideBar = document.createElement("div");
  guideBar.className = "stage2-tag-guide";
  const legendRow = document.createElement("div");
  legendRow.className = "tag-legend-row";

  const gChip = document.createElement("span");
  gChip.className = "ing-inline-tag";
  gChip.textContent = currentLang === "en" ? "Ingredient" : "食材・調味料";
  legendRow.appendChild(gChip);

  const bChip = document.createElement("span");
  bChip.className = "qty-inline-tag";
  bChip.textContent = currentLang === "en" ? "Amount" : "分量";
  legendRow.appendChild(bChip);

  const uLegendChip = document.createElement("span");
  uLegendChip.className = "utensil-inline-tag";
  uLegendChip.textContent = currentLang === "en" ? "Dish / Tool" : "食器・道具";
  legendRow.appendChild(uLegendChip);

  const oChip = document.createElement("span");
  oChip.className = "meta-inline-tag";
  oChip.textContent = currentLang === "en" ? "Time / Heat" : "時間・火加減";
  legendRow.appendChild(oChip);

  const aChip = document.createElement("span");
  aChip.className = "action-inline-tag";
  aChip.textContent = currentLang === "en" ? "Prep / Action" : "切る・動き";
  legendRow.appendChild(aChip);

  guideBar.appendChild(legendRow);
  const guideNote = document.createElement("div");
  guideNote.textContent = currentLang === "en"
    ? "Tap any box to adjust, remove, or edit the line. Select unboxed text to add."
    : "色枠を押すと範囲調整・外す・行の手直し、囲まれていない文字を選択すると足せます。";
  guideBar.appendChild(guideNote);
  blocksHost.appendChild(guideBar);

  const matchers = collectHighlightMatchersForStage2();
  let stepSeq = 0;

  paragraphs.forEach(function (p, pIdx) {
    const isIngBlock = p.kind === "ingredients";
    if (!isIngBlock) stepSeq += 1;
    const displayStepNum = stepSeq;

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
    const kindClass = isIngBlock ? " ingredients-card" : (p.heat !== "none" ? " heat-" + p.heat : "");
    card.className = "para-card" + selClass + kindClass;
    card.addEventListener("click", function () {
      const selObj = window.getSelection ? window.getSelection() : null;
      if (selObj && String(selObj.toString() || "").trim().length > 0) {
        selectedParaIndex = pIdx;
        return;
      }
      activeTagEdit = null;
      pendingSelectAdd = null;
      selectedParaIndex = pIdx;
      renderStage2();
    });

    const topRow = document.createElement("div");
    topRow.className = "para-top-row";
    const idxSpan = document.createElement("span");
    idxSpan.className = "para-index";
    if (isIngBlock) {
      idxSpan.textContent = (currentLang === "en" ? "📋 [Ingredients]" : "📋 【材料】") +
        (pIdx === selectedParaIndex ? ui.selectedSuffix : "");
    } else {
      idxSpan.textContent = (currentLang === "en" ? "🍳 Step #" : "🍳 【作り方】 #") +
        displayStepNum + (pIdx === selectedParaIndex ? ui.selectedSuffix : "");
    }
    topRow.appendChild(idxSpan);

    const badges = document.createElement("div");
    badges.className = "para-meta-badges";

    if (!isIngBlock) {
      const hm = getHeatMeta(p.heat);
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
    }

    const kindBtn = document.createElement("button");
    kindBtn.type = "button";
    kindBtn.className = "kind-switch-btn";
    kindBtn.textContent = isIngBlock
      ? (currentLang === "en" ? "→ Step" : "作り方へ")
      : (currentLang === "en" ? "→ Ingredients" : "材料へ");
    kindBtn.addEventListener("click", function (ev) {
      ev.stopPropagation();
      toggleParagraphKind(pIdx);
    });
    badges.appendChild(kindBtn);

    topRow.appendChild(badges);
    card.appendChild(topRow);

    if (!isIngBlock) {
      const uKeys = UtensilCatalog.filter(function (u) { return (p.utensils[u.id] || 0) > 0; });
      if (uKeys.length > 0) {
        const uRow = document.createElement("div");
        uRow.className = "para-utensils-row";
        const uLbl = document.createElement("span");
        uLbl.className = "para-utensils-label";
        uLbl.textContent = currentLang === "en" ? "Tools" : "道具";
        uRow.appendChild(uLbl);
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
    }

    p.lines.forEach(function (lineText, lIdx) {
      const lineDiv = document.createElement("div");
      const wait = !isIngBlock && isWaitLine(lineText);
      const clean = !isIngBlock && isCleanupLine(lineText);
      const cls = clean ? " cleanup-line" : wait ? " wait-line" : "";
      lineDiv.className = "para-line" + cls;

      if (clean) {
        lineDiv.textContent = "🚰 " + lineText;
      } else {
        if (wait) {
          lineDiv.appendChild(document.createTextNode("💡 "));
        }
        const spans = findAllAnnotationSpansInLine(lineText, matchers, isIngBlock, p.utensils);
        let cursor = 0;
        spans.forEach(function (sp) {
          if (sp.startIdx > cursor) {
            lineDiv.appendChild(document.createTextNode(lineText.slice(cursor, sp.startIdx)));
          }
          const tagSpan = document.createElement("span");
          const isCurrentActive = Boolean(
            activeTagEdit &&
            activeTagEdit.pIdx === pIdx &&
            activeTagEdit.lIdx === lIdx &&
            activeTagEdit.startIdx === sp.startIdx &&
            activeTagEdit.endIdx === sp.endIdx
          );
          const baseClass = sp.spanType === "qty"
            ? "qty-inline-tag"
            : sp.spanType === "utensil"
              ? "utensil-inline-tag"
              : sp.spanType === "meta"
                ? "meta-inline-tag"
                : sp.spanType === "action"
                  ? "action-inline-tag"
                  : "ing-inline-tag";
          tagSpan.className = baseClass + (isCurrentActive ? " active-tag" : "");
          tagSpan.textContent = sp.surfaceWord;
          tagSpan.addEventListener("click", function (ev) {
            ev.stopPropagation();
            selectedParaIndex = pIdx;
            pendingSelectAdd = null;
            editingLineTarget = null;
            if (isCurrentActive) {
              activeTagEdit = null;
            } else {
              activeTagEdit = {
                pIdx: pIdx,
                lIdx: lIdx,
                startIdx: sp.startIdx,
                endIdx: sp.endIdx,
                spanType: sp.spanType,
                surfaceWord: sp.surfaceWord,
                targetBaseName: sp.targetBaseName,
                utensilId: sp.utensilId || ""
              };
            }
            renderStage2();
          });
          lineDiv.appendChild(tagSpan);
          cursor = sp.endIdx;
        });
        if (cursor < lineText.length) {
          lineDiv.appendChild(document.createTextNode(lineText.slice(cursor)));
        }

        const handleSelectionOnLine = function () {
          setTimeout(function () {
            const sel = window.getSelection ? window.getSelection() : null;
            if (!sel || sel.isCollapsed || !sel.anchorNode || !lineDiv.contains(sel.anchorNode)) return;
            const rawSel = String(sel.toString() || "")
              .replace(/^[\s　、。・（）()「」【】]+|[\s　、。・（）()「」【】]+$/g, "")
              .trim();
            if (!rawSel || rawSel.length > MaxInlineSelectChars) return;
            const pos = lineText.indexOf(rawSel);
            if (pos === -1) return;
            selectedParaIndex = pIdx;
            activeTagEdit = null;
            editingLineTarget = null;
            pendingSelectAdd = {
              pIdx: pIdx,
              lIdx: lIdx,
              word: rawSel,
              qty: detectFollowingQtyInLine(lineText, pos + rawSel.length)
            };
            if (sel.removeAllRanges) sel.removeAllRanges();
            renderStage2();
          }, 20);
        };
        lineDiv.addEventListener("mouseup", handleSelectionOnLine);
        lineDiv.addEventListener("touchend", handleSelectionOnLine);
      }

      card.appendChild(lineDiv);

      // 行の直接手直しエディタ（「直す」押下時）
      if (editingLineTarget && editingLineTarget.pIdx === pIdx && editingLineTarget.lIdx === lIdx) {
        const edWrap = document.createElement("div");
        edWrap.className = "inline-line-editor";
        edWrap.addEventListener("click", function (ev) { ev.stopPropagation(); });

        const edInput = document.createElement("input");
        edInput.type = "text";
        edInput.className = "inline-line-input";
        edInput.value = lineText;
        edInput.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter") {
            ev.preventDefault();
            commitInlineLineEdit(pIdx, lIdx, edInput.value);
          }
        });
        edWrap.appendChild(edInput);

        const btnSaveLine = document.createElement("button");
        btnSaveLine.type = "button";
        btnSaveLine.className = "tag-adj-btn primary";
        btnSaveLine.textContent = currentLang === "en" ? "Save" : "保存";
        btnSaveLine.addEventListener("click", function (ev) {
          ev.stopPropagation();
          commitInlineLineEdit(pIdx, lIdx, edInput.value);
        });
        edWrap.appendChild(btnSaveLine);

        const btnCancelLine = document.createElement("button");
        btnCancelLine.type = "button";
        btnCancelLine.className = "tag-adj-btn";
        btnCancelLine.textContent = "×";
        btnCancelLine.addEventListener("click", function (ev) {
          ev.stopPropagation();
          editingLineTarget = null;
          renderStage2();
        });
        edWrap.appendChild(btnCancelLine);

        card.appendChild(edWrap);
      }

      // アクティブな色枠の調整バー
      if (activeTagEdit && activeTagEdit.pIdx === pIdx && activeTagEdit.lIdx === lIdx) {
        const adjBar = document.createElement("div");
        adjBar.className = "tag-adjust-bar";
        adjBar.addEventListener("click", function (ev) { ev.stopPropagation(); });

        const lbl = document.createElement("span");
        lbl.style.fontWeight = "700";
        if (activeTagEdit.spanType === "utensil") {
          const uItem = activeTagEdit.utensilId ? findUtensilCatalogItem(activeTagEdit.utensilId) : null;
          const uLabel = uItem ? utensilName(uItem) : "";
          const uIcon = uItem ? uItem.icon : "🔧";
          const extraNote = uLabel && uLabel.toLowerCase() !== activeTagEdit.surfaceWord.toLowerCase()
            ? (currentLang === "en" ? " (" + uLabel + ")" : "（" + uLabel + "）")
            : "";
          lbl.textContent = currentLang === "en"
            ? (uIcon + "Dish/Tool \"" + activeTagEdit.surfaceWord + "\"" + extraNote + ": ")
            : (uIcon + "食器・道具「" + activeTagEdit.surfaceWord + "」" + extraNote + "：");
        } else {
          const kindPrefix = activeTagEdit.spanType === "qty"
            ? (currentLang === "en" ? "Amount " : "分量")
            : activeTagEdit.spanType === "meta"
              ? (currentLang === "en" ? "Time/Heat " : "時間・火")
              : activeTagEdit.spanType === "action"
                ? (currentLang === "en" ? "Prep/Action " : "切る・動き")
                : (currentLang === "en" ? "Ingredient " : "食材");
          lbl.textContent = kindPrefix + "「" + activeTagEdit.surfaceWord + "」：";
        }
        adjBar.appendChild(lbl);

        if (activeTagEdit.spanType === "ing") {
          const canExpandLeft = activeTagEdit.startIdx > 0 &&
            !TagBoundaryCharRegex.test(lineText.charAt(activeTagEdit.startIdx - 1));
          const canExpandRight = activeTagEdit.endIdx < lineText.length &&
            !TagBoundaryCharRegex.test(lineText.charAt(activeTagEdit.endIdx));

          const btnLeft = document.createElement("button");
          btnLeft.type = "button";
          btnLeft.className = "tag-adj-btn";
          btnLeft.disabled = !canExpandLeft;
          btnLeft.textContent = currentLang === "en" ? "◀ Widen" : "◀ 広げる";
          btnLeft.addEventListener("click", function (ev) {
            ev.stopPropagation();
            if (!canExpandLeft) return;
            const newStart = activeTagEdit.startIdx - 1;
            const newWord = lineText.slice(newStart, activeTagEdit.endIdx);
            applyRenameIngredientTarget(activeTagEdit.targetBaseName, activeTagEdit.surfaceWord, newWord);
            activeTagEdit = {
              pIdx: pIdx,
              lIdx: lIdx,
              startIdx: newStart,
              endIdx: activeTagEdit.endIdx,
              spanType: "ing",
              surfaceWord: newWord,
              targetBaseName: newWord,
              utensilId: ""
            };
            renderStage2();
          });
          adjBar.appendChild(btnLeft);

          const btnRight = document.createElement("button");
          btnRight.type = "button";
          btnRight.className = "tag-adj-btn";
          btnRight.disabled = !canExpandRight;
          btnRight.textContent = currentLang === "en" ? "Widen ▶" : "広げる ▶";
          btnRight.addEventListener("click", function (ev) {
            ev.stopPropagation();
            if (!canExpandRight) return;
            const newEnd = activeTagEdit.endIdx + 1;
            const newWord = lineText.slice(activeTagEdit.startIdx, newEnd);
            applyRenameIngredientTarget(activeTagEdit.targetBaseName, activeTagEdit.surfaceWord, newWord);
            activeTagEdit = {
              pIdx: pIdx,
              lIdx: lIdx,
              startIdx: activeTagEdit.startIdx,
              endIdx: newEnd,
              spanType: "ing",
              surfaceWord: newWord,
              targetBaseName: newWord,
              utensilId: ""
            };
            renderStage2();
          });
          adjBar.appendChild(btnRight);
        }

        if (activeTagEdit.spanType === "utensil" && activeTagEdit.utensilId && !((p.utensils[activeTagEdit.utensilId] || 0) > 0)) {
          const uItemForAdd = findUtensilCatalogItem(activeTagEdit.utensilId);
          if (uItemForAdd) {
            const btnAddUtensilInline = document.createElement("button");
            btnAddUtensilInline.type = "button";
            btnAddUtensilInline.className = "tag-adj-btn primary";
            btnAddUtensilInline.textContent = currentLang === "en" ? "Add" : "足す";
            btnAddUtensilInline.addEventListener("click", function (ev) {
              ev.stopPropagation();
              p.utensils[activeTagEdit.utensilId] = uItemForAdd.perPerson ? baseServings : 1;
              activeTagEdit = null;
              renderStage2();
            });
            adjBar.appendChild(btnAddUtensilInline);
          }
        }

        const btnEditLine = document.createElement("button");
        btnEditLine.type = "button";
        btnEditLine.className = "tag-adj-btn primary";
        btnEditLine.textContent = currentLang === "en" ? "Edit" : "直す";
        btnEditLine.addEventListener("click", function (ev) {
          ev.stopPropagation();
          editingLineTarget = { pIdx: pIdx, lIdx: lIdx };
          activeTagEdit = null;
          renderStage2();
        });
        adjBar.appendChild(btnEditLine);

        if (activeTagEdit.spanType === "ing") {
          const btnRemove = document.createElement("button");
          btnRemove.type = "button";
          btnRemove.className = "tag-adj-btn danger";
          btnRemove.textContent = currentLang === "en" ? "Remove" : "外す";
          btnRemove.addEventListener("click", function (ev) {
            ev.stopPropagation();
            applyExcludeIngredientTarget(activeTagEdit.targetBaseName, activeTagEdit.surfaceWord);
            activeTagEdit = null;
            renderStage2();
          });
          adjBar.appendChild(btnRemove);
        } else if (activeTagEdit.spanType === "utensil" && activeTagEdit.utensilId && (p.utensils[activeTagEdit.utensilId] || 0) > 0) {
          const btnRemoveUtensil = document.createElement("button");
          btnRemoveUtensil.type = "button";
          btnRemoveUtensil.className = "tag-adj-btn danger";
          btnRemoveUtensil.textContent = currentLang === "en" ? "Remove" : "外す";
          btnRemoveUtensil.addEventListener("click", function (ev) {
            ev.stopPropagation();
            p.utensils[activeTagEdit.utensilId] = 0;
            activeTagEdit = null;
            renderStage2();
          });
          adjBar.appendChild(btnRemoveUtensil);
        }

        const btnClose = document.createElement("button");
        btnClose.type = "button";
        btnClose.className = "tag-adj-btn";
        btnClose.textContent = "×";
        btnClose.addEventListener("click", function (ev) {
          ev.stopPropagation();
          activeTagEdit = null;
          renderStage2();
        });
        adjBar.appendChild(btnClose);

        card.appendChild(adjBar);
      }

      // 文字選択時の追加・行編集バー
      if (pendingSelectAdd && pendingSelectAdd.pIdx === pIdx && pendingSelectAdd.lIdx === lIdx) {
        const addBar = document.createElement("div");
        addBar.className = "tag-adjust-bar";
        addBar.addEventListener("click", function (ev) { ev.stopPropagation(); });

        const matchedUtensilId = !isIngBlock ? detectUtensilIdFromPhrase(pendingSelectAdd.word) : "";
        const matchedUtensilItem = matchedUtensilId ? findUtensilCatalogItem(matchedUtensilId) : null;
        const canAddAsUtensil = Boolean(matchedUtensilItem && !(p.utensils[matchedUtensilId] > 0));

        const addLbl = document.createElement("span");
        addLbl.style.fontWeight = "700";
        if (canAddAsUtensil) {
          addLbl.textContent = currentLang === "en"
            ? (matchedUtensilItem.icon + "Dish/Tool \"" + pendingSelectAdd.word + "\": ")
            : (matchedUtensilItem.icon + "食器・道具「" + pendingSelectAdd.word + "」：");
        } else {
          addLbl.textContent = "「" + pendingSelectAdd.word + "」：";
        }
        addBar.appendChild(addLbl);

        if (canAddAsUtensil) {
          const btnAddUtensil = document.createElement("button");
          btnAddUtensil.type = "button";
          btnAddUtensil.className = "tag-adj-btn primary";
          btnAddUtensil.textContent = currentLang === "en" ? "Add" : "足す";
          btnAddUtensil.addEventListener("click", function (ev) {
            ev.stopPropagation();
            p.utensils[matchedUtensilId] = matchedUtensilItem.perPerson ? baseServings : 1;
            pendingSelectAdd = null;
            renderStage2();
          });
          addBar.appendChild(btnAddUtensil);
        } else {
          const alreadyExists = editableIngredients.some(function (it) {
            return it.baseName === pendingSelectAdd.word;
          });
          if (!alreadyExists) {
            const btnAddWord = document.createElement("button");
            btnAddWord.type = "button";
            btnAddWord.className = "tag-adj-btn primary";
            btnAddWord.textContent = currentLang === "en" ? "Add" : "足す";
            btnAddWord.addEventListener("click", function (ev) {
              ev.stopPropagation();
              const w = pendingSelectAdd.word;
              const q = pendingSelectAdd.qty || "";
              if (typeof rememberUserIngredientWord === "function") {
                rememberUserIngredientWord(w);
              }
              delete manualExcludedIngNames[w];
              manualAddedIngList.push({ baseName: w, baseQty: q, stepNum: isIngBlock ? 0 : displayStepNum });
              insertIngredientGrouped(editableIngredients, {
                baseName: w,
                parts: [{ stepNum: isIngBlock ? 0 : displayStepNum, partStr: "", baseQty: q, prepText: "", keepPrepWithQty: false }]
              });
              pendingSelectAdd = null;
              renderStage2();
            });
            addBar.appendChild(btnAddWord);
          }
        }

        const btnEditFromSel = document.createElement("button");
        btnEditFromSel.type = "button";
        btnEditFromSel.className = "tag-adj-btn";
        btnEditFromSel.textContent = currentLang === "en" ? "Edit" : "直す";
        btnEditFromSel.addEventListener("click", function (ev) {
          ev.stopPropagation();
          editingLineTarget = { pIdx: pIdx, lIdx: lIdx };
          pendingSelectAdd = null;
          renderStage2();
        });
        addBar.appendChild(btnEditFromSel);

        const btnCancelAdd = document.createElement("button");
        btnCancelAdd.type = "button";
        btnCancelAdd.className = "tag-adj-btn";
        btnCancelAdd.textContent = "×";
        btnCancelAdd.addEventListener("click", function (ev) {
          ev.stopPropagation();
          pendingSelectAdd = null;
          renderStage2();
        });
        addBar.appendChild(btnCancelAdd);

        card.appendChild(addBar);
      }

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
  const isIngSelected = Boolean(sel && sel.kind === "ingredients");

  let selStepNum = 1;
  if (!isIngSelected) {
    let seq = 0;
    for (let i = 0; i <= selectedParaIndex && i < paragraphs.length; i++) {
      if (paragraphs[i] && paragraphs[i].kind !== "ingredients") seq += 1;
    }
    selStepNum = Math.max(1, seq);
  }
  document.getElementById("dockTargetText").textContent = isIngSelected
    ? (currentLang === "en"
      ? "📋 [Ingredients] selected (tap a Step card below to stamp tools/time)"
      : "📋 【材料】を選択中（道具・火加減・時間を入れるには下の【作り方】カードを押してください）")
    : (currentLang === "en"
      ? ("🍳 Stamp Step #" + selStepNum)
      : ("🍳 【作り方】 #" + selStepNum + " に貼る"));

  const uHost = document.getElementById("dockUtensils");
  uHost.innerHTML = "";
  UtensilCatalog.forEach(function (u) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "stamp-btn";
    btn.disabled = isIngSelected;
    btn.textContent = "＋" + u.icon + utensilName(u);
    btn.addEventListener("click", function () {
      if (!sel || isIngSelected) return;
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
    btn.disabled = isIngSelected;
    btn.className = "stamp-btn" + (!isIngSelected && sel && sel.heat === hc.key ? " active" : "");
    btn.textContent = currentLang === "en" ? hc.en : hc.ja;
    btn.addEventListener("click", function () {
      if (!sel || isIngSelected) return;
      sel.heat = hc.key;
      renderStage2();
    });
    htHost.appendChild(btn);
  });

  TimeChoicesSec.forEach(function (tc) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.disabled = isIngSelected;
    btn.className = "stamp-btn" + (!isIngSelected && sel && sel.durationSec === tc.sec ? " active" : "");
    btn.textContent = currentLang === "en" ? tc.en : tc.ja;
    btn.addEventListener("click", function () {
      if (!sel || isIngSelected) return;
      sel.durationSec = tc.sec;
      renderStage2();
    });
    htHost.appendChild(btn);
  });

  const clHost = document.getElementById("dockCleanup");
  clHost.innerHTML = "";
  if (!isIngSelected) {
    const currentCleanLine = sel
      ? (sel.lines.filter(function (l) { return isCleanupLine(l); })[0] || "")
      : "";
    const sheetCatalogItem = findUtensilCatalogItem("sheet");
    const sheetSkipToken = sheetCatalogItem ? (sheetCatalogItem.icon + utensilName(sheetCatalogItem)) : "";
    const candidates = collectCleanupCandidates(selectedParaIndex).filter(function (token) {
      return !sheetSkipToken || token !== sheetSkipToken;
    });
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
}

function insertSectionHeadingAtCursor(isIngredients) {
  const box = document.getElementById("draftBox");
  if (!box) return;
  pushHistory(box.value);
  const tag = isIngredients
    ? (currentLang === "en" ? "[Ingredients]\n- " : "【材料】\n・")
    : (currentLang === "en" ? "[Instructions]\n" : "【作り方】\n");
  const cur = box.value;
  let pos = typeof lastDraftCaret.start === "number" ? lastDraftCaret.start : cur.length;
  pos = Math.max(0, Math.min(pos, cur.length));
  const before = cur.slice(0, pos);
  const after = cur.slice(pos);
  const prefixBreak = before.length === 0 ? "" : (before.endsWith("\n\n") ? "" : (before.endsWith("\n") ? "\n" : "\n\n"));
  const nextVal = before + prefixBreak + tag + after;
  const nextPos = before.length + prefixBreak.length + tag.length;
  box.value = nextVal;
  lastDraftCaret = { start: nextPos, end: nextPos };
  box.focus();
  if (typeof box.setSelectionRange === "function") {
    box.setSelectionRange(nextPos, nextPos);
  }
}

function syncSectionTagButtonLabels() {
  const mBtn = document.getElementById("btnInsertMaterialsTag");
  const sBtn = document.getElementById("btnInsertStepsTag");
  if (mBtn) mBtn.textContent = currentLang === "en" ? "+ [Ingredients]" : "＋【材料】";
  if (sBtn) sBtn.textContent = currentLang === "en" ? "+ [Instructions]" : "＋【作り方】";
}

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

  const mTagBtn = document.getElementById("btnInsertMaterialsTag");
  if (mTagBtn) {
    mTagBtn.addEventListener("click", function () { insertSectionHeadingAtCursor(true); });
  }
  const sTagBtn = document.getElementById("btnInsertStepsTag");
  if (sTagBtn) {
    sTagBtn.addEventListener("click", function () { insertSectionHeadingAtCursor(false); });
  }

  const langJaBtn = document.getElementById("langJa");
  const langEnBtn = document.getElementById("langEn");
  if (langJaBtn) langJaBtn.addEventListener("click", syncSectionTagButtonLabels);
  if (langEnBtn) langEnBtn.addEventListener("click", syncSectionTagButtonLabels);
  syncSectionTagButtonLabels();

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
