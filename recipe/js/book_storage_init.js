/* Family Recipe Note — IndexedDB レシピ帳・バックアップ共有・アプリ初期化 */
"use strict";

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
    showAppToast(ui.toastEmptyDraft || "作り方または料理名を書いてから保存してください");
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
          ? "✓ Auto-parsed ingredients, tools & instructions"
          : "✓ レシピ文から材料・道具・作り方を自動分解しました"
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

  function updateAppBuildBadge() {
    const badgeEl = document.getElementById("appBuildBadge");
    if (!badgeEl) return;
    const ver = typeof AppBuildVersion === "string" ? AppBuildVersion : "";
    let dictCount = 0;
    const wDict = typeof window !== "undefined" && window.WagayaIngredientDict;
    if (wDict && typeof wDict === "object") {
      dictCount += Array.isArray(wDict.ja) ? wDict.ja.length : 0;
      dictCount += Array.isArray(wDict.en) ? wDict.en.length : 0;
    }
    if (dictCount > 0) {
      const formatted = dictCount.toLocaleString();
      badgeEl.textContent = currentLang === "en"
        ? (ver + " · " + formatted + "w")
        : (ver + "・" + formatted + "語");
    } else {
      badgeEl.textContent = ver;
    }
  }

  document.getElementById("langJa").addEventListener("click", updateAppBuildBadge);
  document.getElementById("langEn").addEventListener("click", updateAppBuildBadge);

  applyUiLanguageStrings();
  applyBookUiStrings();
  updateAppBuildBadge();
  buildUnitDrum();
  bindDrumScrollEventsOnce();
  selectDrumUnitByIndex(0, false);
  bindHorizontalSlideArrows();
  renderServingsBars();
  renderNextBar();
  renderCategoryTabsAndPad();
  dbLoadAllRecipes();
});
