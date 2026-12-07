/* Family Recipe Note — 人数換算・段落モデル同期・自由文スマート自動分解エンジン */
"use strict";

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
      const prevBase = baseServings;
      baseServings = n;
      targetServings = n;
      if (prevBase !== n && Array.isArray(paragraphs)) {
        paragraphs.forEach(function (p) {
          if (!p || p.kind === "ingredients" || !p.utensils) return;
          UtensilCatalog.forEach(function (u) {
            if (u.perPerson && p.utensils[u.id] === prevBase) {
              p.utensils[u.id] = n;
            }
          });
        });
      }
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
const MaxImplicitIngLineLength = 52;
const MaxImplicitEnIngLineLength = 96;
const HalfMinuteFraction = 0.5;
const HoursToSeconds = 3600;
const IngredientHeadingRegex = /^(?:[【［\[<＜〈《■◆●★*#\-=＝\s]*)(?:材料|食材|用意するもの|ingredients?)(?:[\s（(].*?)?[】］\]>＞〉》:：=\s]*$/i;
const StepHeadingRegex = /^(?:[【［\[<＜〈《■◆●★*#\-=＝※\s]*)(?:(?:[^\n]{1,12}の)?(?:作り方|つくり方|手順|調理手順)(?:ポイント)?|下準備|準備|レシピ|directions?|instructions?|method|steps?|preparation|prep)(?:[\s（(].*?)?[】］\]>＞〉》:：=\s]*$/i;
const StepNumberPrefixRegex = /^(?:step\s*[0-9]{1,2}[:.)．\s]+|[0-9]{1,2}\s*[.)．、]\s*|[①②③④⑤⑥⑦⑧⑨⑩⑪⑫]\s*|[（(][0-9]{1,2}[)）]\s*)/i;
const StepVerbSentenceRegex = /(?:[。！？]$|(?:切って|混ぜて|炒めて|焼いて|煮て|茹でて|ゆでて|熱し|沸かし|入れて|加えて|もみ込|チン|冷やし|盛り付|回し入れ)|を(?:切る|混ぜる|炒める|焼く|煮る|入れる|加える))/;

function isLikelyStandaloneMaterialLine(line, alreadyInImplicitIngList) {
  const t = String(line || "").trim();
  if (!t) return false;
  const isAscii = /^[a-zA-Z*\-\s0-9]/.test(t) && /[a-zA-Z]{3,}/.test(t);
  const maxLen = isAscii ? MaxImplicitEnIngLineLength : MaxImplicitIngLineLength;
  if (t.length > maxLen) return false;
  if (StepNumberPrefixRegex.test(t) || StepVerbSentenceRegex.test(t)) return false;
  if (typeof GroupHeaderOnlyLineRegex !== "undefined" && GroupHeaderOnlyLineRegex.test(t)) return true;

  const stripped = typeof stripLeadingItemMarkers === "function" ? stripLeadingItemMarkers(t) : t;
  const noParen = stripped.replace(/[（(][^）)]*[）)]/g, " ").replace(/\s+/g, " ").trim();
  const qtyTailRe = new RegExp("[:：…・\\s　](?:各\\s*)?(?:約\\s*)?(?:" + HeaderFullQtyPatternSrc + ")\\s*$", "i");
  if (qtyTailRe.test(noParen)) return true;
  if (EnLeadingQtyRegex.test(noParen) || EnPackagedCanRegex.test(stripped) || EnBareCountItemRegex.test(noParen)) return true;
  if (/^[a-zA-Z\u00C0-\u024F][a-zA-Z\u00C0-\u024F\s,'-]+?[,\s]+(?:to\s+taste|as\s+needed|for\s+serving|for\s+garnish|for\s+the\s+[a-z]+)\s*$/i.test(noParen)) {
    return true;
  }
  // 既に材料箇条書きが連続している最中の「・水溶き片栗粉（片栗粉 大さじ1＋水 大さじ2）」や「［下味］料理酒 大さじ1、...」を保持
  if (alreadyInImplicitIngList && (new RegExp(HeaderFullQtyPatternSrc).test(t) || /^[・●\-*]/.test(t))) {
    return true;
  }
  return false;
}

function detectServingsFromText(line) {
  const jaMatch = line.match(/(?:約)?\s*([1-6])\s*(?:[〜~\-][1-6]\s*)?(?:人前|人分|食分)/);
  if (jaMatch) return Number(jaMatch[1]);
  const jaShortParen = line.match(/[（(]\s*(?:約)?\s*([1-6])\s*人\s*[)）]/);
  if (jaShortParen) return Number(jaShortParen[1]);
  const enMatch = line.match(/(?:serves|servings?\s*:?|yield\s*:?|makes\s*(?:about\s*)?)\s*([1-6])\b|\b([1-6])\s*(?:servings?|srv|meal\s+prep|lunchboxes?)\b/i);
  if (enMatch) return Number(enMatch[1] || enMatch[2]);
  return 0;
}

function isPadTokenizedText(raw) {
  const lines = raw.split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
  if (lines.some(function (l) {
    return IngredientHeadingRegex.test(l) ||
      StepHeadingRegex.test(l) ||
      StepNumberPrefixRegex.test(l) ||
      /^[■◆●★*#【［\[<＜〈《]/.test(l) ||
      /[（(][^）)]*(?:人分|人前|食分|serves)/i.test(l);
  })) {
    return false;
  }
  const fullSpaceLines = lines.filter(function (l) { return l.indexOf("　") !== -1 || /[A-Za-z0-9]\s{2,}[A-Za-z0-9]/.test(l); }).length;
  return fullSpaceLines >= 2 && !lines.some(function (l) { return /[。]$/.test(l); });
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

  if (/まな板|包丁|一口大に切る|薄切り|みじん切り|千切り|小口切り|くし切り|乱切り|いちょう切り|半月切り|輪切り|ざく切り|削ぎ切り|そぎ切り|角切り|短冊切り|ささがき|さいの目切り|\b(?:carving knife|cutting board|chopping board|knife|chop|dice|mince|thinly slice|slice into|julienne)\b/i.test(joined)) markSingle("knife");
  if (/フライパン|卵焼き器|玉子焼き器|中華鍋|\bskillet\b|\bfrying pan\b|\bwok\b|\bgriddle\b/i.test(joined)) markSingle("frypan");
  if (/電気圧力鍋|炊飯器|内釜|内鍋|ホットクック|\b(?:instant pot|slow cooker|rice cooker)\b/i.test(joined)) markSingle("cooker");
  const joinedWithoutElecPot = joined.replace(/電気圧力鍋/g, "");
  if (/(?:^|[^a-zA-Z])(?:小鍋|大鍋|深鍋|土鍋|圧力鍋|別鍋|せいろ|蒸し器|鍋(?!底|肌))|\b(?:saucepan|pot|dutch oven|bamboo steamer)\b/i.test(joinedWithoutElecPot)) markSingle("pot");
  if (/蓋|ふた|フタ|\blid\b|\bcover\b/i.test(joined)) markSingle("lid");
  if (/ザル|ざる|粉ふるい|裏ごし器|茶こし|\bcolander\b|\bstrainer\b|\bsieve\b/i.test(joined)) markSingle("zaru");
  if (/キッチンペーパー|クッキングシート|オーブンシート|アルミホイル|だしパック|ペーパーで|ラップ|ホイル|\b(?:paper towels?|plastic wrap|parchment paper|aluminum foil|foil)\b/i.test(joined)) markSingle("sheet");
  if (/すりおろ|おろし金|おろし器|大根おろし|すり鉢|\bgrate|\bgrater\b|\bmortar\b/i.test(joined)) markSingle("oroshi");
  if (/皮をむ|ピーラー|\bpeel|\bpeeler\b/i.test(joined)) markSingle("peeler");
  if (/キッチンバサミ|キッチンばさみ|ハサミ|\bshears\b|\bscissors\b/i.test(joined)) markSingle("scissors");
  if (/天板|耐熱皿|耐熱容器|グラタン皿|パウンド型|ケーキ型|マフィン型|タルト型|シフォン型|セルクル|\bsheet pan\b|\bbaking sheet\b|\broasting pan\b|\bbaking dish\b|\bspringform\b|\bmuffin tin\b|\bloaf pan\b/i.test(joined)) markSingle("tenpan");
  if (/トースター|オーブン|グリル|ホームベーカリー|\boven\b|\btoaster\b|\broast\b|\bbake\b|\bbroil\b/i.test(joined)) markSingle("toaster");
  if (/電子レンジ|(?<!オ)レンジ|レンチン|[567]00\s*W|\bmicrowave\b/i.test(joined)) markSingle("microwave");
  if (/計量カップ|計量スプーン|\bmeasuring (?:cups?|spoons?)\b/i.test(joined)) markSingle("measure");
  if (/お玉|おたま|レードル|\b(?:ladle|basting spoon)\b/i.test(joined)) markSingle("otama");
  if (/木べら|木ベラ|ゴムべら|ゴムベラ|スパチュラ|(?<![ァ-ヴー])ヘラ(?![ァ-ヴー])|めん棒|スケッパー|刷毛|\b(?:spatula|wooden spoon|rolling pin)\b/i.test(joined)) markSingle("hera");
  if (/泡立て器|ハンドミキサー|ハンドブレンダー|ブレンダー|ミキサー|フードプロセッサー|\b(?:whisk|stand mixer|hand mixer|immersion blender|blender|food processor)\b/i.test(joined)) markSingle("whisk");
  if (/トング|\btongs\b/i.test(joined)) markSingle("tongs");
  if (/菜箸|\bchopsticks\b/i.test(joined)) markSingle("hashi");

  if (/ボウル|\bbowl\b/i.test(joined) && !/\brice bowl\b|\bsmall bowl\b/i.test(joined)) utensils.bowl = 1;
  if (/バット|ポリ袋|アイラップ|保存袋|ジッパー付き保存袋|ジッパー袋|フリーザーバッグ|\b(?:zip-top|ziploc|tray)\b/i.test(joined)) utensils.bat = 1;
  if (/保存容器|ホーロー容器|タッパー|製氷皿|フリージングトレー|おかずカップ|アルミカップ|\b(?:airtight|meal prep container|ice cube tray)/i.test(joined)) utensils.container = 1;
  if (/小鉢|中鉢|\bsmall bowl\b/i.test(joined)) utensils.kobachi = 1;
  if (/小皿|ココット/i.test(joined)) utensils.kozara = 1;
  if (/中皿|\bmedium plate\b/i.test(joined)) utensils.chuzara = 1;

  if (/丼|\brice bowl\b/i.test(joined)) {
    if (!seenSingleUtensils.donburi) {
      seenSingleUtensils.donburi = true;
      utensils.donburi = baseServings;
    }
  } else if (/大皿|盛皿|皿に盛|器に盛|お皿へ|盛り付け|皿に敷|\b(?:serving plate|platter|transfer to a plate|garnish and serve|serve)\b/i.test(joined)) {
    if (!seenSingleUtensils.sara) {
      seenSingleUtensils.sara = true;
      utensils.sara = baseServings;
    }
  }

  // 時間抽出（「4等分」「2人分」「半分」「1分短く」を除外し、「1分半」「2分半」「4 to 5 minutes」に対応）
  let durationSec = 0;
  const timeRe = /(?:約|about\s*)?([0-9]+(?:\.[0-9]+)?)(?:\s*(?:[〜~\-–]|to)\s*([0-9]+(?:\.[0-9]+)?))?\s*(時間|分(?!前|短)|秒|hours?|hrs?|minutes?|mins?|seconds?|secs?)(半)?(?![a-zA-Z])/gi;
  let tm;
  while ((tm = timeRe.exec(joined)) !== null) {
    const idx = tm.index;
    const prevChar = idx > 0 ? joined[idx - 1] : "";
    if (prevChar === "等" || prevChar === "人" || prevChar === "半") continue;
    const n1 = parseFloat(tm[1]);
    const n2 = tm[2] ? parseFloat(tm[2]) : n1;
    let avg = (n1 + n2) / 2;
    if (tm[4] === "半") avg += HalfMinuteFraction;
    const unit = tm[3].toLowerCase();
    if (unit === "時間" || /^h/.test(unit)) durationSec += Math.round(avg * HoursToSeconds);
    else if (unit === "分" || /^m/.test(unit)) durationSec += Math.round(avg * SecondsPerMinute);
    else durationSec += Math.round(avg);
  }

  // 火の監視度合い推定
  let heat = "none";
  if (/強火|炒め|焼き色|こんがり|焦が|とろみ|絡め|からめ|半熟|揚げ|\bhigh heat\b|\bmedium-high\b|\bsear\b|\bstir-fry\b|\bsaut[eé]\b|\bbaste\b|\bgolden brown\b/i.test(joined)) {
    heat = "watch";
  } else if (/弱火|中火|とろ火|煮込|煮る|煮立|茹で|ゆで|蒸し|沸か|オーブン|トースター|レンジ|レンチン|[567]00\s*W|\bsimmer\b|\bboil\b|\broast\b|\bbake\b|\bsteam\b|\bmicrowave\b|\boven\b|\bmedium heat\b|\blow heat\b/i.test(joined)) {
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
    paragraphs = [{ kind: "step", lines: ["—"], heat: "none", durationSec: 0, utensils: {} }];
    selectedParaIndex = 0;
    lastSyncedRawText = raw;
    return;
  }

  const hasExplicitSectionTag = raw.split("\n").some(function (ln) {
    const t = ln.trim();
    return IngredientHeadingRegex.test(t) || StepHeadingRegex.test(t);
  });

  // 自由文（貼り付けレシピ文・見出しタグ付きレシピ文）の解析（【材料】を切り取って消さず kind:"ingredients" ブロックとして保持する）
  if (!activePresetKey && (hasExplicitSectionTag || !isPadTokenizedText(raw))) {
    const rawLines = raw.split("\n");
    const headerIngLines = [];
    const stepRawLines = [];
    let mode = "auto";
    let detectedSrv = 0;
    let nonEmptySeen = 0;

    for (let i = 0; i < rawLines.length; i++) {
      const trimmed = rawLines[i].trim();
      if (!trimmed) {
        if (mode === "ing" || (mode === "auto" && stepRawLines.length === 0)) {
          // 材料ブロック内のグループ間空行は維持せず次の行で継続判定する
        } else if (stepRawLines.length > 0 && stepRawLines[stepRawLines.length - 1] !== "__PARA_BREAK__") {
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

      // 英語の "Servings: 4" / "Makes 4 servings" 単体メタ行、または明示的な【材料】見出しより前に置かれた1行紹介リード文は手順に混ぜずスキップ
      if (nonEmptySeen <= 2 && /^(?:servings?|serves|yield|makes)\b/i.test(trimmed) && trimmed.length <= MaxImplicitEnIngLineLength) {
        continue;
      }
      const hasExplicitIngTag = rawLines.some(function (ln) { return IngredientHeadingRegex.test(ln.trim()); });
      if (hasExplicitIngTag && mode === "auto" && nonEmptySeen === 1 && /[。.]$/.test(trimmed)) {
        continue;
      }

      // 先頭行が短い料理名見出し（例：「肉じゃが（4人分）」「豚キムチチャーハン(2人)」）の場合はタイトル欄へ反映する
      if (
        nonEmptySeen === 1 &&
        trimmed.length <= MaxCandidateTitleLength &&
        !/[。.!?]$/.test(trimmed) &&
        !StepNumberPrefixRegex.test(trimmed) &&
        !isLikelyStandaloneMaterialLine(trimmed, false) &&
        rawLines.length >= 3
      ) {
        const cleanedTitle = trimmed
          .replace(/^[【［\[<＜〈《■◆●★*#\-\s]+|[】］\]>＞〉》\s]+$/g, "")
          .replace(/[（(][^）)]*(?:人前|人分|食分|[1-6]\s*人|serves|servings?|srv)[^）)]*[）)]/gi, "")
          .replace(/\s*(?:[1-6]\s*(?:人前|人分|食分)|serves\s*[1-6]).*$/i, "")
          .replace(/[・:：\-－\s（(]+$/, "")
          .trim();
        if (cleanedTitle && !recipeTitle.trim()) {
          recipeTitle = cleanedTitle;
          const titleIn = document.getElementById("recipeTitleInput");
          if (titleIn) titleIn.value = recipeTitle;
        }
        continue;
      }

      if (mode === "ing") {
        // 【作り方】見出しが省略されて急に「1. 玉ねぎを切る。」や「①ちくわは…」が始まった場合は手順へ切り替える
        if (StepNumberPrefixRegex.test(trimmed) || /^※/.test(trimmed) || (trimmed.length > 24 && /[。]$/.test(trimmed))) {
          mode = "step";
          stepRawLines.push(trimmed);
        } else {
          headerIngLines.push(trimmed);
        }
      } else if (mode === "auto" && stepRawLines.length === 0 && isLikelyStandaloneMaterialLine(trimmed, headerIngLines.length > 0)) {
        headerIngLines.push(trimmed);
      } else {
        mode = "step";
        stepRawLines.push(trimmed);
      }
    }

    if (detectedSrv >= 1 && detectedSrv <= 6 && forceRebuild) {
      baseServings = detectedSrv;
      targetServings = detectedSrv;
      renderServingsBars();
    }

    importedHeaderIngredients = [];
    const nextParagraphs = [];

    if (headerIngLines.length > 0) {
      nextParagraphs.push({
        kind: "ingredients",
        lines: headerIngLines,
        heat: "none",
        durationSec: 0,
        utensils: {}
      });
    }

    const prevStepParas = paragraphs.filter(function (p) { return p.kind !== "ingredients"; });
    const freeBlocks = splitFreeformStepsIntoBlocks(stepRawLines);
    const seenSingle = {};
    freeBlocks.forEach(function (lines, idx) {
      const prev = (!forceRebuild && prevStepParas[idx]) ? prevStepParas[idx] : null;
      const inferred = inferBlockMetadataFromLines(lines, seenSingle);
      const hasPrevUtensils = prev && Object.keys(prev.utensils || {}).some(function (k) { return prev.utensils[k] > 0; });
      nextParagraphs.push({
        kind: "step",
        lines: lines,
        heat: (prev && prev.heat !== "none") ? prev.heat : inferred.heat,
        durationSec: (prev && prev.durationSec > 0) ? prev.durationSec : inferred.durationSec,
        utensils: hasPrevUtensils ? prev.utensils : inferred.utensils
      });
    });

    if (nextParagraphs.length > 0) {
      paragraphs = nextParagraphs;
      selectedParaIndex = Math.min(selectedParaIndex, paragraphs.length - 1);
      const formattedText = serializeParagraphsToRawText();
      box.value = formattedText;
      lastSyncedRawText = formattedText;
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
    paragraphs = [{ kind: "step", lines: ["—"], heat: "none", durationSec: 0, utensils: {} }];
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
      kind: (prev && prev.kind) ? prev.kind : "step",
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
  const hasIng = paragraphs.some(function (p) { return p.kind === "ingredients"; });
  const ingHeading = currentLang === "en" ? "[Ingredients]" : "【材料】";
  const stepHeading = currentLang === "en" ? "[Instructions]" : "【作り方】";
  const blocksOut = [];
  let prevKind = "";

  paragraphs.forEach(function (p) {
    const k = p.kind === "ingredients" ? "ingredients" : "step";
    const body = p.lines.join("\n");
    if (hasIng && k === "ingredients" && prevKind !== "ingredients") {
      blocksOut.push(ingHeading + "\n" + body);
    } else if (hasIng && k === "step" && prevKind === "ingredients") {
      blocksOut.push(stepHeading + "\n" + body);
    } else {
      blocksOut.push(body);
    }
    prevKind = k;
  });

  return blocksOut.join("\n\n");
}

function writeBackParagraphsToText() {
  const text = serializeParagraphsToRawText();
  document.getElementById("draftBox").value = text;
  lastSyncedRawText = text;
}

function toggleParagraphKind(paraIdx) {
  const target = paragraphs[paraIdx];
  if (!target) return;
  if (target.kind === "ingredients") {
    const inferred = inferBlockMetadataFromLines(target.lines, {});
    target.kind = "step";
    target.heat = inferred.heat;
    target.durationSec = inferred.durationSec;
    target.utensils = inferred.utensils;
  } else {
    target.kind = "ingredients";
    target.heat = "none";
    target.durationSec = 0;
    target.utensils = {};
  }
  writeBackParagraphsToText();
  rebuildEditableIngredientsFromText();
  renderStage2();
}

function refreshSingleParagraphMetadata(paraObj) {
  if (!paraObj || paraObj.kind === "ingredients") return;
  const inferred = inferBlockMetadataFromLines(paraObj.lines, {});
  paraObj.durationSec = inferred.durationSec;
  paraObj.heat = inferred.heat;
  Object.keys(inferred.utensils).forEach(function (uid) {
    if (!paraObj.utensils[uid]) {
      paraObj.utensils[uid] = inferred.utensils[uid];
    }
  });
}

function computeTotalUtensils(applyTargetScale) {
  const totals = {};
  paragraphs.forEach(function (p) {
    if (p.kind === "ingredients") return;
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
    if (p.kind === "ingredients") return;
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
  refreshSingleParagraphMetadata(target);

  const newPara = {
    kind: target.kind || "step",
    lines: secondLines,
    heat: "none",
    durationSec: 0,
    utensils: {}
  };
  refreshSingleParagraphMetadata(newPara);

  paragraphs.splice(paraIdx + 1, 0, newPara);
  selectedParaIndex = paraIdx + 1;
  writeBackParagraphsToText();
  rebuildEditableIngredientsFromText();
  renderStage2();
}

function mergeWithPrevious(paraIdx) {
  if (paraIdx <= 0 || paraIdx >= paragraphs.length) return;
  const prev = paragraphs[paraIdx - 1];
  const cur = paragraphs[paraIdx];
  prev.lines = prev.lines.concat(cur.lines);

  if (prev.kind !== "ingredients") {
    Object.keys(cur.utensils).forEach(function (uid) {
      prev.utensils[uid] = (prev.utensils[uid] || 0) + (cur.utensils[uid] || 0);
    });
    if (prev.heat === "none" && cur.heat !== "none") prev.heat = cur.heat;
    prev.durationSec = (Number(prev.durationSec) || 0) + (Number(cur.durationSec) || 0);
  }

  paragraphs.splice(paraIdx, 1);
  selectedParaIndex = paraIdx - 1;
  writeBackParagraphsToText();
  rebuildEditableIngredientsFromText();
  renderStage2();
}

function collectCleanupCandidates(upToIdx) {
  const ui = dict().ui;
  const candidates = [ui.knifeBoardToken];
  const seen = {};
  seen[ui.knifeBoardToken] = true;
  const excludeIds = { frypan: true, pot: true, cooker: true, lid: true, donburi: true, sara: true, container: true, toaster: true, microwave: true };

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
