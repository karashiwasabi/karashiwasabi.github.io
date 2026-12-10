/* Family Recipe Note — Creem ライセンスキー単体認証ゲート（Googleログイン不要・同時1台枠・自動入替） */
(function () {
  "use strict";

  const ApiBaseUrl = "https://visualguide.wasabikarashi.com";
  const StatusPath = "/api/recipe-note/status";
  const ActivatePath = "/api/recipe-note/activate";
  const DeactivatePath = "/api/recipe-note/deactivate";
  const DefaultCreemUrl = "https://www.creem.io/payment/prod_2dcN0EtPAqCcQH3ExJMtCG";
  const DefaultFreeMaxRecipes = 3;
  const DefaultMaxActiveDevices = 1;
  const AuthCacheStorageKey = "family_recipe_note_auth_v2";
  const LegacyAuthCacheStorageKey = "family_recipe_note_auth_v1";

  const AUTH_TEXT = {
    ja: {
      badgeTrial: "🔑 ライセンス",
      badgeLicensed: "✓ Pro",
      modalTitle: "Family Recipe Note — ライセンス登録",
      limitSaveReason: "無料お試しでのレシピ帳保存は 3品まで です。4品目以降の無制限保存はライセンス登録で永久解除されます。",
      limitBackupReason: "バックアップファイル（.json）の保存・復元はライセンス登録後にご利用いただけます。",
      leadHtml:
        "<p style=\"margin:0 0 8px;\">手順入力・人数換算・1枚画像（PNG）での送信はすべて無料でお使いいただけます。<br>" +
        "<strong>レシピ帳への無制限保存</strong>と<strong>バックアップ（.json）保存・復元</strong>は、購入時に発行されるライセンスキーを入力するだけで永久に解除されます（<strong>Google アカウントや会員登録は不要</strong>です）。</p>" +
        "<div style=\"background:#e6f0ec;border:1px solid #9fc2b5;border-radius:7px;padding:8px 10px;font-size:12.5px;color:#193c31;\">" +
        "<strong>🔑 買い切り永久ライセンス（先着特別価格 $5.00 ／ 通常 $8・月額課金なし）</strong><br>" +
        "日本語の決済画面（Apple Pay / Google Pay / カード対応）で即時キーが発行されます。1つのキーで同時 1台まで有効化でき、機種変更や別端末でキーを入力すると前の端末から自動で切り替わります。" +
        "</div>",
      boxTitle: "ライセンスキーの有効化（Googleログイン不要）",
      activeBannerFmt: function (mask) {
        return "✓ この端末で有効化済み（キー：" + mask + " ／ 同時利用 1台）— 無制限保存とバックアップをお使いいただけます。";
      },
      activeSwitchHint: "※ 新しいスマホやパソコンで同じキーを入力すると、自動的に新しい端末へ切り替わります。",
      deactivateBtn: "この端末の登録を解除",
      msgDeactivatedOk: "この端末のライセンス登録を解除しました。",
      shopPrefix: "① キーの購入：",
      shopLinkText: "ライセンスキーを購入する（買い切り $5.00 ／ 通常 $8・日本語決済） ↗",
      shopAfter: "（購入完了画面とメールの両方に、すぐに固有のライセンスキーが発行されます）",
      keyGuideReady: "② 発行されたライセンスキーを貼り付けて「有効化する」を押してください。",
      keyPhReady: "XXXXX-XXXXX-XXXXX-XXXXX",
      activateBtn: "有効化する",
      msgEmptyKey: "ライセンスキーを入力してください。",
      msgActivatedOk: "✓ ライセンスの有効化が完了しました。無制限に保存できます。",
      msgSwitchedOk: "✓ ライセンスをこの端末へ切り替えました（前の端末は自動解除されました）。"
    },
    en: {
      badgeTrial: "🔑 License",
      badgeLicensed: "✓ Pro",
      modalTitle: "Family Recipe Note — Pro License",
      limitSaveReason: "Free trial saves up to 3 recipes in Recipe Book. Register a license key to unlock unlimited recipes.",
      limitBackupReason: "Full JSON backup export & restore requires an active Pro license.",
      leadHtml:
        "<p style=\"margin:0 0 8px;\">Writing steps, scaling servings, and sharing single-image PNG cards are always free.<br>" +
        "<strong>Unlimited Recipe Book storage</strong> and <strong>full JSON backup/restore</strong> are permanently unlocked simply by entering your license key (<strong>no Google account or sign-in required</strong>).</p>" +
        "<div style=\"background:#e6f0ec;border:1px solid #9fc2b5;border-radius:7px;padding:8px 10px;font-size:12.5px;color:#193c31;\">" +
        "<strong>🔑 Lifetime Pro License ($5.00 One-Time / Reg. $8 — No Subscription)</strong><br>" +
        "Your unique license key is issued immediately at checkout. Valid on 1 active device at a time; entering your key on a new phone or PC automatically transfers activation from the previous device." +
        "</div>",
      boxTitle: "Activate License Key (No Account Required)",
      activeBannerFmt: function (mask) {
        return "✓ Pro License Active on This Device (Key: " + mask + " / 1 active device) — Unlimited recipes & backups unlocked.";
      },
      activeSwitchHint: "* Entering the same key on a new phone or PC automatically transfers your license to that device.",
      deactivateBtn: "Deactivate This Device",
      msgDeactivatedOk: "Deactivated license on this device.",
      shopPrefix: "1. Get a key: ",
      shopLinkText: "Buy Lifetime License ($5.00 One-Time / Reg. $8) ↗",
      shopAfter: " (Your unique license key appears immediately on screen and via email.)",
      keyGuideReady: "2. Paste your license key below and tap Activate.",
      keyPhReady: "XXXXX-XXXXX-XXXXX-XXXXX",
      activateBtn: "Activate",
      msgEmptyKey: "Please enter your license key.",
      msgActivatedOk: "✓ Pro license activated. Unlimited storage is now unlocked.",
      msgSwitchedOk: "✓ Transferred Pro license to this device (previous device deactivated)."
    }
  };

  let currentUiLang = "ja";
  const state = {
    sessionToken: "",
    licensed: false,
    maskedSerial: "",
    maxDevices: DefaultMaxActiveDevices,
    licenseShopUrl: DefaultCreemUrl,
    freeTrialMaxRecipes: DefaultFreeMaxRecipes
  };

  let modalBackdropEl = null;
  let feedbackEl = null;

  function txt() {
    return AUTH_TEXT[currentUiLang] || AUTH_TEXT.ja;
  }

  function loadCachedAuth() {
    try {
      localStorage.removeItem(LegacyAuthCacheStorageKey);
      const raw = localStorage.getItem(AuthCacheStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      state.sessionToken = String(saved.sessionToken || "");
      state.licensed = Boolean(saved.licensed && state.sessionToken);
      state.maskedSerial = String(saved.maskedSerial || "");
    } catch (_e) {}
  }

  function saveCachedAuth() {
    try {
      localStorage.setItem(
        AuthCacheStorageKey,
        JSON.stringify({
          sessionToken: state.sessionToken,
          licensed: state.licensed,
          maskedSerial: state.maskedSerial
        })
      );
    } catch (_e) {}
  }

  function clearLocalAuth() {
    state.sessionToken = "";
    state.licensed = false;
    state.maskedSerial = "";
    saveCachedAuth();
    refreshBadgeLabel();
  }

  function injectStyles() {
    if (document.getElementById("frnAuthStyle")) return;
    const st = document.createElement("style");
    st.id = "frnAuthStyle";
    st.textContent =
      ".frn-lic-badge{border:1px solid #9fc2b5;background:#e6f0ec;color:#26594a;border-radius:999px;padding:4px 10px;font-size:12px;font-weight:700;cursor:pointer;white-space:nowrap;}" +
      ".frn-lic-badge.is-pro{background:#26594a;border-color:#26594a;color:#ffffff;}" +
      ".frn-auth-backdrop{position:fixed;inset:0;z-index:1200;background:rgba(20,19,17,0.56);display:none;align-items:center;justify-content:center;padding:14px;}" +
      ".frn-auth-backdrop.is-open{display:flex;}" +
      ".frn-auth-modal{background:#ffffff;color:#22201d;border:1.5px solid #9fc2b5;border-radius:14px;max-width:460px;width:100%;max-height:90dvh;overflow-y:auto;box-shadow:0 12px 34px rgba(0,0,0,0.28);}" +
      ".frn-auth-head{background:#26594a;color:#ffffff;padding:11px 14px;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:700;}" +
      ".frn-auth-close{background:transparent;color:#ffffff;border:none;font-size:18px;line-height:1;cursor:pointer;padding:2px 6px;}" +
      ".frn-auth-body{padding:14px;font-size:13px;line-height:1.58;display:flex;flex-direction:column;gap:11px;}" +
      ".frn-reason-box{background:#fff8e6;border:1px solid #e6b84d;color:#6e4800;padding:8px 10px;border-radius:8px;font-weight:700;font-size:12.5px;}" +
      ".frn-step-box{background:#faf8f4;border:1px solid #dcd6cc;border-radius:10px;padding:10px 11px;}" +
      ".frn-step-box h4{font-size:13px;color:#22201d;margin:0 0 6px;}" +
      ".frn-key-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;}" +
      ".frn-key-input{flex:1 1 190px;padding:7px 9px;border:1px solid #bdb6aa;border-radius:7px;font-family:monospace;font-size:13px;}" +
      ".frn-act-btn{background:#26594a;color:#ffffff;border:none;border-radius:7px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;}" +
      ".frn-act-btn:disabled{opacity:0.45;cursor:not-allowed;}" +
      ".frn-out-btn{border:1px solid #cfc9be;background:#ffffff;color:#5f5a52;border-radius:6px;padding:5px 10px;font-size:12px;font-weight:700;cursor:pointer;margin-top:8px;}" +
      ".frn-active-ok{background:#e6f0ec;border:1px solid #7ab39e;color:#193c31;padding:8px 10px;border-radius:8px;font-weight:700;}" +
      ".frn-feedback{font-size:12.5px;font-weight:700;min-height:1.2em;}" +
      ".frn-feedback.err{color:#b42318;}" +
      ".frn-feedback.ok{color:#1b5e20;}";
    document.head.appendChild(st);
  }

  function mountBadgeInBookModal() {
    injectStyles();
    const closeBtn = document.getElementById("btnCloseBook");
    if (!closeBtn || !closeBtn.parentElement) return;
    if (document.getElementById("btnBookLicenseGate")) return;

    const rightWrap = document.createElement("div");
    rightWrap.style.cssText = "display:flex;align-items:center;gap:6px;";
    const licBtn = document.createElement("button");
    licBtn.type = "button";
    licBtn.id = "btnBookLicenseGate";
    licBtn.className = "frn-lic-badge";
    licBtn.addEventListener("click", function () {
      openLicenseModal("");
    });

    closeBtn.parentElement.insertBefore(rightWrap, closeBtn);
    rightWrap.appendChild(licBtn);
    rightWrap.appendChild(closeBtn);
    refreshBadgeLabel();
  }

  function refreshBadgeLabel() {
    const btn = document.getElementById("btnBookLicenseGate");
    if (!btn) return;
    const T = txt();
    btn.textContent = state.licensed ? T.badgeLicensed : T.badgeTrial;
    btn.classList.toggle("is-pro", Boolean(state.licensed));
  }

  function ensureModalDom() {
    if (modalBackdropEl) return;
    injectStyles();
    const wrap = document.createElement("div");
    wrap.id = "frnAuthBackdrop";
    wrap.className = "frn-auth-backdrop";
    wrap.innerHTML =
      "<div class=\"frn-auth-modal\" role=\"dialog\" aria-modal=\"true\">" +
        "<div class=\"frn-auth-head\">" +
          "<span id=\"frnAuthTitle\"></span>" +
          "<button type=\"button\" id=\"frnAuthClose\" class=\"frn-auth-close\" aria-label=\"Close\">×</button>" +
        "</div>" +
        "<div id=\"frnAuthBody\" class=\"frn-auth-body\"></div>" +
      "</div>";
    document.body.appendChild(wrap);
    modalBackdropEl = wrap;
    document.getElementById("frnAuthClose").addEventListener("click", function () {
      wrap.classList.remove("is-open");
    });
    wrap.addEventListener("click", function (ev) {
      if (ev.target === wrap) wrap.classList.remove("is-open");
    });
  }

  function setFeedback(msg, isError) {
    if (!feedbackEl) return;
    feedbackEl.textContent = msg || "";
    feedbackEl.className = "frn-feedback " + (isError ? "err" : "ok");
  }

  function renderModalBody(reasonText) {
    ensureModalDom();
    const T = txt();
    document.getElementById("frnAuthTitle").textContent = T.modalTitle;
    const body = document.getElementById("frnAuthBody");
    body.innerHTML = "";

    if (reasonText) {
      const rBox = document.createElement("div");
      rBox.className = "frn-reason-box";
      rBox.textContent = reasonText;
      body.appendChild(rBox);
    }

    const lead = document.createElement("div");
    lead.innerHTML = T.leadHtml;
    body.appendChild(lead);

    const keyBox = document.createElement("div");
    keyBox.className = "frn-step-box";
    const h = document.createElement("h4");
    h.textContent = T.boxTitle;
    keyBox.appendChild(h);

    if (state.licensed) {
      const okDiv = document.createElement("div");
      okDiv.className = "frn-active-ok";
      okDiv.textContent = T.activeBannerFmt(state.maskedSerial || "PRO");
      keyBox.appendChild(okDiv);

      const hintP = document.createElement("p");
      hintP.style.cssText = "margin:7px 0 0;font-size:12px;color:#5f5a52;";
      hintP.textContent = T.activeSwitchHint;
      keyBox.appendChild(hintP);

      const outBtn = document.createElement("button");
      outBtn.type = "button";
      outBtn.className = "frn-out-btn";
      outBtn.textContent = T.deactivateBtn;
      outBtn.addEventListener("click", function () {
        submitDeactivate(outBtn);
      });
      keyBox.appendChild(outBtn);
    } else {
      const shopP = document.createElement("p");
      shopP.style.margin = "0 0 6px";
      const s1 = document.createElement("span");
      s1.textContent = T.shopPrefix;
      const a = document.createElement("a");
      a.href = state.licenseShopUrl || DefaultCreemUrl;
      a.target = "_blank";
      a.rel = "noopener";
      a.style.cssText = "color:#1a73e8;font-weight:700;";
      a.textContent = T.shopLinkText;
      const s2 = document.createElement("span");
      s2.textContent = T.shopAfter;
      shopP.appendChild(s1);
      shopP.appendChild(a);
      shopP.appendChild(s2);
      keyBox.appendChild(shopP);

      const guide = document.createElement("p");
      guide.style.cssText = "margin:0;font-size:12px;color:#5f5a52;";
      guide.textContent = T.keyGuideReady;
      keyBox.appendChild(guide);

      const kRow = document.createElement("div");
      kRow.className = "frn-key-row";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "frn-key-input";
      inp.placeholder = T.keyPhReady;
      inp.autocomplete = "off";
      inp.spellcheck = false;
      const actBtn = document.createElement("button");
      actBtn.type = "button";
      actBtn.className = "frn-act-btn";
      actBtn.textContent = T.activateBtn;
      actBtn.addEventListener("click", function () {
        submitLicenseKey(inp.value, actBtn);
      });
      inp.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") {
          ev.preventDefault();
          submitLicenseKey(inp.value, actBtn);
        }
      });
      kRow.appendChild(inp);
      kRow.appendChild(actBtn);
      keyBox.appendChild(kRow);
    }
    body.appendChild(keyBox);

    feedbackEl = document.createElement("div");
    feedbackEl.className = "frn-feedback";
    body.appendChild(feedbackEl);
  }

  function openLicenseModal(reasonText) {
    renderModalBody(reasonText || "");
    modalBackdropEl.classList.add("is-open");
    refreshServerStatus();
  }

  function buildAuthHeaders(withJson) {
    const h = {};
    if (withJson) h["Content-Type"] = "application/json";
    if (state.sessionToken) h["Authorization"] = "Bearer " + state.sessionToken;
    return h;
  }

  function refreshServerStatus() {
    return fetch(ApiBaseUrl + StatusPath, { headers: buildAuthHeaders(false) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        if (data.licenseShopUrl) state.licenseShopUrl = data.licenseShopUrl;
        if (typeof data.freeTrialMaxRecipes === "number") state.freeTrialMaxRecipes = data.freeTrialMaxRecipes;
        if (typeof data.maxDevices === "number") state.maxDevices = data.maxDevices;
        if (state.sessionToken) {
          const wasLicensed = state.licensed;
          state.licensed = Boolean(data.licensed);
          state.maskedSerial = state.licensed ? (data.maskedSerial || state.maskedSerial) : "";
          if (!state.licensed) state.sessionToken = "";
          saveCachedAuth();
          if (wasLicensed !== state.licensed && modalBackdropEl && modalBackdropEl.classList.contains("is-open")) {
            renderModalBody("");
          }
        }
        refreshBadgeLabel();
      })
      .catch(function () {});
  }

  function submitLicenseKey(rawKey, btnEl) {
    const T = txt();
    const trimmed = String(rawKey || "").trim();
    if (!trimmed) {
      setFeedback(T.msgEmptyKey, true);
      return;
    }
    if (btnEl) btnEl.disabled = true;
    fetch(ApiBaseUrl + ActivatePath, {
      method: "POST",
      headers: buildAuthHeaders(true),
      body: JSON.stringify({ serialCode: trimmed })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (btnEl) btnEl.disabled = false;
        if (!res.ok) {
          setFeedback((res.data && res.data.error) || "Activation failed", true);
          return;
        }
        state.sessionToken = String(res.data.sessionToken || state.sessionToken || "");
        state.licensed = Boolean(res.data.licensed);
        state.maskedSerial = res.data.maskedSerial || "";
        saveCachedAuth();
        refreshBadgeLabel();
        renderModalBody("");
        const evicted = Number(res.data.evictedCount || 0) > 0;
        setFeedback(evicted ? T.msgSwitchedOk : T.msgActivatedOk, false);
      })
      .catch(function (err) {
        if (btnEl) btnEl.disabled = false;
        setFeedback(err.message || "Network error", true);
      });
  }

  function submitDeactivate(btnEl) {
    const T = txt();
    if (btnEl) btnEl.disabled = true;
    fetch(ApiBaseUrl + DeactivatePath, {
      method: "POST",
      headers: buildAuthHeaders(true),
      body: JSON.stringify({})
    })
      .catch(function () {})
      .finally(function () {
        if (btnEl) btnEl.disabled = false;
        clearLocalAuth();
        renderModalBody("");
        setFeedback(T.msgDeactivatedOk, false);
      });
  }

  window.FamilyRecipeAuth = {
    isLicensed: function () {
      return Boolean(state.licensed);
    },
    checkSaveRecipeAllowed: function (currentSavedCount, isUpdatingExisting) {
      if (state.licensed || isUpdatingExisting) return true;
      const limit = state.freeTrialMaxRecipes || DefaultFreeMaxRecipes;
      if (currentSavedCount < limit) return true;
      openLicenseModal(txt().limitSaveReason);
      return false;
    },
    checkBackupAllowed: function () {
      if (state.licensed) return true;
      openLicenseModal(txt().limitBackupReason);
      return false;
    },
    openModal: openLicenseModal,
    syncLanguage: function (lang) {
      currentUiLang = lang === "en" ? "en" : "ja";
      refreshBadgeLabel();
    }
  };

  document.addEventListener("DOMContentLoaded", function () {
    const qLang = (new URLSearchParams(window.location.search).get("lang") || "").toLowerCase();
    if (qLang === "en") currentUiLang = "en";
    loadCachedAuth();
    mountBadgeInBookModal();
    refreshServerStatus();

    const openBookBtn = document.getElementById("btnOpenBook");
    if (openBookBtn) {
      openBookBtn.addEventListener("click", function () {
        refreshServerStatus();
      });
    }
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "visible" && state.sessionToken) {
        refreshServerStatus();
      }
    });
  });
})();
