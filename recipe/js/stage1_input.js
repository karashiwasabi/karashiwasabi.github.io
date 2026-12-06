/* Family Recipe Note — 2連ドラム・言語UI・Stage 1 早打ち＆カーソル位置挿入 */
"use strict";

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
  const baseSrvLbl = document.getElementById("lblBaseServings");
  if (baseSrvLbl) baseSrvLbl.textContent = ui.baseServings;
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
  if (typeof syncSectionTagButtonLabels === "function") {
    syncSectionTagButtonLabels();
  }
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

// ===== Stage 1: 2段階バトンタッチ入力（カーソル位置挿入・選択置換対応） =====
let lastDraftCaret = { start: null, end: null };

function saveDraftCaretFromBox() {
  const box = document.getElementById("draftBox");
  if (!box) return;
  if (typeof box.selectionStart === "number" && typeof box.selectionEnd === "number") {
    lastDraftCaret.start = box.selectionStart;
    lastDraftCaret.end = box.selectionEnd;
  }
}

function pushHistory(val) {
  historyStack.push(val);
  if (historyStack.length > MaxHistoryCount) historyStack.shift();
}

function insertTextToken(token) {
  const box = document.getElementById("draftBox");
  const cur = box.value;
  pushHistory(cur);

  const hasFocusedSel = document.activeElement === box && typeof box.selectionStart === "number";
  const rawStart = hasFocusedSel
    ? box.selectionStart
    : (typeof lastDraftCaret.start === "number" ? Math.min(lastDraftCaret.start, cur.length) : cur.length);
  const rawEnd = hasFocusedSel
    ? box.selectionEnd
    : (typeof lastDraftCaret.end === "number" ? Math.min(lastDraftCaret.end, cur.length) : rawStart);

  const start = Math.max(0, Math.min(rawStart, rawEnd));
  const end = Math.max(start, Math.max(rawStart, rawEnd));
  const spacer = currentLang === "en" ? "  " : "　";

  // 文字を選択中（例：「しょうゆ」を選択中）にボタンを押した場合は、その選択範囲を直接置き換える
  if (start < end) {
    const beforeSel = cur.slice(0, start);
    const afterSel = cur.slice(end);
    box.value = beforeSel + token + afterSel;
    const newCaret = start + token.length;
    lastDraftCaret.start = newCaret;
    lastDraftCaret.end = newCaret;
    try { box.setSelectionRange(newCaret, newCaret); } catch (_e) {}
    return;
  }

  const before = cur.slice(0, start);
  const after = cur.slice(end);
  const usePadSpacer = after.length === 0 || isPadTokenizedText(cur);
  const leftSep = (!usePadSpacer || before.length === 0 || /[\n\s　、。（(「『]$/.test(before)) ? "" : spacer;
  const rightSep = (!usePadSpacer || after.length === 0 || /^[\n\s　、。）)」』]/.test(after)) ? "" : spacer;

  const inserted = leftSep + token;
  box.value = before + inserted + rightSep + after;
  const nextPos = before.length + inserted.length;
  lastDraftCaret.start = nextPos;
  lastDraftCaret.end = nextPos;
  try { box.setSelectionRange(nextPos, nextPos); } catch (_e) {}
  if (after.length === 0) {
    box.scrollTop = box.scrollHeight;
  }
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
  const cur = box.value;
  if (!cur) return;
  pushHistory(cur);

  const brk = doubleBreak ? "\n\n" : "\n";
  const pos = typeof lastDraftCaret.end === "number" ? Math.min(lastDraftCaret.end, cur.length) : cur.length;
  if (pos < cur.length) {
    const before = cur.slice(0, pos).replace(/[ \t　]+$/, "");
    const after = cur.slice(pos).replace(/^[ \t　]+/, "");
    box.value = before + brk + after;
    const nextPos = before.length + brk.length;
    lastDraftCaret.start = nextPos;
    lastDraftCaret.end = nextPos;
    try { box.setSelectionRange(nextPos, nextPos); } catch (_e) {}
  } else {
    box.value = cur.replace(/\n+$/, "") + brk;
    lastDraftCaret.start = box.value.length;
    lastDraftCaret.end = box.value.length;
    box.scrollTop = box.scrollHeight;
  }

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
