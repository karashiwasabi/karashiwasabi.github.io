/* Family Recipe Note — Stage 3 完成写真処理・プレビュー・縦長1枚PNG出力 */
"use strict";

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
    if (typeof rememberUserIngredientWord === "function") {
      rememberUserIngredientWord(nVal);
    }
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
  const stepParasForView = paragraphs.filter(function (p) { return p.kind !== "ingredients"; });
  const effectiveParasForView = stepParasForView.length > 0 ? stepParasForView : paragraphs;

  effectiveParasForView.forEach(function (p, idx) {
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

    const stepUtensilChips = [];
    UtensilCatalog.forEach(function (u) {
      const rawC = p.utensils[u.id] || 0;
      const c = getScaledUtensilCount(u, rawC, baseServings, targetServings);
      if (c > 0) {
        stepUtensilChips.push(u.icon + utensilName(u) + (c > 1 ? "×" + c : ""));
      }
    });
    if (stepUtensilChips.length > 0) {
      const uRow = document.createElement("div");
      uRow.className = "para-utensils-row";
      uRow.style.borderTop = "none";
      uRow.style.paddingTop = "0";
      const uLbl = document.createElement("span");
      uLbl.className = "para-utensils-label";
      uLbl.textContent = currentLang === "en" ? "Tools" : "道具";
      uRow.appendChild(uLbl);
      stepUtensilChips.forEach(function (txt) {
        const uSpan = document.createElement("span");
        uSpan.className = "mini-tag time";
        uSpan.textContent = txt;
        uRow.appendChild(uSpan);
      });
      card.appendChild(uRow);
    }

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

  const exportStepParas = paragraphs.filter(function (p) { return p.kind !== "ingredients"; });
  const cardLayouts = (exportStepParas.length > 0 ? exportStepParas : paragraphs).map(function (p) {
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
    if (localUtensils.length > 0) ch += ExportSubLineHeightPx + 12;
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
      const uPrefix = currentLang === "en" ? "Tools: " : "道具：";
      ctx.fillText(uPrefix + cl.localUtensils.join("  "), cardX + ExportCardPadPx, iy);
      iy += ExportSubLineHeightPx + 4;
      ctx.strokeStyle = "#d4cdc0";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cardX + ExportCardPadPx, iy);
      ctx.lineTo(cardX + cardW - ExportCardPadPx, iy);
      ctx.stroke();
      iy += 8;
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
