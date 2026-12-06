/* Family Recipe Note — Google ログイン ＆ Gumroad ライセンスキー 1対1 認証ゲート */
(function () {
  "use strict";

  const ApiBaseUrl = "https://visualguide.wasabikarashi.com";
  const StatusPath = "/api/recipe-note/status";
  const GoogleAuthPath = "/api/recipe-note/google";
  const ActivatePath = "/api/recipe-note/activate";
  const DefaultGumroadUrl = "https://karashiwasabi.gumroad.com/l/dcvjn";
  const DefaultGoogleClientId = "435629186234-cic5ngb6vf9nuvpsbbqjgvbcnjun3tp7.apps.googleusercontent.com";
  const DefaultFreeMaxRecipes = 3;
  const AuthCacheStorageKey = "family_recipe_note_auth_v1";

  const AUTH_TEXT = {
    ja: {
      badgeTrial: "🔑 ライセンス",
      badgeLicensed: "✓ Pro",
      modalTitle: "Family Recipe Note — ライセンス登録",
      limitSaveReason: "無料お試しでのレシピ帳保存は 3品まで です。4品目以降の無制限保存はライセンス登録で永久解除されます。",
      limitBackupReason: "バックアップファイル（.json）の保存・復元はライセンス登録後にご利用いただけます。",
      leadHtml:
        "<p style=\"margin:0 0 8px;\">手順入力・人数換算・1枚画像（PNG）での送信はすべて無料でお使いいただけます。<br>" +
        "<strong>レシピ帳への無制限保存</strong>と<strong>バックアップ（.json）保存・復元</strong>は、Gumroad で発行されるライセンスキーを <strong>Google アカウントに初回1回登録</strong>すると永久に解除されます。</p>" +
        "<div style=\"background:#e6f0ec;border:1px solid #9fc2b5;border-radius:7px;padding:8px 10px;font-size:12.5px;color:#193c31;\">" +
        "<strong>🎁 公開記念：先着50名 無料（$0・カード入力不要）</strong><br>" +
        "先着50名枠はメールアドレスのみで即時キーが発行されます（51名以降は買い切り $8 ／ 約980円・月額課金なし）。一度 Google アカウントに紐づければ、機種変更後も Google ログインだけでそのまま使えます。" +
        "</div>",
      step1Title: "手順 1：Google アカウントでログイン",
      step1Sub: "※ すでに別端末でキーを登録済みの方は、Google ログインだけで自動的に「✓ Pro」へ切り替わります。",
      brandNote: "※ Google のログイン確認画面では、当サイトの共通認証基盤「Line-aligned」と表示されます。",
      loggedInPrefix: "ログイン中：",
      logoutBtn: "ログアウト",
      afterLoginHint: "↓ 続けて下の「手順 2」でライセンスキーを入力してください。",
      step2Title: "手順 2：Gumroad のライセンスキーを登録（初回1回のみ）",
      activeBannerFmt: function (mask) {
        return "✓ ライセンス有効化済み（キー：" + mask + "）— 無制限保存とバックアップをお使いいただけます。";
      },
      shopPrefix: "① キーの取得：",
      shopLinkText: "Gumroad でライセンスキーを取得（先着50名 無料 $0 ／ 通常 $8） ↗",
      shopAfter: "（右上で「First 50 Free」を選び、「Name a fair price」欄に半角で 0 と入力して「I want this!」を押すと即時発行されます）",
      keyGuideReady: "② 発行されたライセンスキーを貼り付けて「有効化する」を押してください。",
      keyGuideLoginFirst: "② 先に上の「手順 1」で Google ログインするとキーを入力できます。",
      keyPhReady: "XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX",
      keyPhLoginFirst: "先に手順 1 でログインしてください",
      activateBtn: "有効化する",
      msgAlreadyLicensed: "✓ ログインしました。すでにライセンスが有効です。",
      msgLoggedInNeedKey: "Google ログインが完了しました。続けてライセンスキーを入力してください。",
      msgActivatedOk: "✓ ライセンスの有効化が完了しました。無制限に保存できます。"
    },
    en: {
      badgeTrial: "🔑 License",
      badgeLicensed: "✓ Pro",
      modalTitle: "Family Recipe Note — Pro License",
      limitSaveReason: "Free trial saves up to 3 recipes in Recipe Book. Register a license key to unlock unlimited recipes.",
      limitBackupReason: "Full JSON backup export & restore requires an active Pro license.",
      leadHtml:
        "<p style=\"margin:0 0 8px;\">Writing steps, scaling servings, and sharing single-image PNG cards are always free.<br>" +
        "<strong>Unlimited Recipe Book storage</strong> and <strong>full JSON backup/restore</strong> are permanently unlocked by linking your Gumroad license key to your <strong>Google account once</strong>.</p>" +
        "<div style=\"background:#e6f0ec;border:1px solid #9fc2b5;border-radius:7px;padding:8px 10px;font-size:12.5px;color:#193c31;\">" +
        "<strong>🎁 Launch Gift: First 50 Free ($0 — No Card Needed)</strong><br>" +
        "First 50 licenses are $0 (regularly $8 one-time, no subscription). Once linked to your Google account, signing in on a new phone or PC restores Pro automatically." +
        "</div>",
      step1Title: "Step 1: Sign in with Google",
      step1Sub: "* Already registered on another device? Signing in restores Pro automatically.",
      brandNote: "* On Google's sign-in screen, our shared authentication platform \"Line-aligned\" is shown.",
      loggedInPrefix: "Signed in: ",
      logoutBtn: "Sign Out",
      afterLoginHint: "↓ Next, paste your Gumroad license key in Step 2 below.",
      step2Title: "Step 2: Register Gumroad License Key (One-Time)",
      activeBannerFmt: function (mask) {
        return "✓ Pro License Active (Key: " + mask + ") — Unlimited recipes & backups unlocked.";
      },
      shopPrefix: "1. Get a key: ",
      shopLinkText: "Get License Key on Gumroad (First 50 Free $0 / Reg. $8) ↗",
      shopAfter: " (Select \"First 50 Free\", enter 0 in \"Name a fair price\", and click \"I want this!\" to receive your key immediately.)",
      keyGuideReady: "2. Paste your Gumroad license key below and tap Activate.",
      keyGuideLoginFirst: "2. Sign in with Google in Step 1 first to enter your license key.",
      keyPhReady: "XXXXXXXX-XXXXXXXX-XXXXXXXX-XXXXXXXX",
      keyPhLoginFirst: "Sign in at Step 1 first",
      activateBtn: "Activate",
      msgAlreadyLicensed: "✓ Signed in. Your Pro license is active.",
      msgLoggedInNeedKey: "Signed in with Google. Paste your license key below.",
      msgActivatedOk: "✓ Pro license activated. Unlimited storage is now unlocked."
    }
  };

  let currentUiLang = "ja";
  const state = {
    sessionToken: "",
    authenticated: false,
    user: null,
    licensed: false,
    maskedSerial: "",
    googleClientId: DefaultGoogleClientId,
    licenseShopUrl: DefaultGumroadUrl,
    freeTrialMaxRecipes: DefaultFreeMaxRecipes,
    allowDevAuth: false
  };

  let modalBackdropEl = null;
  let feedbackEl = null;

  function txt() {
    return AUTH_TEXT[currentUiLang] || AUTH_TEXT.ja;
  }

  function loadCachedAuth() {
    try {
      const raw = localStorage.getItem(AuthCacheStorageKey);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (!saved || typeof saved !== "object") return;
      state.sessionToken = String(saved.sessionToken || "");
      state.authenticated = Boolean(saved.authenticated && state.sessionToken);
      state.user = saved.user || null;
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
          authenticated: state.authenticated,
          user: state.user,
          licensed: state.licensed,
          maskedSerial: state.maskedSerial
        })
      );
    } catch (_e) {}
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
      ".frn-step-box h4{font-size:13px;color:#22201d;margin:0 0 5px;}" +
      ".frn-key-row{display:flex;gap:6px;flex-wrap:wrap;margin-top:6px;}" +
      ".frn-key-input{flex:1 1 190px;padding:7px 9px;border:1px solid #bdb6aa;border-radius:7px;font-family:monospace;font-size:13px;}" +
      ".frn-act-btn{background:#26594a;color:#ffffff;border:none;border-radius:7px;padding:7px 14px;font-size:13px;font-weight:700;cursor:pointer;}" +
      ".frn-act-btn:disabled{opacity:0.45;cursor:not-allowed;}" +
      ".frn-out-btn{border:1px solid #cfc9be;background:#ffffff;color:#5f5a52;border-radius:6px;padding:3px 9px;font-size:11.5px;font-weight:700;cursor:pointer;}" +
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

  function renderGoogleSignIn(hostEl) {
    if (state.googleClientId && window.google && window.google.accounts && window.google.accounts.id) {
      window.google.accounts.id.initialize({
        client_id: state.googleClientId,
        callback: function (resp) {
          if (resp && resp.credential) submitGoogleToken(resp.credential);
        }
      });
      window.google.accounts.id.renderButton(hostEl, {
        theme: "outline",
        size: "large",
        text: "signin_with",
        locale: currentUiLang === "en" ? "en" : "ja"
      });
    } else {
      const retryNote = document.createElement("p");
      retryNote.style.cssText = "font-size:12px;color:#6e685f;";
      retryNote.textContent = currentUiLang === "en"
        ? "Loading Google Sign-In button... (check internet connection)"
        : "Google ログインボタンを読み込み中です（通信環境をご確認ください）";
      hostEl.appendChild(retryNote);
      setTimeout(function () {
        if (window.google && window.google.accounts && window.google.accounts.id && modalBackdropEl && modalBackdropEl.classList.contains("is-open")) {
          renderModalBody("");
        }
      }, 900);
    }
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

    const step1 = document.createElement("div");
    step1.className = "frn-step-box";
    const h1 = document.createElement("h4");
    h1.textContent = T.step1Title;
    step1.appendChild(h1);

    if (state.authenticated && state.user) {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;";
      const uSpan = document.createElement("span");
      uSpan.style.fontWeight = "700";
      uSpan.textContent = T.loggedInPrefix + (state.user.email || state.user.name || "");
      const outBtn = document.createElement("button");
      outBtn.type = "button";
      outBtn.className = "frn-out-btn";
      outBtn.textContent = T.logoutBtn;
      outBtn.addEventListener("click", function () {
        state.sessionToken = "";
        state.authenticated = false;
        state.user = null;
        state.licensed = false;
        state.maskedSerial = "";
        saveCachedAuth();
        refreshBadgeLabel();
        renderModalBody("");
      });
      row.appendChild(uSpan);
      row.appendChild(outBtn);
      step1.appendChild(row);

      if (!state.licensed) {
        const hint = document.createElement("p");
        hint.style.cssText = "margin:6px 0 0;font-size:12px;color:#5f5a52;";
        hint.textContent = T.afterLoginHint;
        step1.appendChild(hint);
      }
    } else {
      const sub = document.createElement("p");
      sub.style.cssText = "margin:0 0 5px;font-size:12px;color:#5f5a52;";
      sub.textContent = T.step1Sub;
      step1.appendChild(sub);

      const bNote = document.createElement("p");
      bNote.style.cssText = "margin:0 0 8px;font-size:11.5px;color:#1e3a8a;";
      bNote.textContent = T.brandNote;
      step1.appendChild(bNote);

      const gHost = document.createElement("div");
      step1.appendChild(gHost);
      renderGoogleSignIn(gHost);
    }
    body.appendChild(step1);

    const step2 = document.createElement("div");
    step2.className = "frn-step-box";
    const h2 = document.createElement("h4");
    h2.textContent = T.step2Title;
    step2.appendChild(h2);

    if (state.licensed) {
      const okDiv = document.createElement("div");
      okDiv.className = "frn-active-ok";
      okDiv.textContent = T.activeBannerFmt(state.maskedSerial || "PRO");
      step2.appendChild(okDiv);
    } else {
      const shopP = document.createElement("p");
      shopP.style.margin = "0 0 6px";
      const s1 = document.createElement("span");
      s1.textContent = T.shopPrefix;
      const a = document.createElement("a");
      a.href = state.licenseShopUrl || DefaultGumroadUrl;
      a.target = "_blank";
      a.rel = "noopener";
      a.style.cssText = "color:#1a73e8;font-weight:700;";
      a.textContent = T.shopLinkText;
      const s2 = document.createElement("span");
      s2.textContent = T.shopAfter;
      shopP.appendChild(s1);
      shopP.appendChild(a);
      shopP.appendChild(s2);
      step2.appendChild(shopP);

      const guide = document.createElement("p");
      guide.style.cssText = "margin:0;font-size:12px;color:#5f5a52;";
      guide.textContent = state.authenticated ? T.keyGuideReady : T.keyGuideLoginFirst;
      step2.appendChild(guide);

      const kRow = document.createElement("div");
      kRow.className = "frn-key-row";
      const inp = document.createElement("input");
      inp.type = "text";
      inp.className = "frn-key-input";
      inp.placeholder = state.authenticated ? T.keyPhReady : T.keyPhLoginFirst;
      inp.disabled = !state.authenticated;
      const actBtn = document.createElement("button");
      actBtn.type = "button";
      actBtn.className = "frn-act-btn";
      actBtn.textContent = T.activateBtn;
      actBtn.disabled = !state.authenticated;
      actBtn.addEventListener("click", function () {
        submitLicenseKey(inp.value, actBtn);
      });
      kRow.appendChild(inp);
      kRow.appendChild(actBtn);
      step2.appendChild(kRow);
    }
    body.appendChild(step2);

    feedbackEl = document.createElement("div");
    feedbackEl.className = "frn-feedback";
    body.appendChild(feedbackEl);
  }

  function openLicenseModal(reasonText) {
    renderModalBody(reasonText || "");
    modalBackdropEl.classList.add("is-open");
  }

  function buildAuthHeaders(withJson) {
    const h = {};
    if (withJson) h["Content-Type"] = "application/json";
    if (state.sessionToken) h["Authorization"] = "Bearer " + state.sessionToken;
    return h;
  }

  function refreshServerStatus() {
    fetch(ApiBaseUrl + StatusPath, { headers: buildAuthHeaders(false) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        if (data.googleClientId) state.googleClientId = data.googleClientId;
        if (data.licenseShopUrl) state.licenseShopUrl = data.licenseShopUrl;
        if (typeof data.freeTrialMaxRecipes === "number") state.freeTrialMaxRecipes = data.freeTrialMaxRecipes;
        if (state.sessionToken) {
          state.authenticated = Boolean(data.authenticated);
          state.user = data.user || null;
          state.licensed = Boolean(data.licensed);
          state.maskedSerial = data.maskedSerial || "";
          if (!state.authenticated) state.sessionToken = "";
          saveCachedAuth();
        }
        refreshBadgeLabel();
      })
      .catch(function () {});
  }

  function submitGoogleToken(credential) {
    const T = txt();
    fetch(ApiBaseUrl + GoogleAuthPath, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: credential })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (!res.ok) {
          setFeedback((res.data && res.data.error) || "Sign-in error", true);
          return;
        }
        state.sessionToken = String(res.data.sessionToken || "");
        state.authenticated = true;
        state.user = res.data.user || null;
        state.licensed = Boolean(res.data.licensed);
        state.maskedSerial = res.data.maskedSerial || "";
        saveCachedAuth();
        refreshBadgeLabel();
        renderModalBody("");
        setFeedback(state.licensed ? T.msgAlreadyLicensed : T.msgLoggedInNeedKey, false);
      })
      .catch(function (err) {
        setFeedback(err.message || "Network error", true);
      });
  }

  function submitLicenseKey(rawKey, btnEl) {
    const T = txt();
    if (btnEl) btnEl.disabled = true;
    fetch(ApiBaseUrl + ActivatePath, {
      method: "POST",
      headers: buildAuthHeaders(true),
      body: JSON.stringify({ serialCode: rawKey })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, data: d }; }); })
      .then(function (res) {
        if (btnEl) btnEl.disabled = false;
        if (!res.ok) {
          setFeedback((res.data && res.data.error) || "Activation failed", true);
          return;
        }
        state.licensed = true;
        state.maskedSerial = res.data.maskedSerial || "";
        saveCachedAuth();
        refreshBadgeLabel();
        renderModalBody("");
        setFeedback(T.msgActivatedOk, false);
      })
      .catch(function (err) {
        if (btnEl) btnEl.disabled = false;
        setFeedback(err.message || "Network error", true);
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
  });
})();
