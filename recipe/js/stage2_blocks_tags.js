/* Family Recipe Note — Stage 2 段落分割・食材枠ハイライト＆1タップ範囲調整・ドック */
"use strict";

// ===== Stage 2 インライン食材枠ハイライト ＆ 1タップ範囲調整 =====
const MaxInlineSelectChars = 18;
const MaxExtractedJaNameChars = 18;
const MaxExtractedEnWords = 5;
const FreePrefixLookbackChars = 24;
const FreeSuffixLookaheadChars = 12;
const TagBoundaryCharRegex = /[\s　、。，．・：:；;（）()「」『』【】［］\[\]\/／]/;

let manualExcludedIngNames = {};
let manualRenamedIngMap = {};
let manualAddedIngList = [];
let activeTagEdit = null;
let pendingSelectAdd = null;

function resetInlineTagAdjustments() {
  manualExcludedIngNames = {};
  manualRenamedIngMap = {};
  manualAddedIngList = [];
  activeTagEdit = null;
  pendingSelectAdd = null;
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

const CanonicalIngGroups = [
  ["醤油", "しょうゆ", "濃口しょうゆ", "こいくちしょうゆ"],
  ["薄口醤油", "薄口しょうゆ", "うすくちしょうゆ"],
  ["味噌", "みそ", "合わせ味噌", "合わせみそ", "あわせみそ"],
  ["砂糖", "さとう", "上白糖"],
  ["料理酒", "酒", "さけ", "お酒"],
  ["塩", "しお"],
  ["酢", "お酢"],
  ["片栗粉", "かたくり粉"],
  ["小麦粉", "こむぎ粉", "薄力粉", "はくりき粉"],
  ["こしょう", "コショウ", "胡椒"],
  ["塩こしょう", "塩・こしょう", "塩コショウ"],
  ["ポン酢", "ぽん酢", "ポン酢しょうゆ"],
  ["かつお節", "かつおぶし", "鰹節"],
  ["玉ねぎ", "たまねぎ", "玉葱"],
  ["にんじん", "人参"],
  ["大根", "だいこん"],
  ["白菜", "はくさい"],
  ["豆腐", "とうふ"],
  ["卵", "たまご", "玉子"],
  ["しょうが", "生姜"],
  ["にんにく", "ニンニク"],
  ["鶏肉", "とり肉"],
  ["鶏むね肉", "鶏胸肉", "むね肉", "胸肉", "鶏むね"],
  ["鶏もも肉", "もも肉", "鶏もも"],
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

function findIngredientSpansInLine(lineText, matchers) {
  if (!lineText || matchers.length === 0) return [];
  const occupied = new Array(lineText.length).fill(false);
  const spans = [];

  matchers.forEach(function (m) {
    const w = m.surface;
    if (!w) return;
    const isAsciiWord = /^[a-zA-Z]/.test(w);
    let searchFrom = 0;
    while (searchFrom < lineText.length) {
      const idx = isAsciiWord
        ? lineText.toLowerCase().indexOf(w.toLowerCase(), searchFrom)
        : lineText.indexOf(w, searchFrom);
      if (idx === -1) break;
      const end = idx + w.length;

      if (isAsciiWord) {
        const beforeOk = idx === 0 || !/[a-zA-Z]/.test(lineText.charAt(idx - 1));
        const afterOk = end >= lineText.length || !/[a-zA-Z]/.test(lineText.charAt(end));
        if (!beforeOk || !afterOk) {
          searchFrom = idx + 1;
          continue;
        }
      }

      if (isFalsePositiveSingleCharMatch(lineText, idx, w)) {
        searchFrom = idx + 1;
        continue;
      }

      let overlap = false;
      for (let k = idx; k < end; k++) {
        if (occupied[k]) {
          overlap = true;
          break;
        }
      }
      if (!overlap) {
        for (let k = idx; k < end; k++) occupied[k] = true;
        spans.push({
          startIdx: idx,
          endIdx: end,
          surfaceWord: lineText.slice(idx, end),
          targetBaseName: m.targetBaseName
        });
      }
      searchFrom = end;
    }
  });

  spans.sort(function (a, b) { return a.startIdx - b.startIdx; });
  return spans;
}

function applyRenameIngredientTarget(oldTargetBase, oldSurface, newWord) {
  const trimmed = String(newWord || "").trim();
  if (!trimmed) return;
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

  const guideBar = document.createElement("div");
  guideBar.className = "stage2-tag-guide";
  guideBar.textContent = currentLang === "en"
    ? "Tap a [boxed word] to widen or remove it, or select text to add as an ingredient."
    : "本文の［□枠の語］を押すと前後の字へ広げる／外す、文字を選択すると食材に足せます。";
  blocksHost.appendChild(guideBar);

  const matchers = collectHighlightMatchersForStage2();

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

      if (clean) {
        lineDiv.textContent = "🚰 " + lineText;
      } else {
        if (wait) {
          lineDiv.appendChild(document.createTextNode("💡 "));
        }
        const spans = findIngredientSpansInLine(lineText, matchers);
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
          tagSpan.className = "ing-inline-tag" + (isCurrentActive ? " active-tag" : "");
          tagSpan.textContent = sp.surfaceWord;
          tagSpan.addEventListener("click", function (ev) {
            ev.stopPropagation();
            selectedParaIndex = pIdx;
            pendingSelectAdd = null;
            if (isCurrentActive) {
              activeTagEdit = null;
            } else {
              activeTagEdit = {
                pIdx: pIdx,
                lIdx: lIdx,
                startIdx: sp.startIdx,
                endIdx: sp.endIdx,
                surfaceWord: sp.surfaceWord,
                targetBaseName: sp.targetBaseName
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
            const alreadyExists = editableIngredients.some(function (it) {
              return it.baseName === rawSel;
            });
            if (alreadyExists) return;
            selectedParaIndex = pIdx;
            activeTagEdit = null;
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

      // アクティブなタグ調整バー（◀ 広げる / 広げる ▶ / 外す）
      if (activeTagEdit && activeTagEdit.pIdx === pIdx && activeTagEdit.lIdx === lIdx) {
        const adjBar = document.createElement("div");
        adjBar.className = "tag-adjust-bar";
        adjBar.addEventListener("click", function (ev) { ev.stopPropagation(); });

        const lbl = document.createElement("span");
        lbl.style.fontWeight = "700";
        lbl.textContent = currentLang === "en"
          ? "\"" + activeTagEdit.surfaceWord + "\":"
          : "「" + activeTagEdit.surfaceWord + "」：";
        adjBar.appendChild(lbl);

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
            surfaceWord: newWord,
            targetBaseName: newWord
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
            surfaceWord: newWord,
            targetBaseName: newWord
          };
          renderStage2();
        });
        adjBar.appendChild(btnRight);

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

      // 文字選択時の食材追加バー（「〇〇」を食材に：［足す］）
      if (pendingSelectAdd && pendingSelectAdd.pIdx === pIdx && pendingSelectAdd.lIdx === lIdx) {
        const addBar = document.createElement("div");
        addBar.className = "tag-adjust-bar";
        addBar.addEventListener("click", function (ev) { ev.stopPropagation(); });

        const addLbl = document.createElement("span");
        addLbl.style.fontWeight = "700";
        addLbl.textContent = currentLang === "en"
          ? "Ingredient \"" + pendingSelectAdd.word + "\":"
          : "食材に「" + pendingSelectAdd.word + "」：";
        addBar.appendChild(addLbl);

        const btnAddWord = document.createElement("button");
        btnAddWord.type = "button";
        btnAddWord.className = "tag-adj-btn primary";
        btnAddWord.textContent = currentLang === "en" ? "Add" : "足す";
        btnAddWord.addEventListener("click", function (ev) {
          ev.stopPropagation();
          const w = pendingSelectAdd.word;
          const q = pendingSelectAdd.qty || "";
          delete manualExcludedIngNames[w];
          manualAddedIngList.push({ baseName: w, baseQty: q, stepNum: pIdx + 1 });
          insertIngredientGrouped(editableIngredients, {
            baseName: w,
            parts: [{ stepNum: pIdx + 1, partStr: "", baseQty: q, prepText: "", keepPrepWithQty: false }]
          });
          pendingSelectAdd = null;
          renderStage2();
        });
        addBar.appendChild(btnAddWord);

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
