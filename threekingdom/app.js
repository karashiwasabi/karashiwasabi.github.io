"use strict";

/**
 * 『正史三國志』有料製品版 クライアントコントローラ（4言語・縦横切替リーダー × 大陸カラー白地図 × 小出しAPI連動）
 * - 全巻データは一切保持せず、必要な段落チャンクと登場箇所ページのみを Cloud Run API からオンデマンド取得する。
 * - 言語別の標準書字方向：日本語(ja)・繁体字(zh_tw)＝縦書き左右スクロール ／ 簡体字(zh_cn)・韓国語(ko)＝横書き上下スクロール。
 * - 全4言語で [縦/横]・[訳/(日のみ書き下し)/原文]・[裴注] のワンタップ切替と現在読書段落のアンカー保持を行う。
 */

(function () {
  // ==========================================================================
  // 定数定義（単位・役割明記、マジックナンバー禁止）
  // ==========================================================================
  const LangStorageKey = "threekingdom_pro_lang";
  const BookmarkStorageKey = "threekingdom_pro_bookmark";
  const LayersStorageKey = "threekingdom_pro_layers";
  const IndexSelectSentinel = "__index__";

  const MobileBreakpointPx = 860;
  const InitialMapCenterLatLng = [34.2, 113.5];
  const InitialMapZoomLevel = 6.0;
  const MinMapZoomLevel = 3.5;
  const MaxMapZoomLevel = 10.0;
  const DefaultWideMapBoundsLatLng = [[-16.6362, 22.5], [62.9152, 157.5]];
  const MapMaxBoundsViscosity = 0.92;
  const AutoFocusCityZoomLevel = 6.6;      // 第4段階（県・都市）クリック時の標準ズーム
  const AutoFocusSpotZoomLevel = 7.1;      // 第5段階（関・亭・局地）クリック時の標準ズーム
  const AutoFocusAreaMaxZoomLevel = 6.4;   // 第1〜3段階（大地域・州・郡）クリック時の最大ズーム
  const RightHalfOffsetRatio = 0.14;       // PC地図領域の右半分中央へピンを寄せるオフセット比率
  const PolylineSmoothFactor = 0.25;
  const ChaikinCutRatio = 0.23;
  const ChaikinIterations = 3;
  const CityZoneRadiusMeters = 11000;
  const SpotZoneRadiusMeters = 5500;
  const MetersPerDegreeLat = 111320.0;

  const SelectedPinRadiusPx = 7.5;
  const CityPinRadiusPx = 6.0;
  const SpotPinRadiusPx = 5.0;
  const TierLocalSpotValue = 5;

  // 密集地名の名札衝突回避定数（単位：px、選択中ピンを最優先し重なる非選択ラベルをホバー表示へ切り替える）
  const PinLabelCharWidthPx = 12;
  const PinLabelHorizontalPadPx = 14;
  const PinLabelHeightPx = 21;
  const PinLabelVerticalOffsetPx = 8;
  const PinLabelCollisionGapPx = 4;
  const PinDotCollisionRadiusPx = 8;

  // 十三州外4方角・海域の4言語表示辞書
  const OuterRegionI18n = {
    "東夷": { ja: "東夷", zh_tw: "東夷", zh_cn: "东夷", ko: "동이" },
    "西域": { ja: "西域", zh_tw: "西域", zh_cn: "西域", ko: "서역" },
    "北狄・塞外": { ja: "北狄・塞外", zh_tw: "北狄・塞外", zh_cn: "北狄·塞外", ko: "북적·새외" },
    "南蛮・南海": { ja: "南蛮・南海", zh_tw: "南蠻・南海", zh_cn: "南蛮·南海", ko: "남만·남해" },
    "東海・外洋": { ja: "東海", zh_tw: "東海", zh_cn: "东海", ko: "동해" },
    "広域": { ja: "", zh_tw: "", zh_cn: "", ko: "" }
  };

  const PinSelectedFillColor = "#d32f2f";
  const PinSelectedBorderColor = "#ffe082";
  const PinCityFillColor = "#1e293b";
  const PinCityBorderColor = "#ffffff";
  const PinSpotFillColor = "#f59e0b";
  const PinSpotBorderColor = "#2c1e14";

  const DefaultChunkFetchLimit = 8;        // 1回のチャンク取得段落数 [段落]
  const DefaultOccurrencesPageSize = 15;   // 1回の登場箇所取得件数 [件]
  const ScrollAnchorProbeOffsetPx = 72;    // 現在読書中の段落を判定する基準オフセット [px]
  const ScrollAutoFetchThresholdPx = 220;  // 末尾接近時の自動次チャンク取得閾値 [px]
  const ScrollDebounceMs = 160;
  const SearchInputDebounceMs = 200;

  const PaneZIndexRaster = "200";
  const PaneZIndexWater = "320";
  const PaneZIndexNature = "420";
  const PaneZIndexArea = "520";
  const PaneZIndexPin = "620";
  const PaneZIndexSelectedPin = "750";
  const PaneZIndexSelectedLabel = "760";

  // 4言語設定と標準書字方向（日・繁＝縦書き標準、簡・韓＝横書き標準）
  const Languages = [
    { code: "ja",    short: "日", htmlLang: "ja",      defaultDir: "vertical" },
    { code: "zh_tw", short: "繁", htmlLang: "zh-Hant", defaultDir: "vertical" },
    { code: "zh_cn", short: "簡", htmlLang: "zh-Hans", defaultDir: "horizontal" },
    { code: "ko",    short: "韓", htmlLang: "ko",      defaultDir: "horizontal" }
  ];

  // 4言語UI文言辞書（ボタンは簡潔・自然な1語中心、中黒造語や業界語ゼロ）
  const UiDict = {
    ja: {
      indexOption: "📑 登場人物・地名・官職 索引",
      volPrefix: "巻{v}　{t}",
      paraOption: "第{p}段　{t}",
      paraMeta: "第{p}段",
      dirVert: "縦",
      dirHoriz: "横",
      menuBtn: "☰ 表示",
      menuHeading: "本文の組み合わせ（複数選択可）",
      chkRaw: "原文（漢文）",
      chkKaki: "書き下し文",
      chkTrans: "現代語訳",
      chkPei: "裴松之注",
      tagRaw: "〔原文〕",
      tagKaki: "〔書き下し〕",
      tagTrans: "〔訳〕",
      modeTrans: "訳",
      modeKaki: "書き下し",
      modeRaw: "原文",
      badgeMain: "本文",
      badgePei: "裴注",
      returnBtn: "↩ 戻る",
      prevBtn: "↩ 前へ",
      mapBtn: "🗺️ 地図",
      indexBackBtn: "📑 索引",
      readBtn: "読む",
      moreBtn: "さらに表示",
      passBtnFree: "🔑 製品版",
      passBtnMember: "✓ 製品版",
      modernPrefix: "現在：",
      occHeader: "{n}（{c}件）",
      homonymNote: "同名異人：",
      searchPlaceholder: "🔍 名前・よみがな・地名・官職を検索",
      catPerson: "👤 人物",
      catPlace: "📍 地名",
      catOffice: "👑 官職",
      catSource: "📚 史料",
      countUnit: "{c}件",
      noMatch: "一致する項目はありません。",
      bookmarkTitle: "🔖 既読のしおり",
      bookmarkDesc: "{v}　第{p}段まで読んでいます。",
      bookmarkResumeBtn: "続きを読む",
      guideTitle: "🔍 検索・索引から調べる",
      guideDesc: "左（上）の索引から人物・地名・官職・引用史料を選ぶと、原典の登場箇所を連鎖して辿れます。地名を選ぶと大陸歴史白地図上で位置を表示します。",
      quickTryLabel: "すぐ試す：",
      volumesTitle: "📚 各巻の本編を通読する",
      nextChunkPrompt: "第{p}段以降を読み込みます。",
      lockedTitle: "🔒 製品版ライセンス（買い切り $8.00 / 1,200円・永久有効）のご案内",
      lockedDesc: "無料公開は巻34（蜀書四 二主妃子伝）のみです。一度ライセンスキーを解除すると、追加料金・自動更新なしで全巻・全4言語の本文と全登場箇所ループを永久にお読みいただけます。",
      expiredDesc: "製品版ライセンスを有効化すると全巻通読できます。",
      openPassBtn: "開く",
      passModalTitle: "正史三國志 製品版（買い切り $8.00 / 永久有効）",
      logoutBtn: "外す",
      serialStepTitle: "ライセンスキーを入力して全巻を解除（同時最大3台まで）",
      serialPlaceholder: "購入キーまたはシリアルを入力",
      activateBtn: "解除する",
      buyBtn: "購入する",
      activePassInfo: "✓ 製品版有効（キー: {k} ／ 利用端末: {c}/{m}台）",
      rateLimitError: "短時間に大量の取得が行われたため一時制限中です（{s}秒後に解除）。"
    },
    zh_tw: {
      indexOption: "📑 登場人物・地名・官職 索引",
      volPrefix: "卷{v}　{t}",
      paraOption: "第{p}段　{t}",
      paraMeta: "第{p}段",
      dirVert: "直",
      dirHoriz: "橫",
      menuBtn: "☰ 顯示",
      menuHeading: "正文顯示組合（可複選）",
      chkRaw: "原文（文言）",
      chkKaki: "訓讀",
      chkTrans: "白話譯文",
      chkPei: "裴松之注",
      tagRaw: "〔原文〕",
      tagKaki: "〔訓讀〕",
      tagTrans: "〔譯〕",
      modeTrans: "譯",
      modeKaki: "訓讀",
      modeRaw: "原文",
      badgeMain: "本文",
      badgePei: "裴注",
      returnBtn: "↩ 返回",
      prevBtn: "↩ 上一項",
      mapBtn: "🗺️ 地圖",
      indexBackBtn: "📑 索引",
      readBtn: "閱讀",
      moreBtn: "載入更多",
      passBtnFree: "🔑 正式版",
      passBtnMember: "✓ 正式版",
      modernPrefix: "今：",
      occHeader: "{n}（{c}處）",
      homonymNote: "同名異人：",
      searchPlaceholder: "🔍 搜尋姓名・地名・官職・史料",
      catPerson: "👤 人物",
      catPlace: "📍 地名",
      catOffice: "👑 官職",
      catSource: "📚 史料",
      countUnit: "{c}處",
      noMatch: "找不到相符的項目。",
      bookmarkTitle: "🔖 閱讀書籤",
      bookmarkDesc: "上次讀到：{v}　第{p}段",
      bookmarkResumeBtn: "繼續閱讀",
      guideTitle: "🔍 透過搜尋・索引查閱",
      guideDesc: "從左側（上方）索引點選人物、地名、官職或引用史料，即可串聯查閱原典所有出場段落；點選地名可於歷史地圖定位。",
      quickTryLabel: "快速體驗：",
      volumesTitle: "📚 通讀各卷正文",
      nextChunkPrompt: "載入第{p}段之後的正文。",
      lockedTitle: "🔒 正式版授權（買斷制 $8.00 / 永久有效）",
      lockedDesc: "免費公開僅限卷34（蜀書四 二主妃子傳）。啟用買斷制授權後（無自動續費），即可永久暢讀全卷四語正文與完整出場索引。",
      expiredDesc: "啟用正式版授權後即可閱讀全卷。",
      openPassBtn: "解鎖",
      passModalTitle: "正史三國志 正式版（買斷制 $8.00 / 永久有效）",
      logoutBtn: "移除",
      serialStepTitle: "貼上購買序號即可解鎖全卷（最多同時3台裝置）",
      serialPlaceholder: "貼上購買序號",
      activateBtn: "解鎖",
      buyBtn: "購買",
      activePassInfo: "✓ 正式版授權有效（序號: {k} ／ 裝置: {c}/{m}台）",
      rateLimitError: "短時間內請求過多，暫時限制存取（請於 {s} 秒後再試）。"
    },
    zh_cn: {
      indexOption: "📑 登场人物・地名・官职 索引",
      volPrefix: "卷{v}　{t}",
      paraOption: "第{p}段　{t}",
      paraMeta: "第{p}段",
      dirVert: "竖",
      dirHoriz: "横",
      menuBtn: "☰ 显示",
      menuHeading: "正文显示组合（可多选）",
      chkRaw: "原文（文言）",
      chkKaki: "训读",
      chkTrans: "白话译文",
      chkPei: "裴松之注",
      tagRaw: "〔原文〕",
      tagKaki: "〔训读〕",
      tagTrans: "〔译〕",
      modeTrans: "译",
      modeKaki: "训读",
      modeRaw: "原文",
      badgeMain: "本文",
      badgePei: "裴注",
      returnBtn: "↩ 返回",
      prevBtn: "↩ 上一项",
      mapBtn: "🗺️ 地图",
      indexBackBtn: "📑 索引",
      readBtn: "阅读",
      moreBtn: "加载更多",
      passBtnFree: "🔑 正式版",
      passBtnMember: "✓ 正式版",
      modernPrefix: "今：",
      occHeader: "{n}（{c}处）",
      homonymNote: "同名异人：",
      searchPlaceholder: "🔍 搜索姓名・地名・官职・史料",
      catPerson: "👤 人物",
      catPlace: "📍 地名",
      catOffice: "👑 官职",
      catSource: "📚 史料",
      countUnit: "{c}处",
      noMatch: "未找到匹配的项目。",
      bookmarkTitle: "🔖 阅读书签",
      bookmarkDesc: "上次读到：{v}　第{p}段",
      bookmarkResumeBtn: "继续阅读",
      guideTitle: "🔍 通过搜索・索引查阅",
      guideDesc: "从左侧（上方）索引点击人物、地名、官职或引用史料，即可串联查阅原典所有出场段落；点击地名可在历史地图上定位。",
      quickTryLabel: "快速体验：",
      volumesTitle: "📚 通读各卷正文",
      nextChunkPrompt: "加载第{p}段之后的正文。",
      lockedTitle: "🔒 正式版授权（买断制 $8.00 / 永久有效）",
      lockedDesc: "免费公开仅限卷34（蜀书四 二主妃子传）。激活买断制许可证后（无自动续费），即可永久畅读全卷四语正文与完整出场索引。",
      expiredDesc: "激活正式版许可证后即可阅读全卷。",
      openPassBtn: "解锁",
      passModalTitle: "正史三国志 正式版（买断制 $8.00 / 永久有效）",
      logoutBtn: "移除",
      serialStepTitle: "粘贴购买密钥即可解锁全卷（最多同时3台设备）",
      serialPlaceholder: "粘贴购买的许可证密钥",
      activateBtn: "解锁",
      buyBtn: "购买",
      activePassInfo: "✓ 正式版授权有效（密钥: {k} ／ 设备: {c}/{m}台）",
      rateLimitError: "短时间内请求过多，已暂时限制访问（请于 {s} 秒后重试）。"
    },
    ko: {
      indexOption: "📑 등장인물·지명·관직 색인",
      volPrefix: "권{v}　{t}",
      paraOption: "제{p}단　{t}",
      paraMeta: "제{p}단",
      dirVert: "세로",
      dirHoriz: "가로",
      menuBtn: "☰ 표시",
      menuHeading: "본문 표시 조합 (복수 선택)",
      chkRaw: "원문 (한문)",
      chkKaki: "훈독",
      chkTrans: "현대어 번역",
      chkPei: "배송지 주석 (배주)",
      tagRaw: "〔원문〕",
      tagKaki: "〔훈독〕",
      tagTrans: "〔번역〕",
      modeTrans: "번역",
      modeKaki: "훈독",
      modeRaw: "원문",
      badgeMain: "본문",
      badgePei: "배주",
      returnBtn: "↩ 돌아가기",
      prevBtn: "↩ 이전",
      mapBtn: "🗺️ 지도",
      indexBackBtn: "📑 색인",
      readBtn: "읽기",
      moreBtn: "더 보기",
      passBtnFree: "🔑 정식판",
      passBtnMember: "✓ 정식판",
      modernPrefix: "현재: ",
      occHeader: "{n} ({c}건)",
      homonymNote: "동명이인: ",
      searchPlaceholder: "🔍 이름·지명·관직·사료 검색",
      catPerson: "👤 인물",
      catPlace: "📍 지명",
      catOffice: "👑 관직",
      catSource: "📚 사료",
      countUnit: "{c}건",
      noMatch: "일치하는 항목이 없습니다.",
      bookmarkTitle: "🔖 읽던 책갈피",
      bookmarkDesc: "최근 읽은 위치: {v}　제{p}단",
      bookmarkResumeBtn: "이어 읽기",
      guideTitle: "🔍 검색·색인에서 찾기",
      guideDesc: "왼쪽(위쪽) 색인에서 인물·지명·관직·인용 사료를 선택하면 원전의 모든 등장 단락을 연쇄 탐색할 수 있으며, 지명을 누르면 역사 지도에서 위치를 표시합니다.",
      quickTryLabel: "바로 체험: ",
      volumesTitle: "📚 각 권 본문 통독하기",
      nextChunkPrompt: "제{p}단 이후 본문을 불러옵니다.",
      lockedTitle: "🔒 정식판 라이선스 (단건 구매 $8.00 / 영구 유효) 안내",
      lockedDesc: "무료 공개는 권34(촉서4 이주비자전) 1권뿐입니다. 라이선스 키를 한 번 해제하면 자동 결제 없이 전권 4개 국어 본문과 전체 등장 색인을 영구히 이용할 수 있습니다.",
      expiredDesc: "정식판 라이선스를 활성화하면 전권을 읽을 수 있습니다.",
      openPassBtn: "열기",
      passModalTitle: "정사 삼국지 정식판 (단건 구매 $8.00 / 영구 유효)",
      logoutBtn: "해제",
      serialStepTitle: "라이선스 키를 입력하면 전권이 열립니다 (최대 3대 동시 이용)",
      serialPlaceholder: "구매한 라이선스 키 입력",
      activateBtn: "해제",
      buyBtn: "구매",
      activePassInfo: "✓ 정식판 라이선스 유효 (키: {k} ／ 기기: {c}/{m}대)",
      rateLimitError: "단시간에 요청이 집중되어 일시 제한되었습니다 ({s}초 후 해제)."
    }
  };

  // ==========================================================================
  // アプリケーション状態
  // ==========================================================================
  const state = {
    lang: "ja",
    writingDir: "vertical",   // "vertical" | "horizontal"
    textLayers: {
      raw: true,
      kakikudashi: false,
      translation: true
    },
    showPeiNotes: true,
    readerMenuOpen: false,
    viewMode: "reader",       // "reader" | "index"

    auth: {
      authenticated: false,
      licensed: false,
      maskedSerial: "",
      activeDeviceCount: 0,
      maxDevices: 3,
      licenseShopUrl: "",
      freePreviewVolumeId: 34,
      freePreviewMaxPara: 8
    },

    volumes: [],
    volumeById: new Map(),
    naturalFeatures: [],
    placeCache: new Map(),

    currentVolId: 34,
    loadedRecords: [],
    recordById: new Map(),
    loadedMaxPara: 0,
    hasMoreChunks: false,
    nextChunkPara: null,
    nextRequiresLicense: false,
    isFetchingChunk: false,

    activeReadingRecId: "",
    savedReturnSpot: null,    // { volId, paraIndex, recId }
    focusedPlaceKey: "",
    currentParaPlaceKeys: [],

    // #glossaryModal 状態
    modalMode: "closed",      // "closed" | "loop" | "catalog"
    openedFromCatalog: false,
    currentLoop: null,        // { type, key, label, items, offset, totalCount, lockedCount, hasMoreAccessible, homonyms }
    loopHistory: [],
    activeCatalogCategory: "person",
    catalogQuery: ""
  };

  // ==========================================================================
  // ユーティリティ
  // ==========================================================================
  function t(key, params = {}) {
    const table = UiDict[state.lang] || UiDict.ja;
    let str = table[key] !== undefined ? table[key] : (UiDict.ja[key] || key);
    for (const [k, v] of Object.entries(params)) {
      str = str.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
    }
    return str;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatTypography(escapedStr) {
    if (state.writingDir !== "vertical") return escapedStr;
    return escapedStr.replace(/(?<![0-9A-Za-z])([0-9]{2})(?![0-9A-Za-z])/g, '<span class="tcy">$1</span>');
  }

  function detectInitialLang() {
    const urlLang = new URLSearchParams(window.location.search).get("lang");
    if (urlLang && Languages.some((l) => l.code === urlLang)) return urlLang;
    try {
      const saved = window.localStorage.getItem(LangStorageKey);
      if (saved && Languages.some((l) => l.code === saved)) return saved;
    } catch (_) {}
    const nav = String((navigator.languages && navigator.languages[0]) || navigator.language || "ja").toLowerCase();
    if (nav.startsWith("ko")) return "ko";
    if (nav.includes("tw") || nav.includes("hk") || nav.includes("hant")) return "zh_tw";
    if (nav.startsWith("zh")) return "zh_cn";
    return "ja";
  }

  function defaultDirectionForLang(langCode) {
    const cfg = Languages.find((l) => l.code === langCode);
    return cfg ? cfg.defaultDir : "vertical";
  }

  function saveBookmark(volId, paraIndex, recId) {
    try {
      window.localStorage.setItem(BookmarkStorageKey, JSON.stringify({ volId, paraIndex, recId }));
    } catch (_) {}
  }

  function loadBookmark() {
    try {
      const raw = window.localStorage.getItem(BookmarkStorageKey);
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  }

  const SessionTokenStorageKey = "threekingdom_pro_session_token";
  const ProductionOfficialHost = "wasabikarashi.com";
  const ProductionBackendOrigin = "https://threekingdom-pro-435629186234.asia-northeast1.run.app";
  const ProductionAssetBasePath = "/threekingdom";
  const isOfficialDomainHost = typeof window !== "undefined" &&
    window.location &&
    (window.location.hostname === ProductionOfficialHost || window.location.hostname === `www.${ProductionOfficialHost}`);
  const ApiBaseUrl = (
    typeof window.TK_PRO_API_BASE === "string"
      ? window.TK_PRO_API_BASE
      : (isOfficialDomainHost ? ProductionBackendOrigin : "")
  ).replace(/\/+$/, "");
  const AssetBasePath = (
    typeof window.TK_PRO_ASSET_BASE === "string"
      ? window.TK_PRO_ASSET_BASE
      : (isOfficialDomainHost ? ProductionAssetBasePath : "")
  ).replace(/\/+$/, "");

  function loadSessionToken() {
    try { return window.localStorage.getItem(SessionTokenStorageKey) || ""; } catch (_) { return ""; }
  }

  function saveSessionToken(token) {
    try {
      if (token) window.localStorage.setItem(SessionTokenStorageKey, String(token));
    } catch (_) {}
  }

  function clearSessionToken() {
    try { window.localStorage.removeItem(SessionTokenStorageKey); } catch (_) {}
  }

  async function apiFetchJson(url, options = {}) {
    const targetUrl = url.startsWith("http") ? url : `${ApiBaseUrl}${url}`;
    const mergedHeaders = Object.assign({}, options.headers || {});
    const savedToken = loadSessionToken();
    if (savedToken && !mergedHeaders.Authorization) {
      mergedHeaders.Authorization = `Bearer ${savedToken}`;
    }
    const fetchOpts = Object.assign(
      { credentials: ApiBaseUrl ? "omit" : "same-origin" },
      options,
      { headers: mergedHeaders }
    );
    const res = await fetch(targetUrl, fetchOpts);
    let data = null;
    try { data = await res.json(); } catch (_) { data = {}; }
    if (url === "/api/license/activate" && res.ok && data && data.sessionToken) {
      saveSessionToken(data.sessionToken);
    } else if (url === "/api/auth/logout" || (url === "/api/auth/status" && res.ok && data && data.licensed === false)) {
      clearSessionToken();
    }
    if (res.status === 429) {
      const retrySec = (data && data.retryAfterSec) || res.headers.get("Retry-After") || 60;
      throw Object.assign(new Error(t("rateLimitError", { s: retrySec })), { status: 429, data });
    }
    return { ok: res.ok, status: res.status, data };
  }

  function cachePlacesFromResponse(placesMapObj) {
    if (!placesMapObj || typeof placesMapObj !== "object") return;
    for (const [k, v] of Object.entries(placesMapObj)) {
      state.placeCache.set(k, v);
    }
  }

  // ==========================================================================
  // 1. 大陸カラー歴史白地図（Leaflet + Natural Earth CC0 + SRTM PD）
  // ==========================================================================
  const VEC = window.PD_EAST_ASIA_VECTORS;
  const wideMapBounds = (VEC && VEC.wide_image_bounds) ? VEC.wide_image_bounds : DefaultWideMapBoundsLatLng;
  const map = L.map("map", {
    center: InitialMapCenterLatLng,
    zoom: InitialMapZoomLevel,
    minZoom: MinMapZoomLevel,
    maxZoom: MaxMapZoomLevel,
    maxBounds: wideMapBounds,
    maxBoundsViscosity: MapMaxBoundsViscosity,
    zoomSnap: 0.25,
    preferCanvas: true,
    zoomControl: false
  });
  L.control.zoom({ position: "topright" }).addTo(map);
  map.attributionControl.setPrefix("");
  map.attributionControl.addAttribution("Natural Earth (CC0) / SRTM (PD)");

  map.createPane("rasterTerrainPane").style.zIndex = PaneZIndexRaster;
  map.createPane("waterVectorPane").style.zIndex = PaneZIndexWater;
  map.createPane("natureGuidePane").style.zIndex = PaneZIndexNature;
  map.createPane("areaOverlayPane").style.zIndex = PaneZIndexArea;
  map.createPane("pinPane").style.zIndex = PaneZIndexPin;
  map.createPane("selectedPinPane").style.zIndex = PaneZIndexSelectedPin;
  map.createPane("selectedLabelPane").style.zIndex = PaneZIndexSelectedLabel;

  const waterCanvas = L.canvas({ pane: "waterVectorPane", padding: 0.5 });
  if (VEC && VEC.wide_image_bounds) {
    L.imageOverlay(`${AssetBasePath}/map_assets/terrain_eurasia_wide.jpg`, VEC.wide_image_bounds, {
      pane: "rasterTerrainPane",
      interactive: false
    }).addTo(map);
  }
  if (VEC && VEC.image_bounds) {
    L.imageOverlay(`${AssetBasePath}/map_assets/terrain_strategic_color.jpg`, VEC.image_bounds, {
      pane: "rasterTerrainPane",
      interactive: false
    }).addTo(map);
  }

  const baseWaterGroup = L.layerGroup().addTo(map);
  const natureGuideGroup = L.layerGroup().addTo(map);
  const activeAreaGroup = L.layerGroup().addTo(map);
  const paraPinsGroup = L.layerGroup().addTo(map);

  function lonLatToLatLng(pts) {
    return pts.map((pt) => [pt[1], pt[0]]);
  }

  function smoothPolygonCorners(rawRing, iterations = ChaikinIterations, ratio = ChaikinCutRatio) {
    if (!Array.isArray(rawRing) || rawRing.length < 3) return rawRing;
    let pts = rawRing.slice();
    if (pts.length > 3 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) {
      pts = pts.slice(0, -1);
    }
    const keep = 1.0 - ratio;
    for (let it = 0; it < iterations; it++) {
      const next = [];
      for (let i = 0; i < pts.length; i++) {
        const p0 = pts[i];
        const p1 = pts[(i + 1) % pts.length];
        next.push([keep * p0[0] + ratio * p1[0], keep * p0[1] + ratio * p1[1]]);
        next.push([ratio * p0[0] + keep * p1[0], ratio * p0[1] + keep * p1[1]]);
      }
      pts = next;
    }
    return pts;
  }

  function buildSoftOrganicZone(lat, lng, radiusMeters) {
    const degLat = (radiusMeters / MetersPerDegreeLat) * 0.92;
    const degLng = (radiusMeters / (MetersPerDegreeLat * Math.cos((lat * Math.PI) / 180.0))) * 1.12;
    const wobble = [1.00, 1.05, 0.96, 1.04, 0.95, 1.02, 1.05, 0.94, 1.03, 0.97];
    const base = [];
    for (let i = 0; i < wobble.length; i++) {
      const ang = (i / wobble.length) * Math.PI * 2.0;
      base.push([lat + Math.sin(ang) * degLat * wobble[i], lng + Math.cos(ang) * degLng * wobble[i]]);
    }
    return smoothPolygonCorners(base, 2, 0.24);
  }

  function renderBaseWater() {
    if (!VEC) return;
    baseWaterGroup.clearLayers();
    const z = map.getZoom();
    const zs = z >= 8 ? 1.4 : (z >= 6.5 ? 1.15 : 0.95);
    const riverColor = "#246494";
    const lakeFill = "#5e9bc2";

    (VEC.land_polygons || []).forEach((poly) => {
      L.polyline(lonLatToLatLng(poly[0]), {
        renderer: waterCanvas, color: "#4a6b82", weight: 0.75, opacity: 0.72,
        smoothFactor: PolylineSmoothFactor, interactive: false
      }).addTo(baseWaterGroup);
    });

    (VEC.ne_rivers || []).forEach((rv) => {
      const w = (rv.rank <= 2 ? 2.4 : (rv.rank <= 4 ? 2.0 : (rv.rank <= 6 ? 1.45 : (rv.rank <= 7 ? 1.2 : 1.0)))) * zs;
      L.polyline(lonLatToLatLng(rv.coords), {
        renderer: waterCanvas, color: riverColor, weight: w, opacity: rv.rank <= 7 ? 0.90 : 0.78,
        lineCap: "round", lineJoin: "round", smoothFactor: PolylineSmoothFactor, interactive: false
      }).addTo(baseWaterGroup);
    });

    if (VEC.ancient_yellow_lower) {
      L.polyline(lonLatToLatLng(VEC.ancient_yellow_lower), {
        renderer: waterCanvas, color: riverColor, weight: 2.0 * zs, opacity: 0.90,
        lineCap: "round", lineJoin: "round", smoothFactor: PolylineSmoothFactor, interactive: false
      }).addTo(baseWaterGroup);
    }
    if (VEC.ancient_huai_lower) {
      L.polyline(lonLatToLatLng(VEC.ancient_huai_lower), {
        renderer: waterCanvas, color: riverColor, weight: 1.2 * zs, opacity: 0.88,
        lineCap: "round", lineJoin: "round", smoothFactor: PolylineSmoothFactor, interactive: false
      }).addTo(baseWaterGroup);
    }
    (VEC.ancient_lakes || []).forEach((lk) => {
      L.polygon(lonLatToLatLng(lk.ring), {
        renderer: waterCanvas, fillColor: lakeFill, fillOpacity: 0.95, color: riverColor, weight: 0.75,
        smoothFactor: PolylineSmoothFactor, interactive: false
      }).addTo(baseWaterGroup);
    });
    if (VEC.ancient_yunmeng_marsh) {
      L.polygon(lonLatToLatLng(VEC.ancient_yunmeng_marsh), {
        renderer: waterCanvas, fillColor: lakeFill, fillOpacity: 0.28, color: riverColor, weight: 0.8,
        dashArray: "4,4", smoothFactor: PolylineSmoothFactor, interactive: false
      }).addTo(baseWaterGroup);
    }
  }

  const MajorOverviewNatureKeys = new Set(["黄河", "長江", "秦嶺山脈", "太行山脈"]);
  const MidZoomNatureKeys = new Set([
    "黄河", "長江", "秦嶺山脈", "太行山脈",
    "淮水", "漢水", "渭水", "洞庭湖", "彭蠡沢", "大別山", "祁連山脈", "燕山山脈"
  ]);
  const NatureMidZoomThreshold = 6.15;
  const NatureDetailZoomThreshold = 7.15;

  function renderNatureGuideLabels() {
    natureGuideGroup.clearLayers();
    const z = map.getZoom();
    for (const feat of state.naturalFeatures) {
      const fKey = feat.key || (feat.name && feat.name.ja) || "";
      if (z < NatureMidZoomThreshold && !MajorOverviewNatureKeys.has(fKey)) continue;
      if (z < NatureDetailZoomThreshold && !MidZoomNatureKeys.has(fKey)) continue;
      const label = (feat.name && (feat.name[state.lang] || feat.name.ja)) || "";
      const isMt = feat.type === "mountain";
      L.marker([feat.lat, feat.lng], {
        pane: "natureGuidePane",
        interactive: false,
        icon: L.divIcon({
          className: "",
          html: `<div class="${isMt ? "nat-mt-label" : "nat-water-label"}">${escapeHtml(label)}</div>`,
          iconSize: [120, 18],
          iconAnchor: [60, 9]
        })
      }).addTo(natureGuideGroup);
    }
  }
  map.on("zoomend", renderNatureGuideLabels);

  function getPlaceDisplayName(p) {
    if (!p) return "";
    return (p.labels && (p.labels[state.lang] || p.labels.ja)) || p.key;
  }

  function getPlaceModernText(p) {
    if (!p || !p.moderns) return "";
    return p.moderns[state.lang] || p.moderns.ja || "";
  }

  function boxesOverlap(a, b, gapPx) {
    return !(
      a.right + gapPx < b.left ||
      a.left - gapPx > b.right ||
      a.bottom + gapPx < b.top ||
      a.top - gapPx > b.bottom
    );
  }

  function translateRegionLabel(rawRegion) {
    if (!rawRegion) return "";
    const hit = OuterRegionI18n[rawRegion];
    if (hit) return hit[state.lang] !== undefined ? hit[state.lang] : hit.ja;
    const cached = state.placeCache.get(rawRegion);
    return cached ? getPlaceDisplayName(cached) : rawRegion;
  }

  function drawParagraphPins() {
    paraPinsGroup.clearLayers();
    const rawKeys = Array.from(new Set(state.currentParaPlaceKeys.concat(state.focusedPlaceKey ? [state.focusedPlaceKey] : [])));
    const validItems = [];
    for (const k of rawKeys) {
      const p = state.placeCache.get(k);
      if (!p || typeof p.lat !== "number" || typeof p.lng !== "number" || p.isArea || p.isRiver) continue;
      validItems.push({ key: k, place: p, isSel: k === state.focusedPlaceKey });
    }

    // 選択中ピンを絶対最優先（先頭）、残りは階層順（tier昇順）に並べて名札の配置枠を確保する
    validItems.sort((a, b) => {
      if (a.isSel !== b.isSel) return a.isSel ? -1 : 1;
      const ta = typeof a.place.tier === "number" ? a.place.tier : 4;
      const tb = typeof b.place.tier === "number" ? b.place.tier : 4;
      return ta - tb;
    });

    // 全ピンの丸印座標を先に控え、他のピンの丸印自体を名札が覆い隠さないようにする
    const pinDotBoxes = validItems.map((it) => {
      const pt = map.latLngToContainerPoint([it.place.lat, it.place.lng]);
      return {
        key: it.key,
        pt,
        box: {
          left: pt.x - PinDotCollisionRadiusPx,
          right: pt.x + PinDotCollisionRadiusPx,
          top: pt.y - PinDotCollisionRadiusPx,
          bottom: pt.y + PinDotCollisionRadiusPx
        }
      };
    });
    const ptByKey = new Map(pinDotBoxes.map((d) => [d.key, d.pt]));
    const occupiedBoxes = [];

    for (const it of validItems) {
      const k = it.key;
      const p = it.place;
      const isSel = it.isSel;
      const isSpot = p.tier === TierLocalSpotValue;
      const fill = isSel ? PinSelectedFillColor : (isSpot ? PinSpotFillColor : PinCityFillColor);
      const border = isSel ? PinSelectedBorderColor : (isSpot ? PinSpotBorderColor : PinCityBorderColor);

      const marker = L.circleMarker([p.lat, p.lng], {
        pane: isSel ? "selectedPinPane" : "pinPane",
        radius: isSel ? SelectedPinRadiusPx : (isSpot ? SpotPinRadiusPx : CityPinRadiusPx),
        fillColor: fill,
        color: border,
        weight: isSel ? 2.2 : 1.8,
        fillOpacity: 0.97
      }).addTo(paraPinsGroup);

      const dispName = getPlaceDisplayName(p);
      const pt = ptByKey.get(k);
      const halfW = Math.round((dispName.length * PinLabelCharWidthPx + PinLabelHorizontalPadPx) * 0.5);
      const candBox = isSel
        ? {
            left: pt.x - halfW,
            right: pt.x + halfW,
            top: pt.y - PinLabelVerticalOffsetPx - PinLabelHeightPx,
            bottom: pt.y - PinLabelVerticalOffsetPx
          }
        : {
            left: pt.x - halfW,
            right: pt.x + halfW,
            top: pt.y + PinLabelVerticalOffsetPx,
            bottom: pt.y + PinLabelVerticalOffsetPx + PinLabelHeightPx
          };

      let showPermanent = isSel;
      if (!isSel) {
        const hitsPlacedLabel = occupiedBoxes.some((ob) => boxesOverlap(candBox, ob, PinLabelCollisionGapPx));
        const hitsOtherPinDot = pinDotBoxes.some((db) => db.key !== k && boxesOverlap(candBox, db.box, 1));
        showPermanent = !hitsPlacedLabel && !hitsOtherPinDot;
      }
      if (showPermanent) {
        occupiedBoxes.push(candBox);
      }

      const cls = ["pin-tag"];
      if (isSpot) cls.push("spot-tier5");
      if (isSel) cls.push("selected");
      marker.bindTooltip(`<span class="${cls.join(" ")}">${escapeHtml(dispName)}</span>`, {
        permanent: showPermanent,
        direction: isSel || !showPermanent ? "top" : "bottom",
        offset: [0, isSel || !showPermanent ? -7 : 7],
        className: "transparent-tooltip",
        pane: isSel ? "selectedLabelPane" : "pinPane"
      });
      marker.on("click", () => focusPlaceOnMap(k, true));
    }
  }

  /** 地図の右半分（50%〜100%）中央へピンを配置し、左下の #mapToast と重ならないようにする */
  function setMapViewInRightHalf(lat, lng, targetZoom) {
    const size = map.getSize();
    const isMobile = window.innerWidth <= MobileBreakpointPx;
    const offsetX = isMobile ? 0 : Math.round(size.x * RightHalfOffsetRatio);
    const pt = map.project([lat, lng], targetZoom);
    const shifted = map.unproject(pt.subtract([offsetX, 0]), targetZoom);
    map.setView(shifted, targetZoom, { animate: true, duration: 0.38 });
  }

  async function focusPlaceOnMap(placeKey, showToast = true) {
    if (!placeKey) return;
    if (!state.placeCache.has(placeKey)) {
      try {
        const res = await apiFetchJson(`/api/place?key=${encodeURIComponent(placeKey)}`);
        if (res.ok && res.data && res.data.places) {
          cachePlacesFromResponse(res.data.places);
        }
      } catch (_) {}
    }
    const p = state.placeCache.get(placeKey);
    if (!p) return;

    closeGlossaryModal();
    state.focusedPlaceKey = placeKey;
    activeAreaGroup.clearLayers();

    // 点ピン（県・局地・単独山）を選んだときのみ、所属する親郡（または親州）の角丸破線枠を添える
    // ※郡・州・大地域（p.isArea）自体を選んだときに上位の州全体・天下全体の巨大枠を重ねると範囲を誤認するため非表示とする
    const parentKey = (!p.isArea && !p.isRiver) ? (p.parentArea || p.province) : "";
    if (parentKey && parentKey !== placeKey) {
      const parentObj = state.placeCache.get(parentKey);
      if (parentObj && Array.isArray(parentObj.polygon) && parentObj.polygon.length >= 3) {
        const parentPoly = L.polygon(smoothPolygonCorners(parentObj.polygon), {
          pane: "areaOverlayPane", color: "#4e342e", weight: 1.5, dashArray: "6,5",
          lineJoin: "round", fillOpacity: 0.0, interactive: false
        }).addTo(activeAreaGroup);
        L.marker(parentPoly.getBounds().getNorthEast(), {
          pane: "areaOverlayPane", interactive: false,
          icon: L.divIcon({
            className: "",
            html: `<span class="parent-outline-tag">${escapeHtml(getPlaceDisplayName(parentObj))}</span>`,
            iconSize: [84, 18], iconAnchor: [42, 9]
          })
        }).addTo(activeAreaGroup);
      }
    }

    if (p.isRiver && Array.isArray(p.riverCoords) && p.riverCoords.length >= 2) {
      L.polyline(p.riverCoords, {
        pane: "areaOverlayPane", color: "#ffeb3b", weight: 6.0, opacity: 0.55, interactive: false
      }).addTo(activeAreaGroup);
      const line = L.polyline(p.riverCoords, {
        pane: "selectedPinPane", color: "#0288d1", weight: 2.8, opacity: 0.95, interactive: false
      }).addTo(activeAreaGroup);
      map.fitBounds(line.getBounds(), { padding: [30, 30], maxZoom: AutoFocusAreaMaxZoomLevel });
    } else if (Array.isArray(p.polygon) && p.polygon.length >= 3) {
      const poly = L.polygon(smoothPolygonCorners(p.polygon), {
        pane: "areaOverlayPane", color: "#b71c1c", weight: 2.5, lineJoin: "round",
        fillColor: "#fff8e1", fillOpacity: 0.10, interactive: false
      }).addTo(activeAreaGroup);
      L.marker(poly.getBounds().getCenter(), {
        pane: "selectedLabelPane", interactive: false,
        icon: L.divIcon({
          className: "",
          html: `<span class="area-tag">${escapeHtml(getPlaceDisplayName(p))}</span>`,
          iconSize: [120, 22], iconAnchor: [60, 11]
        })
      }).addTo(activeAreaGroup);
      map.fitBounds(poly.getBounds(), { padding: [30, 30], maxZoom: AutoFocusAreaMaxZoomLevel, animate: true });
    } else if (typeof p.lat === "number" && typeof p.lng === "number") {
      const isSpot = p.tier === TierLocalSpotValue;
      const rad = isSpot ? SpotZoneRadiusMeters : CityZoneRadiusMeters;
      L.polygon(buildSoftOrganicZone(p.lat, p.lng, rad), {
        pane: "areaOverlayPane", color: "#c62828", weight: 1.8, dashArray: "5,3",
        fillColor: "#ffecb3", fillOpacity: 0.10, interactive: false
      }).addTo(activeAreaGroup);
      setMapViewInRightHalf(p.lat, p.lng, isSpot ? AutoFocusSpotZoomLevel : AutoFocusCityZoomLevel);
    }

    drawParagraphPins();

    if (showToast) {
      const MinTierForParentSuffix = 3; // 第3段階（郡・県・局地）のみ親枠名を括弧併記し、大地域・州（第1〜2段階）の自己重複を防ぐ
      const toastEl = document.getElementById("mapToast");
      const selfDisp = getPlaceDisplayName(p);
      const showParentSuffix = typeof p.tier === "number" ? p.tier >= MinTierForParentSuffix : !p.isArea;
      const parentObj = (showParentSuffix && parentKey) ? state.placeCache.get(parentKey) : null;
      const parentDisp = parentObj ? getPlaceDisplayName(parentObj) : (showParentSuffix && p.province ? translateRegionLabel(p.province) : "");
      const provStr = (parentDisp && parentDisp !== selfDisp && parentDisp !== p.key)
        ? `（${escapeHtml(parentDisp)}）`
        : "";
      const mod = getPlaceModernText(p).replace(/^(?:現在の|現在[：:]\s*|今[：:]?\s*|현재의\s+|현재[：:]\s*)/, "");
      const modernHtml = mod ? `<div style="color:#d7ccc8;font-size:0.71rem;margin-top:2px;">${escapeHtml(t("modernPrefix"))}${escapeHtml(mod)}</div>` : "";
      toastEl.innerHTML =
        `<div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">` +
          `<strong>📍 ${escapeHtml(getPlaceDisplayName(p))}${provStr}</strong>` +
          `<button type="button" id="closeToastBtn" style="background:none;border:none;color:#ccc;cursor:pointer;">✕</button>` +
        `</div>${modernHtml}`;
      toastEl.style.display = "block";
      const closeBtn = document.getElementById("closeToastBtn");
      if (closeBtn) closeBtn.onclick = () => { toastEl.style.display = "none"; };
    } else {
      const toastEl = document.getElementById("mapToast");
      if (toastEl) toastEl.style.display = "none";
    }
  }

  map.on("zoomend", () => {
    renderBaseWater();
    drawParagraphPins();
  });
  window.addEventListener("resize", () => map.invalidateSize());

  // ==========================================================================
  // 2. 本文タグ描画・現在読書アンカー算出・チャンク小出しリーダー
  // ==========================================================================
  const InlineTagRe = /\{\{(place|office|person|source):([^|}]+)\|([^}]+)\}\}?/g;

  function loadSavedLayers() {
    try {
      const rawJson = window.localStorage.getItem(LayersStorageKey);
      if (!rawJson) return;
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === "object") {
        if (typeof parsed.raw === "boolean") state.textLayers.raw = parsed.raw;
        if (typeof parsed.kakikudashi === "boolean") state.textLayers.kakikudashi = parsed.kakikudashi;
        if (typeof parsed.translation === "boolean") state.textLayers.translation = parsed.translation;
        if (typeof parsed.pei === "boolean") state.showPeiNotes = parsed.pei;
        if (!state.textLayers.raw && !state.textLayers.kakikudashi && !state.textLayers.translation) {
          state.textLayers.translation = true;
        }
      }
    } catch (_) {}
  }

  function saveLayersState() {
    try {
      window.localStorage.setItem(LayersStorageKey, JSON.stringify({
        raw: state.textLayers.raw,
        kakikudashi: state.textLayers.kakikudashi,
        translation: state.textLayers.translation,
        pei: state.showPeiNotes
      }));
    } catch (_) {}
  }

  /** 現在有効なテキスト種別を「原文 → 書き下し → 訳」の古典正統順で返す（空配列にならないよう安全補完） */
  function getEffectiveLayerKinds() {
    const kinds = [];
    if (state.textLayers.raw) kinds.push("raw");
    if (state.lang === "ja" && state.textLayers.kakikudashi) kinds.push("kakikudashi");
    if (state.textLayers.translation) kinds.push("translation");
    if (kinds.length === 0) kinds.push("translation");
    return kinds;
  }

  function getLayerTagLabel(kind) {
    if (kind === "raw") return t("tagRaw");
    if (kind === "kakikudashi") return t("tagKaki");
    return t("tagTrans");
  }

  function pickTextForKind(textsObj, kind) {
    if (!textsObj) return "";
    if (kind === "raw") return textsObj.raw || "";
    if (kind === "kakikudashi") return textsObj.kakikudashi || "";
    return textsObj.translation || textsObj.raw || "";
  }

  function renderMultiLayerReaderHtml(textsObj, recId) {
    const kinds = getEffectiveLayerKinds();
    const showBadge = kinds.length > 1;
    return kinds.map((kind) => {
      const txt = pickTextForKind(textsObj, kind);
      if (!txt) return "";
      const prefix = showBadge
        ? `<span class="layer-inline-tag tag-${kind}">${escapeHtml(getLayerTagLabel(kind))}</span>`
        : "";
      return `<div class="rec-text-layer layer-${kind}">${prefix}${renderReaderTaggedHtml(txt, recId)}</div>`;
    }).filter(Boolean).join("");
  }

  function renderMultiLayerLoopHtml(textsObj, hitType, hitKey) {
    const kinds = getEffectiveLayerKinds();
    const showBadge = kinds.length > 1;
    return kinds.map((kind) => {
      const txt = pickTextForKind(textsObj, kind);
      if (!txt) return "";
      const prefix = showBadge
        ? `<span class="layer-inline-tag tag-${kind}">${escapeHtml(getLayerTagLabel(kind))}</span> `
        : "";
      return `<div class="loop-layer-block layer-${kind}">${prefix}${renderHorizontalLoopTaggedHtml(txt, hitType, hitKey)}</div>`;
    }).filter(Boolean).join("");
  }

  function renderReaderTaggedHtml(taggedStr, recId) {
    if (!taggedStr) return "";
    InlineTagRe.lastIndex = 0;
    let out = "";
    let lastIdx = 0;
    let m;
    while ((m = InlineTagRe.exec(taggedStr)) !== null) {
      out += formatTypography(escapeHtml(taggedStr.slice(lastIdx, m.index)));
      const tType = m[1];
      const tKey = m[2];
      const tSurf = m[3];
      out += `<span class="inl-${tType}" data-tag-type="${escapeHtml(tType)}" data-tag-key="${escapeHtml(tKey)}" data-rec-id="${escapeHtml(recId)}">${formatTypography(escapeHtml(tSurf))}</span>`;
      lastIdx = InlineTagRe.lastIndex;
    }
    out += formatTypography(escapeHtml(taggedStr.slice(lastIdx)));
    return out;
  }

  function findVisibleAnchorRecordId() {
    const vp = document.getElementById("readerViewport");
    const blocks = vp.querySelectorAll(".rec-block");
    if (blocks.length === 0) return state.activeReadingRecId;
    const vpRect = vp.getBoundingClientRect();

    let bestId = state.activeReadingRecId;
    let bestDist = Infinity;

    if (state.writingDir === "vertical") {
      const probeX = vpRect.right - ScrollAnchorProbeOffsetPx;
      blocks.forEach((bl) => {
        const r = bl.getBoundingClientRect();
        if (r.left <= probeX && r.right >= probeX) {
          bestId = bl.dataset.recId;
          bestDist = 0;
        } else {
          const dist = Math.min(Math.abs(r.right - probeX), Math.abs(r.left - probeX));
          if (dist < bestDist) {
            bestDist = dist;
            bestId = bl.dataset.recId;
          }
        }
      });
    } else {
      const probeY = vpRect.top + ScrollAnchorProbeOffsetPx;
      blocks.forEach((bl) => {
        const r = bl.getBoundingClientRect();
        if (r.top <= probeY && r.bottom >= probeY) {
          bestId = bl.dataset.recId;
          bestDist = 0;
        } else {
          const dist = Math.min(Math.abs(r.top - probeY), Math.abs(r.bottom - probeY));
          if (dist < bestDist) {
            bestDist = dist;
            bestId = bl.dataset.recId;
          }
        }
      });
    }
    return bestId;
  }

  function scrollRecordIntoReaderView(recId, smooth = false) {
    if (!recId) return;
    const el = document.getElementById(`rec-${recId}`);
    if (!el) return;
    const behavior = smooth ? "smooth" : "instant";
    if (state.writingDir === "vertical") {
      el.scrollIntoView({ behavior, inline: "start", block: "nearest" });
    } else {
      el.scrollIntoView({ behavior, block: "start", inline: "nearest" });
    }
  }

  function renderReaderViewport(preserveRecId = "") {
    const vp = document.getElementById("readerViewport");
    vp.classList.toggle("is-vertical", state.writingDir === "vertical");
    vp.classList.toggle("is-horizontal", state.writingDir === "horizontal");

    const visibleRecs = state.loadedRecords.filter((r) => state.showPeiNotes || r.type !== "裴注");
    const cardsHtml = visibleRecs.map((rec) => {
      const isPei = rec.type === "裴注";
      const isAct = rec.id === state.activeReadingRecId;
      const bodyHtml = renderMultiLayerReaderHtml(rec.texts, rec.id);
      const paraText = formatTypography(escapeHtml(t("paraMeta", { p: rec.paraIndex })));
      return (
        `<article class="rec-block ${isPei ? "is-pei" : ""} ${isAct ? "active-reading" : ""}" id="rec-${escapeHtml(rec.id)}" data-rec-id="${escapeHtml(rec.id)}" data-para="${rec.paraIndex}">` +
          `<div class="rec-meta">` +
            `<span class="rec-badge ${isPei ? "pei" : "main"}">${escapeHtml(isPei ? t("badgePei") : t("badgeMain"))}</span>` +
            `<span>${paraText}</span>` +
          `</div>` +
          `<div class="rec-body">${bodyHtml}</div>` +
        `</article>`
      );
    }).join("");

    let tailHtml = "";
    if (state.hasMoreChunks && state.nextChunkPara) {
      if (state.nextRequiresLicense && !state.auth.licensed) {
        const desc = state.auth.expired
          ? t("expiredDesc")
          : t("lockedDesc", { m: state.auth.freePreviewMaxPara });
        tailHtml =
          `<div class="chunk-tail-box">` +
            `<strong>${escapeHtml(t("lockedTitle"))}</strong>` +
            `<p style="margin-top:6px;">${escapeHtml(desc)}</p>` +
            `<button type="button" class="action-primary-btn" id="tailOpenPassBtn">${escapeHtml(t("openPassBtn"))}</button>` +
          `</div>`;
      } else {
        tailHtml =
          `<div class="chunk-tail-box">` +
            `<div>${escapeHtml(t("nextChunkPrompt", { p: state.nextChunkPara }))}</div>` +
            `<button type="button" class="action-secondary-btn" id="tailLoadMoreChunkBtn">${escapeHtml(t("moreBtn"))}</button>` +
          `</div>`;
      }
    }

    vp.innerHTML = cardsHtml + tailHtml;

    const openPassBtn = document.getElementById("tailOpenPassBtn");
    if (openPassBtn) openPassBtn.onclick = () => openPassDialog();
    const moreBtn = document.getElementById("tailLoadMoreChunkBtn");
    if (moreBtn) moreBtn.onclick = () => fetchAndAppendChunk(state.nextChunkPara);

    if (preserveRecId) {
      scrollRecordIntoReaderView(preserveRecId, false);
    }
  }

  // 段落初期表示時、具体地点・河川・個別地域がある場合は超広域王朝語（中国・魏・漢等）へのフォーカス奪取を防ぐセット
  const BroadEmpireFallbackKeys = new Set([
    "天下", "中国", "中原", "中夏", "九州", "四海",
    "漢", "魏", "蜀", "呉", "晋", "秦", "周", "殷", "商_殷", "夏"
  ]);

  function pickInitialParagraphPlaceKey(placeKeys) {
    if (!Array.isArray(placeKeys) || placeKeys.length === 0) return "";
    const pointKey = placeKeys.find((k) => {
      const p = state.placeCache.get(k);
      return p && typeof p.lat === "number" && !p.isArea && !p.isRiver;
    });
    if (pointKey) return pointKey;

    const riverKey = placeKeys.find((k) => {
      const p = state.placeCache.get(k);
      return p && p.isRiver;
    });
    if (riverKey) return riverKey;

    const specificAreaKey = placeKeys.find((k) => !BroadEmpireFallbackKeys.has(k));
    return specificAreaKey || placeKeys[0];
  }

  function activateReadingRecord(recId, syncMapPins = true) {
    const rec = state.recordById.get(recId);
    if (!rec) return;
    state.activeReadingRecId = recId;
    document.querySelectorAll(".rec-block").forEach((el) => {
      el.classList.toggle("active-reading", el.dataset.recId === recId);
    });

    const paraSel = document.getElementById("paraSelect");
    if (paraSel && String(paraSel.value) !== String(rec.paraIndex)) {
      paraSel.value = String(rec.paraIndex);
    }
    saveBookmark(rec.volId, rec.paraIndex, rec.id);

    if (syncMapPins) {
      if (Array.isArray(rec.placeKeys) && rec.placeKeys.length > 0) {
        state.currentParaPlaceKeys = rec.placeKeys.slice();
        const firstPin = pickInitialParagraphPlaceKey(rec.placeKeys);
        if (firstPin && state.modalMode === "closed") {
          focusPlaceOnMap(firstPin, false);
        } else {
          drawParagraphPins();
        }
      } else {
        state.currentParaPlaceKeys = [];
        state.focusedPlaceKey = "";
        activeAreaGroup.clearLayers();
        drawParagraphPins();
        const toastEl = document.getElementById("mapToast");
        if (toastEl) toastEl.style.display = "none";
      }
    }
  }

  /** 指定巻・開始段落から小出しチャンクをロードする（reset=true で新規巻頭から置換） */
  async function loadChunkRange(volId, fromPara, reset = false) {
    if (state.isFetchingChunk) return false;
    state.isFetchingChunk = true;
    try {
      const url = `/api/chunks?vol=${volId}&from_para=${fromPara}&limit=${DefaultChunkFetchLimit}&lang=${encodeURIComponent(state.lang)}`;
      const res = await apiFetchJson(url);
      if (res.status === 403 && res.data && res.data.requiresLicense) {
        openPassDialog(res.data.error);
        return false;
      }
      if (!res.ok) return false;

      const d = res.data;
      cachePlacesFromResponse(d.places);

      if (reset) {
        state.currentVolId = volId;
        state.loadedRecords = [];
        state.recordById.clear();
        state.loadedMaxPara = 0;
      }

      for (const rec of d.records || []) {
        if (!state.recordById.has(rec.id)) {
          state.loadedRecords.push(rec);
        } else {
          const idx = state.loadedRecords.findIndex((x) => x.id === rec.id);
          if (idx >= 0) state.loadedRecords[idx] = rec;
        }
        state.recordById.set(rec.id, rec);
      }
      state.loadedRecords.sort((a, b) => (a.paraIndex - b.paraIndex) || a.id.localeCompare(b.id));
      state.loadedMaxPara = Math.max(state.loadedMaxPara, d.toPara || fromPara);
      state.hasMoreChunks = Boolean(d.hasMore);
      state.nextChunkPara = d.nextPara;
      state.nextRequiresLicense = Boolean(d.nextRequiresLicense);
      return true;
    } catch (err) {
      alert(err.message || "読み込みエラーが発生しました。");
      return false;
    } finally {
      state.isFetchingChunk = false;
    }
  }

  async function fetchAndAppendChunk(nextPara) {
    if (!nextPara) return;
    const anchor = findVisibleAnchorRecordId();
    const ok = await loadChunkRange(state.currentVolId, nextPara, false);
    if (ok) renderReaderViewport(anchor);
  }

  /** 指定した巻・段落（および特定カードID）へ移動する（未ロード範囲なら該当チャンクをオンデマンド取得） */
  async function navigateToParagraph(volId, paraIndex, targetRecId = "", saveReturn = false) {
    if (saveReturn && state.viewMode === "reader" && state.activeReadingRecId) {
      const curRec = state.recordById.get(state.activeReadingRecId);
      if (curRec) {
        state.savedReturnSpot = { volId: curRec.volId, paraIndex: curRec.paraIndex, recId: curRec.id };
        const retBtn = document.getElementById("returnSpotBtn");
        retBtn.textContent = t("returnBtn");
        retBtn.style.display = "inline-block";
      }
    }

    switchViewMode("reader");
    const needFetch = (volId !== state.currentVolId) || !state.loadedRecords.some((r) => r.paraIndex === paraIndex);
    if (needFetch) {
      const ok = await loadChunkRange(volId, paraIndex, true);
      if (!ok) return;
      renderNavSelects();
    }

    const matchRec = (targetRecId && state.recordById.get(targetRecId)) ||
      state.loadedRecords.find((r) => r.paraIndex === paraIndex) ||
      state.loadedRecords[0];

    if (!matchRec) return;
    if (matchRec.type === "裴注" && !state.showPeiNotes) {
      state.showPeiNotes = true;
      syncToolbarActiveStates();
    }

    closeGlossaryModal();
    renderReaderViewport(matchRec.id);
    activateReadingRecord(matchRec.id, true);
  }

  // ==========================================================================
  // 3. 左ペイン（#glossaryModal）：原典登場箇所ループ ＆ 総合索引
  // ==========================================================================
  function renderHorizontalLoopTaggedHtml(taggedStr, hitType, hitKey) {
    if (!taggedStr) return "";
    InlineTagRe.lastIndex = 0;
    let out = "";
    let lastIdx = 0;
    let m;
    while ((m = InlineTagRe.exec(taggedStr)) !== null) {
      out += escapeHtml(taggedStr.slice(lastIdx, m.index));
      const tType = m[1];
      const tKey = m[2];
      const tSurf = m[3];
      if (tType === hitType && tKey === hitKey) {
        out += `<span class="loop-hit-highlight">${escapeHtml(tSurf)}</span>`;
      } else {
        out += `<span class="h-link ${tType}" data-tag-type="${escapeHtml(tType)}" data-tag-key="${escapeHtml(tKey)}">${escapeHtml(tSurf)}</span>`;
      }
      lastIdx = InlineTagRe.lastIndex;
    }
    out += escapeHtml(taggedStr.slice(lastIdx));
    return out;
  }

  async function openOccurrenceLoop(catType, itemKey, pushHistory = true) {
    if (catType === "place") {
      focusPlaceOnMap(itemKey, true);
      return;
    }

    if (pushHistory && state.currentLoop && (state.currentLoop.type !== catType || state.currentLoop.key !== itemKey)) {
      state.loopHistory.push({ type: state.currentLoop.type, key: state.currentLoop.key });
    }

    try {
      const url = `/api/occurrences?type=${encodeURIComponent(catType)}&key=${encodeURIComponent(itemKey)}&lang=${encodeURIComponent(state.lang)}&offset=0&limit=${DefaultOccurrencesPageSize}`;
      const res = await apiFetchJson(url);
      if (!res.ok) return;
      const d = res.data;
      cachePlacesFromResponse(d.places);

      state.currentLoop = {
        type: catType,
        key: itemKey,
        label: d.label,
        homonyms: d.homonyms || [],
        items: d.items || [],
        offset: (d.items || []).length,
        totalCount: d.totalCount || 0,
        lockedCount: d.lockedCount || 0,
        hasMoreAccessible: Boolean(d.hasMoreAccessible)
      };
      state.modalMode = "loop";
      paintLoopDrawer();
    } catch (err) {
      alert(err.message);
    }
  }

  async function loadMoreOccurrences() {
    if (!state.currentLoop || !state.currentLoop.hasMoreAccessible) return;
    const cur = state.currentLoop;
    try {
      const url = `/api/occurrences?type=${encodeURIComponent(cur.type)}&key=${encodeURIComponent(cur.key)}&lang=${encodeURIComponent(state.lang)}&offset=${cur.offset}&limit=${DefaultOccurrencesPageSize}`;
      const res = await apiFetchJson(url);
      if (!res.ok) return;
      const d = res.data;
      cachePlacesFromResponse(d.places);
      cur.items = cur.items.concat(d.items || []);
      cur.offset = cur.items.length;
      cur.hasMoreAccessible = Boolean(d.hasMoreAccessible);
      paintLoopDrawer(true);
    } catch (err) {
      alert(err.message);
    }
  }

  function paintLoopDrawer(preserveScroll = false) {
    const modal = document.getElementById("glossaryModal");
    const loopPanel = document.getElementById("loopPanel");
    const catalogPanel = document.getElementById("catalogPanel");
    loopPanel.style.display = "flex";
    catalogPanel.style.display = "none";
    modal.classList.add("is-open");

    const cur = state.currentLoop;
    if (!cur) return;

    const icon = cur.type === "person" ? "👤" : (cur.type === "office" ? "👑" : "📚");
    document.getElementById("loopTitle").textContent = `${icon} ${t("occHeader", { n: cur.label, c: cur.totalCount })}`;

    const backBtn = document.getElementById("loopBackBtn");
    backBtn.textContent = t("prevBtn");
    backBtn.style.display = state.loopHistory.length > 0 ? "inline-block" : "none";

    const toIdxBtn = document.getElementById("loopToIndexBtn");
    toIdxBtn.textContent = t("indexBackBtn");
    toIdxBtn.style.display = (state.viewMode === "index" || state.openedFromCatalog) ? "inline-block" : "none";

    const closeMapBtn = document.getElementById("loopCloseMapBtn");
    closeMapBtn.textContent = t("mapBtn");

    const homBar = document.getElementById("loopHomonymBar");
    if (cur.homonyms && cur.homonyms.length > 0) {
      homBar.innerHTML =
        `<span>${escapeHtml(t("homonymNote"))}</span>` +
        cur.homonyms.map((h) => `<button type="button" class="homonym-chip" data-hkey="${escapeHtml(h.key)}">${escapeHtml(h.label)}</button>`).join("");
      homBar.style.display = "flex";
      homBar.querySelectorAll(".homonym-chip").forEach((btn) => {
        btn.onclick = () => openOccurrenceLoop(cur.type, btn.dataset.hkey, true);
      });
    } else {
      homBar.style.display = "none";
    }

    const listEl = document.getElementById("loopList");
    const prevTop = listEl.scrollTop;

    const cardsHtml = cur.items.map((item) => {
      const typeStr = item.type === "裴注" ? t("badgePei") : t("badgeMain");
      const bodyHtml = renderMultiLayerLoopHtml(item.texts, cur.type, cur.key);
      return (
        `<div class="loop-card">` +
          `<div class="loop-card-head">` +
            `<span><strong>${escapeHtml(item.volLabel)}</strong> ${escapeHtml(t("paraMeta", { p: item.paraIndex }))}（${escapeHtml(typeStr)}）</span>` +
            `<button type="button" class="loop-btn map-green loop-jump-btn" data-vol="${item.volId}" data-para="${item.paraIndex}" data-rec="${escapeHtml(item.recId)}">${escapeHtml(t("readBtn"))}</button>` +
          `</div>` +
          `<div>${bodyHtml}</div>` +
        `</div>`
      );
    }).join("");

    let footerHtml = "";
    if (cur.hasMoreAccessible) {
      footerHtml += `<button type="button" id="loopLoadMoreBtn" class="action-secondary-btn" style="align-self:center;">${escapeHtml(t("moreBtn"))}</button>`;
    }
    if (cur.lockedCount > 0 && !state.auth.licensed) {
      footerHtml +=
        `<div class="loop-card" style="background:#f5ecdc;border-left-color:#b71c1c;">` +
          `<strong>${escapeHtml(t("lockedTitle"))}</strong>` +
          `<div style="margin-top:4px;">${escapeHtml(t("lockedDesc", { m: state.auth.freePreviewMaxPara }))}</div>` +
          `<button type="button" id="loopOpenPassBtn" class="action-primary-btn">${escapeHtml(t("openPassBtn"))}</button>` +
        `</div>`;
    }

    listEl.innerHTML = cardsHtml + footerHtml;
    if (!preserveScroll) listEl.scrollTop = 0;
    else listEl.scrollTop = prevTop;

    const moreBtn = document.getElementById("loopLoadMoreBtn");
    if (moreBtn) moreBtn.onclick = loadMoreOccurrences;
    const passBtn = document.getElementById("loopOpenPassBtn");
    if (passBtn) passBtn.onclick = () => openPassDialog();
  }

  const KanaRows = ["all", "あ", "か", "さ", "た", "な", "は", "ま", "や", "ら", "わ"];

  async function openCatalogModal(category = state.activeCatalogCategory) {
    state.activeCatalogCategory = category;
    if (!state.activeCatalogRow) state.activeCatalogRow = "all";
    state.modalMode = "catalog";
    state.openedFromCatalog = true;

    const modal = document.getElementById("glossaryModal");
    document.getElementById("loopPanel").style.display = "none";
    document.getElementById("catalogPanel").style.display = "flex";
    modal.classList.add("is-open");

    const searchInput = document.getElementById("catalogSearchInput");
    searchInput.placeholder = t("searchPlaceholder");
    searchInput.value = state.catalogQuery;
    document.getElementById("catalogMapPeekBtn").textContent = t("mapBtn");

    renderCatalogCategoryTabs();
    renderCatalogRowTabs();
    await fetchAndRenderCatalogGrid();
  }

  function renderCatalogCategoryTabs() {
    const cats = [
      { id: "person", label: t("catPerson") },
      { id: "place",  label: t("catPlace") },
      { id: "office", label: t("catOffice") },
      { id: "source", label: t("catSource") }
    ];
    const wrap = document.getElementById("catalogCatTabs");
    wrap.innerHTML = cats.map((c) =>
      `<button type="button" class="cat-tab-btn ${c.id === state.activeCatalogCategory ? "active" : ""}" data-cat="${c.id}">${escapeHtml(c.label)}</button>`
    ).join("");
    wrap.querySelectorAll(".cat-tab-btn").forEach((btn) => {
      btn.onclick = () => {
        state.activeCatalogCategory = btn.dataset.cat;
        state.activeCatalogRow = "all";
        renderCatalogCategoryTabs();
        renderCatalogRowTabs();
        fetchAndRenderCatalogGrid();
      };
    });
  }

  function renderCatalogRowTabs() {
    const rowWrap = document.getElementById("catalogRowTabs");
    if (!rowWrap) return;
    if (state.lang !== "ja") {
      rowWrap.style.display = "none";
      return;
    }
    rowWrap.style.display = "flex";
    rowWrap.innerHTML = KanaRows.map((r) => {
      const label = r === "all" ? "全" : r;
      const isAct = (state.activeCatalogRow || "all") === r && !state.catalogQuery;
      return `<button type="button" class="row-tab-btn ${isAct ? "active" : ""}" data-row="${r}">${escapeHtml(label)}</button>`;
    }).join("");
    rowWrap.querySelectorAll(".row-tab-btn").forEach((btn) => {
      btn.onclick = () => {
        state.activeCatalogRow = btn.dataset.row;
        if (state.catalogQuery) {
          state.catalogQuery = "";
          const searchInput = document.getElementById("catalogSearchInput");
          if (searchInput) searchInput.value = "";
        }
        renderCatalogRowTabs();
        fetchAndRenderCatalogGrid();
      };
    });
  }

  async function fetchAndRenderCatalogGrid() {
    const wrap = document.getElementById("catalogGridWrap");
    renderCatalogRowTabs();
    try {
      const url = `/api/catalog?category=${encodeURIComponent(state.activeCatalogCategory)}&q=${encodeURIComponent(state.catalogQuery)}`;
      const res = await apiFetchJson(url);
      if (!res.ok) return;
      let items = (res.data && res.data.items) || [];
      if (state.lang === "ja" && !state.catalogQuery && state.activeCatalogRow && state.activeCatalogRow !== "all") {
        items = items.filter((it) => it.rowJa === state.activeCatalogRow);
      }
      if (items.length === 0) {
        wrap.innerHTML = `<p style="padding:12px;color:#6d4c41;font-size:0.82rem;">${escapeHtml(t("noMatch"))}</p>`;
        return;
      }

      // マス目内は「名前＋よみがな（＋登場件数）」のみ（長い肩書き説明は一切詰め込まない）
      wrap.innerHTML = `<div class="catalog-grid">` + items.map((it) => {
        const disp = (it.labels && (it.labels[state.lang] || it.labels.ja)) || it.key;
        const subLeft = state.lang === "ja" && it.yomi ? escapeHtml(it.yomi) : "";
        return (
          `<button type="button" class="catalog-cell" data-cat="${escapeHtml(state.activeCatalogCategory)}" data-key="${escapeHtml(it.key)}">` +
            `<span class="catalog-cell-name">${escapeHtml(disp)}</span>` +
            `<span class="catalog-cell-sub"><span>${subLeft}</span><span>${escapeHtml(t("countUnit", { c: it.count }))}</span></span>` +
          `</button>`
        );
      }).join("") + `</div>`;
      wrap.scrollTop = 0;

      wrap.querySelectorAll(".catalog-cell").forEach((cell) => {
        cell.onclick = () => {
          const cat = cell.dataset.cat;
          const key = cell.dataset.key;
          if (cat === "place") {
            focusPlaceOnMap(key, true);
          } else {
            openOccurrenceLoop(cat, key, true);
          }
        };
      });
    } catch (err) {
      wrap.innerHTML = `<p style="padding:12px;color:#b71c1c;">${escapeHtml(err.message)}</p>`;
    }
  }

  function closeGlossaryModal() {
    document.getElementById("glossaryModal").classList.remove("is-open");
    state.modalMode = "closed";
    state.currentLoop = null;
    state.loopHistory = [];
    state.openedFromCatalog = false;
  }

  // ==========================================================================
  // 4. 画面モード（本編リーダー ⇔ 総合索引初期案内）＆ 4言語・縦横切替
  // ==========================================================================
  function renderIndexWelcomePane() {
    const pane = document.getElementById("indexWelcomePane");
    const bm = loadBookmark();
    let bmHtml = "";
    if (bm && bm.volId) {
      const vMeta = state.volumeById.get(bm.volId);
      const vTitle = vMeta ? (vMeta.labels[state.lang] || vMeta.labels.ja) : `巻${bm.volId}`;
      bmHtml =
        `<section class="welcome-card">` +
          `<h3>${escapeHtml(t("bookmarkTitle"))}</h3>` +
          `<div>${escapeHtml(t("bookmarkDesc", { v: vTitle, p: bm.paraIndex }))}</div>` +
          `<button type="button" id="resumeBookmarkBtn" class="action-primary-btn">${escapeHtml(t("bookmarkResumeBtn"))}</button>` +
        `</section>`;
    }

    const quickSamples = [
      { type: "person", key: "曹操", label: { ja: "👤 曹操", zh_tw: "👤 曹操", zh_cn: "👤 曹操", ko: "👤 조조" } },
      { type: "place",  key: "洛陽", label: { ja: "📍 洛陽", zh_tw: "📍 洛陽", zh_cn: "📍 洛阳", ko: "📍 낙양" } },
      { type: "office", key: "太尉", label: { ja: "👑 太尉", zh_tw: "👑 太尉", zh_cn: "👑 太尉", ko: "👑 태위" } },
      { type: "source", key: "引用史料", label: { ja: "📚 裴注引用史料", zh_tw: "📚 裴注引用史料", zh_cn: "📚 裴注引用史料", ko: "📚 배주 인용 사료" } }
    ];

    const freeVolId = Number(state.auth.freePreviewVolumeId || 34);
    const volsHtml = state.volumes.map((v) => {
      const title = v.labels[state.lang] || v.labels.ja;
      const lockMark = (!state.auth.licensed && v.id !== freeVolId) ? "🔒 " : "";
      return `<button type="button" class="vol-link-btn" data-vol-id="${v.id}">${lockMark}${escapeHtml(t("volPrefix", { v: v.id, t: title }))}</button>`;
    }).join("");

    pane.innerHTML =
      bmHtml +
      `<section class="welcome-card">` +
        `<h3>${escapeHtml(t("guideTitle"))}</h3>` +
        `<p>${escapeHtml(t("guideDesc"))}</p>` +
        `<div class="quick-chip-row">` +
          `<span style="font-size:0.78rem;color:#5d4037;align-self:center;">${escapeHtml(t("quickTryLabel"))}</span>` +
          quickSamples.map((q) =>
            `<button type="button" class="quick-chip" data-qtype="${q.type}" data-qkey="${escapeHtml(q.key)}">${escapeHtml(q.label[state.lang] || q.label.ja)}</button>`
          ).join("") +
        `</div>` +
      `</section>` +
      `<section class="welcome-card">` +
        `<h3>${escapeHtml(t("volumesTitle"))}</h3>` +
        `<div class="vol-link-list">${volsHtml}</div>` +
      `</section>`;

    const resumeBtn = document.getElementById("resumeBookmarkBtn");
    if (resumeBtn && bm) {
      resumeBtn.onclick = () => navigateToParagraph(bm.volId, bm.paraIndex, bm.recId || "", false);
    }
    pane.querySelectorAll(".quick-chip").forEach((chip) => {
      chip.onclick = () => {
        const qType = chip.dataset.qtype;
        const qKey = chip.dataset.qkey;
        if (qType === "place") focusPlaceOnMap(qKey, true);
        else openOccurrenceLoop(qType, qKey, true);
      };
    });
    pane.querySelectorAll(".vol-link-btn").forEach((btn) => {
      btn.onclick = () => navigateToParagraph(Number(btn.dataset.volId), 1, "", false);
    });
  }

  function switchViewMode(mode) {
    state.viewMode = mode;
    if (state.readerMenuOpen) toggleReaderMenu(false);
    const isIndex = mode === "index";
    document.getElementById("paraSelect").style.display = isIndex ? "none" : "inline-block";
    document.getElementById("readerControlsGroup").style.display = isIndex ? "none" : "inline-flex";
    document.getElementById("readerViewport").style.display = isIndex ? "none" : "block";

    const idxRightTitle = document.getElementById("indexRightHeaderTitle");
    idxRightTitle.textContent = t("indexOption");
    idxRightTitle.style.display = isIndex ? "block" : "none";

    const welcomePane = document.getElementById("indexWelcomePane");
    welcomePane.style.display = isIndex ? "flex" : "none";

    const volSel = document.getElementById("volSelect");
    if (isIndex) {
      if (volSel.value !== IndexSelectSentinel) volSel.value = IndexSelectSentinel;
      renderIndexWelcomePane();
      openCatalogModal(state.activeCatalogCategory);
    } else {
      if (volSel.value !== String(state.currentVolId)) volSel.value = String(state.currentVolId);
    }
  }

  function renderNavSelects() {
    const volSel = document.getElementById("volSelect");
    const volOpts = [`<option value="${IndexSelectSentinel}">${escapeHtml(t("indexOption"))}</option>`];
    const freeVolId = Number(state.auth.freePreviewVolumeId || 34);
    for (const v of state.volumes) {
      const label = v.labels[state.lang] || v.labels.ja;
      const lockMark = (!state.auth.licensed && v.id !== freeVolId) ? "🔒 " : "";
      volOpts.push(`<option value="${v.id}">${lockMark}${escapeHtml(t("volPrefix", { v: v.id, t: label }))}</option>`);
    }
    volSel.innerHTML = volOpts.join("");
    volSel.value = state.viewMode === "index" ? IndexSelectSentinel : String(state.currentVolId);

    // 段落単位の重複なし目次（左揃え・全角スペース区切り）
    const paraSel = document.getElementById("paraSelect");
    const curVolMeta = state.volumeById.get(state.currentVolId);
    if (curVolMeta && Array.isArray(curVolMeta.toc)) {
      paraSel.innerHTML = curVolMeta.toc.map((item) =>
        `<option value="${item.paraIndex}">${escapeHtml(t("paraMeta", { p: item.paraIndex }))}</option>`
      ).join("");

      const activeRec = state.recordById.get(state.activeReadingRecId);
      if (activeRec) paraSel.value = String(activeRec.paraIndex);
    }
  }

  function renderLangButtons() {
    const wrap = document.getElementById("langSwitchGroup");
    wrap.innerHTML = Languages.map((l) =>
      `<button type="button" class="seg-btn ${l.code === state.lang ? "active" : ""}" data-lang="${l.code}">${escapeHtml(l.short)}</button>`
    ).join("");
    wrap.querySelectorAll(".seg-btn").forEach((btn) => {
      btn.onclick = () => switchLanguage(btn.dataset.lang);
    });
  }

  function syncToolbarActiveStates() {
    document.getElementById("dirVertBtn").textContent = t("dirVert");
    document.getElementById("dirHorizBtn").textContent = t("dirHoriz");
    document.getElementById("dirVertBtn").classList.toggle("active", state.writingDir === "vertical");
    document.getElementById("dirHorizBtn").classList.toggle("active", state.writingDir === "horizontal");

    const menuBtn = document.getElementById("readerMenuBtn");
    menuBtn.textContent = t("menuBtn");
    menuBtn.classList.toggle("is-open", state.readerMenuOpen);
    menuBtn.setAttribute("aria-expanded", state.readerMenuOpen ? "true" : "false");

    document.getElementById("menuLayersHeading").textContent = t("menuHeading");
    document.getElementById("lblShowRaw").textContent = t("chkRaw");
    document.getElementById("lblShowKaki").textContent = t("chkKaki");
    document.getElementById("lblShowTrans").textContent = t("chkTrans");
    document.getElementById("lblShowPei").textContent = t("chkPei");

    // 書き下しチェック行は日本語のみ表示
    document.getElementById("chkRowKaki").style.display = state.lang === "ja" ? "flex" : "none";
    const effective = getEffectiveLayerKinds();
    document.getElementById("chkShowRaw").checked = effective.includes("raw");
    document.getElementById("chkShowKaki").checked = state.lang === "ja" && effective.includes("kakikudashi");
    document.getElementById("chkShowTrans").checked = effective.includes("translation");
    document.getElementById("chkShowPei").checked = Boolean(state.showPeiNotes);

    const retBtn = document.getElementById("returnSpotBtn");
    retBtn.textContent = t("returnBtn");

    const passBtn = document.getElementById("openPassModalBtn");
    passBtn.textContent = state.auth.licensed ? t("passBtnMember") : t("passBtnFree");
    passBtn.classList.toggle("licensed", Boolean(state.auth.licensed));

    const idxRightTitle = document.getElementById("indexRightHeaderTitle");
    idxRightTitle.textContent = t("indexOption");
  }

  async function switchLanguage(nextLang) {
    if (!Languages.some((l) => l.code === nextLang) || nextLang === state.lang) return;
    const anchorRecId = state.viewMode === "reader" ? findVisibleAnchorRecordId() : state.activeReadingRecId;
    const anchorRec = state.recordById.get(anchorRecId);
    const anchorPara = anchorRec ? anchorRec.paraIndex : 1;

    state.lang = nextLang;
    try { window.localStorage.setItem(LangStorageKey, nextLang); } catch (_) {}
    const langMeta = Languages.find((l) => l.code === nextLang);
    document.documentElement.lang = langMeta.htmlLang;

    // 言語ごとの標準書字方向へ切替（日・繁＝縦書き、簡・韓＝横書き）
    state.writingDir = langMeta.defaultDir;
    if (nextLang !== "ja" && !state.textLayers.raw && !state.textLayers.translation) {
      state.textLayers.translation = true;
    }

    renderLangButtons();
    syncToolbarActiveStates();
    renderNavSelects();
    renderNatureGuideLabels();

    // 新しい言語の本文チャンクをサーバーから再取得
    const ok = await loadChunkRange(state.currentVolId, anchorPara, true);
    if (ok && state.viewMode === "reader") {
      renderReaderViewport(anchorRecId);
      activateReadingRecord(anchorRecId || (state.loadedRecords[0] && state.loadedRecords[0].id), false);
    }
    drawParagraphPins();
    if (state.focusedPlaceKey && document.getElementById("mapToast").style.display === "block") {
      focusPlaceOnMap(state.focusedPlaceKey, true);
    }

    if (state.viewMode === "index") {
      renderIndexWelcomePane();
    }
    if (state.modalMode === "catalog") {
      openCatalogModal(state.activeCatalogCategory);
    } else if (state.modalMode === "loop" && state.currentLoop) {
      openOccurrenceLoop(state.currentLoop.type, state.currentLoop.key, false);
    }
  }

  function switchWritingDirection(nextDir) {
    if (nextDir !== "vertical" && nextDir !== "horizontal") return;
    if (state.writingDir === nextDir) return;
    const anchorId = findVisibleAnchorRecordId();
    state.writingDir = nextDir;
    syncToolbarActiveStates();
    renderReaderViewport(anchorId);
  }

  function toggleReaderMenu(forceOpen) {
    state.readerMenuOpen = typeof forceOpen === "boolean" ? forceOpen : !state.readerMenuOpen;
    const dd = document.getElementById("readerMenuDropdown");
    dd.style.display = state.readerMenuOpen ? "flex" : "none";
    syncToolbarActiveStates();
  }

  function setLayerChecked(kind, checked) {
    if (kind === "kakikudashi" && state.lang !== "ja") return;
    const prevVal = Boolean(state.textLayers[kind]);
    state.textLayers[kind] = Boolean(checked);

    // 現在の言語で有効な本文種別が0個になる操作は拒否し、最低1つはONを維持する
    const remainingCount =
      (state.textLayers.raw ? 1 : 0) +
      (state.lang === "ja" && state.textLayers.kakikudashi ? 1 : 0) +
      (state.textLayers.translation ? 1 : 0);
    if (remainingCount === 0) {
      state.textLayers[kind] = prevVal || true;
      syncToolbarActiveStates();
      return;
    }

    saveLayersState();
    const anchorId = findVisibleAnchorRecordId();
    syncToolbarActiveStates();
    renderReaderViewport(anchorId);
    if (state.modalMode === "loop" && state.currentLoop) {
      paintLoopDrawer(true);
    }
  }

  function setPeiNotesChecked(checked) {
    const anchorId = findVisibleAnchorRecordId();
    state.showPeiNotes = Boolean(checked);
    saveLayersState();
    syncToolbarActiveStates();
    renderReaderViewport(anchorId);
  }

  // ==========================================================================
  // 5. Creem 年額 $8.00（365日有効）パス認証ダイアログ
  // ==========================================================================
  async function refreshAuthStatus() {
    const res = await apiFetchJson("/api/auth/status");
    if (res.ok && res.data) {
      Object.assign(state.auth, res.data);
      syncToolbarActiveStates();
    }
  }

  function openPassDialog(customNotice = "") {
    const backdrop = document.getElementById("passDialogBackdrop");
    document.getElementById("passDialogTitle").textContent = t("passModalTitle");
    const body = document.getElementById("passDialogBody");

    const noticeHtml = customNotice ? `<div class="pass-msg error" style="margin-bottom:8px;">${escapeHtml(customNotice)}</div>` : "";
    let licenseBlockHtml = "";
    if (state.auth.licensed) {
      licenseBlockHtml =
        `<div class="pass-msg ok" style="background:#e8f5e9;padding:9px 11px;border-radius:5px;border:1px solid #81c784;display:flex;justify-content:space-between;align-items:center;gap:8px;">` +
          `<span>${escapeHtml(t("activePassInfo", {
            k: state.auth.maskedSerial,
            c: state.auth.activeDeviceCount || 1,
            m: state.auth.maxDevices || 3
          }))}</span>` +
          `<button type="button" id="logoutPassBtn" class="loop-btn">${escapeHtml(t("logoutBtn"))}</button>` +
        `</div>`;
    } else {
      licenseBlockHtml =
        `<div><strong>${escapeHtml(t("serialStepTitle"))}</strong></div>` +
        `<div class="serial-input-row">` +
          `<input type="text" id="serialCodeInput" class="serial-input" placeholder="${escapeHtml(t("serialPlaceholder"))}">` +
          `<button type="button" id="activateSerialBtn" class="action-primary-btn" style="margin-top:0;">${escapeHtml(t("activateBtn"))}</button>` +
        `</div>` +
        `<div id="passActionMsg" class="pass-msg"></div>` +
        `<div style="margin-top:12px;padding-top:10px;border-top:1px solid #d7cbb8;">` +
          `<a href="${escapeHtml(state.auth.licenseShopUrl || "#")}" id="passBuyLicenseLink" target="_blank" rel="noopener noreferrer" class="action-secondary-btn" style="display:inline-block;text-decoration:none;">${escapeHtml(t("buyBtn"))}</a>` +
        `</div>`;
    }

    body.innerHTML = noticeHtml + licenseBlockHtml;
    backdrop.style.display = "flex";

    const buyLink = document.getElementById("passBuyLicenseLink");
    if (buyLink) {
      buyLink.addEventListener("click", () => {
        if (typeof window.gtag === "function") {
          window.gtag("event", "click_buy_gumroad", { app: "threekingdom_pro" });
        }
      });
    }

    const logoutBtn = document.getElementById("logoutPassBtn");
    if (logoutBtn) {
      logoutBtn.onclick = async () => {
        await apiFetchJson("/api/auth/logout", { method: "POST" });
        await refreshAuthStatus();
        const freeVol = Number(state.auth.freePreviewVolumeId || 34);
        state.currentVolId = freeVol;
        await loadChunkRange(freeVol, 1, true);
        renderNavSelects();
        if (state.viewMode === "index") renderIndexWelcomePane();
        renderReaderViewport();
        if (state.loadedRecords.length > 0) activateReadingRecord(state.loadedRecords[0].id, true);
        openPassDialog();
      };
    }

    const actBtn = document.getElementById("activateSerialBtn");
    if (actBtn) {
      actBtn.onclick = async () => {
        const input = document.getElementById("serialCodeInput");
        const msgEl = document.getElementById("passActionMsg");
        const code = (input && input.value) || "";
        const actRes = await apiFetchJson("/api/license/activate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ serial: code })
        });
        if (!actRes.ok) {
          msgEl.className = "pass-msg error";
          msgEl.textContent = (actRes.data && actRes.data.error) || "有効化に失敗しました。";
          return;
        }
        await refreshAuthStatus();
        renderNavSelects();
        if (state.viewMode === "index") renderIndexWelcomePane();
        const anchor = findVisibleAnchorRecordId();
        await loadChunkRange(state.currentVolId, 1, true);
        renderReaderViewport(anchor);
        openPassDialog();
      };
    }
  }

  function closePassDialog() {
    document.getElementById("passDialogBackdrop").style.display = "none";
  }

  // ==========================================================================
  // 6. イベントバインディング ＆ 初期起動
  // ==========================================================================
  function bindEvents() {
    document.getElementById("dirVertBtn").onclick = () => switchWritingDirection("vertical");
    document.getElementById("dirHorizBtn").onclick = () => switchWritingDirection("horizontal");
    const menuBtnEl = document.getElementById("readerMenuBtn");
    const menuDropEl = document.getElementById("readerMenuDropdown");
    menuBtnEl.onclick = (e) => {
      e.stopPropagation();
      toggleReaderMenu();
    };
    menuDropEl.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => {
      if (state.readerMenuOpen) toggleReaderMenu(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && state.readerMenuOpen) toggleReaderMenu(false);
    });

    document.getElementById("chkShowRaw").onchange = (e) => setLayerChecked("raw", e.target.checked);
    document.getElementById("chkShowKaki").onchange = (e) => setLayerChecked("kakikudashi", e.target.checked);
    document.getElementById("chkShowTrans").onchange = (e) => setLayerChecked("translation", e.target.checked);
    document.getElementById("chkShowPei").onchange = (e) => setPeiNotesChecked(e.target.checked);

    document.getElementById("returnSpotBtn").onclick = () => {
      if (!state.savedReturnSpot) return;
      const target = state.savedReturnSpot;
      state.savedReturnSpot = null;
      document.getElementById("returnSpotBtn").style.display = "none";
      navigateToParagraph(target.volId, target.paraIndex, target.recId, false);
    };

    const volSelEl = document.getElementById("volSelect");
    volSelEl.onchange = (e) => {
      const val = e.target.value;
      if (val === IndexSelectSentinel) {
        switchViewMode("index");
      } else {
        navigateToParagraph(Number(val), 1, "", false);
      }
    };
    // すでに「索引」が選択中の状態で地図を見ているとき、再度プルダウンを開いて「索引」を選んでも発火させる
    volSelEl.addEventListener("mousedown", () => {
      if (state.viewMode === "index" && state.modalMode !== "catalog") {
        openCatalogModal(state.activeCatalogCategory);
      }
    });

    // 右ペイン上部の「📑 登場人物・地名・官職 索引」バーおよび地図左上の「📑 索引」ボタンからも再展開可能にする
    document.getElementById("indexRightHeaderTitle").onclick = () => {
      if (state.viewMode === "index") openCatalogModal(state.activeCatalogCategory);
    };
    const reopenFloatBtn = document.getElementById("reopenIndexFloatingBtn");
    if (reopenFloatBtn) {
      reopenFloatBtn.onclick = () => openCatalogModal(state.activeCatalogCategory);
      const syncReopenFloatBtn = () => {
        const showBtn = state.viewMode === "index" && state.modalMode === "closed";
        reopenFloatBtn.textContent = t("indexBackBtn");
        reopenFloatBtn.style.display = showBtn ? "inline-block" : "none";
      };
      const modalEl = document.getElementById("glossaryModal");
      const welcomeEl = document.getElementById("indexWelcomePane");
      const obs = new MutationObserver(syncReopenFloatBtn);
      obs.observe(modalEl, { attributes: true, attributeFilter: ["class"] });
      obs.observe(welcomeEl, { attributes: true, attributeFilter: ["style"] });
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
      syncReopenFloatBtn();
    }

    document.getElementById("paraSelect").onchange = (e) => {
      const paraIdx = Number(e.target.value);
      if (paraIdx > 0) navigateToParagraph(state.currentVolId, paraIdx, "", false);
    };

    document.getElementById("openPassModalBtn").onclick = () => openPassDialog();
    document.getElementById("closePassDialogBtn").onclick = closePassDialog;
    document.getElementById("passDialogBackdrop").onclick = (e) => {
      if (e.target.id === "passDialogBackdrop") closePassDialog();
    };

    // 本文ビューポートのクリック委譲（カード選択・インラインタグタップ）
    const vp = document.getElementById("readerViewport");
    vp.addEventListener("click", (e) => {
      const tagEl = e.target.closest("[data-tag-type]");
      if (tagEl) {
        e.stopPropagation();
        const tType = tagEl.dataset.tagType;
        const tKey = tagEl.dataset.tagKey;
        const recId = tagEl.dataset.recId;
        if (recId) activateReadingRecord(recId, false);
        if (tType === "place") {
          const rec = state.recordById.get(recId);
          if (rec && Array.isArray(rec.placeKeys)) state.currentParaPlaceKeys = rec.placeKeys.slice();
          focusPlaceOnMap(tKey, true);
        } else {
          state.openedFromCatalog = false;
          openOccurrenceLoop(tType, tKey, true);
        }
        return;
      }
      const blockEl = e.target.closest(".rec-block");
      if (blockEl && blockEl.dataset.recId) {
        activateReadingRecord(blockEl.dataset.recId, true);
      }
    });

    // 縦書き時のマウス縦ホイール回転 → 左方向への横スクロール自動変換
    vp.addEventListener("wheel", (e) => {
      if (state.writingDir === "vertical" && Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        e.preventDefault();
        vp.scrollBy({ left: -e.deltaY, behavior: "auto" });
      }
    }, { passive: false });

    // スクロール時の読書中段落同期 ＆ 末尾接近時の自動次チャンク小出しプリフェッチ
    let scrollTimer = null;
    vp.addEventListener("scroll", () => {
      if (scrollTimer) clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const nowId = findVisibleAnchorRecordId();
        if (nowId && nowId !== state.activeReadingRecId) {
          activateReadingRecord(nowId, true);
        }

        if (state.hasMoreChunks && state.nextChunkPara && !(state.nextRequiresLicense && !state.auth.licensed)) {
          if (state.writingDir === "vertical") {
            const maxLeftScroll = vp.scrollWidth - vp.clientWidth;
            const progressed = Math.abs(vp.scrollLeft);
            if (maxLeftScroll - progressed <= ScrollAutoFetchThresholdPx) {
              fetchAndAppendChunk(state.nextChunkPara);
            }
          } else if (vp.scrollHeight - (vp.scrollTop + vp.clientHeight) <= ScrollAutoFetchThresholdPx) {
            fetchAndAppendChunk(state.nextChunkPara);
          }
        }
      }, ScrollDebounceMs);
    }, { passive: true });

    // #glossaryModal 内のイベント委譲
    document.getElementById("loopBackBtn").onclick = () => {
      if (state.loopHistory.length === 0) return;
      const prev = state.loopHistory.pop();
      openOccurrenceLoop(prev.type, prev.key, false);
    };
    document.getElementById("loopToIndexBtn").onclick = () => openCatalogModal(state.activeCatalogCategory);
    document.getElementById("loopCloseMapBtn").onclick = closeGlossaryModal;
    document.getElementById("catalogMapPeekBtn").onclick = closeGlossaryModal;

    document.getElementById("loopList").addEventListener("click", (e) => {
      const jumpBtn = e.target.closest(".loop-jump-btn");
      if (jumpBtn) {
        navigateToParagraph(Number(jumpBtn.dataset.vol), Number(jumpBtn.dataset.para), jumpBtn.dataset.rec, true);
        return;
      }
      const linkEl = e.target.closest(".h-link");
      if (linkEl) {
        const tType = linkEl.dataset.tagType;
        const tKey = linkEl.dataset.tagKey;
        if (tType === "place") focusPlaceOnMap(tKey, true);
        else openOccurrenceLoop(tType, tKey, true);
      }
    });

    let searchTimer = null;
    document.getElementById("catalogSearchInput").addEventListener("input", (e) => {
      state.catalogQuery = e.target.value.trim();
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(fetchAndRenderCatalogGrid, SearchInputDebounceMs);
    });
  }

  async function bootstrapApp() {
    loadSavedLayers();
    state.lang = detectInitialLang();
    state.writingDir = defaultDirectionForLang(state.lang);
    const langMeta = Languages.find((l) => l.code === state.lang);
    document.documentElement.lang = langMeta.htmlLang;

    renderBaseWater();
    bindEvents();
    renderLangButtons();
    syncToolbarActiveStates();

    await refreshAuthStatus();
    const boot = await apiFetchJson("/api/bootstrap");
    if (boot.ok && boot.data) {
      state.volumes = boot.data.volumes || [];
      state.volumeById = new Map(state.volumes.map((v) => [v.id, v]));
      state.naturalFeatures = boot.data.naturalFeatures || [];
      if (boot.data.freePreviewMaxPara) state.auth.freePreviewMaxPara = boot.data.freePreviewMaxPara;
    }

    renderNatureGuideLabels();
    if (boot.ok && boot.data && boot.data.freePreviewVolumeId) {
      state.auth.freePreviewVolumeId = boot.data.freePreviewVolumeId;
    }
    if (state.volumes.length > 0) {
      const freeVolId = Number(state.auth.freePreviewVolumeId || 34);
      const initialVolId = state.auth.licensed
        ? state.volumes[0].id
        : (state.volumeById.has(freeVolId) ? freeVolId : state.volumes[0].id);
      state.currentVolId = initialVolId;
      await loadChunkRange(state.currentVolId, 1, true);
    }

    renderNavSelects();
    renderReaderViewport();
    if (state.loadedRecords.length > 0) {
      activateReadingRecord(state.loadedRecords[0].id, true);
    }
  }

  bootstrapApp();
})();
