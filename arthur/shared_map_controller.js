// -*- coding: utf-8 -*-
/**
 * 『正史三國志』全巻リーダー・全巻横断索引 共通地図コントローラ（shared_map_controller.js）
 *
 * 【固定仕様（PROJECT_RULES.md 第2節・第8節準拠）】
 * 1. 段落移動（← →）時：その段落の地名ピン・エリア枠に入れ替えるのみで、
 *    地図の中心移動・縮尺変更（fitBounds）・先頭カードへの自動フォーカスは一切行わない。
 * 2. 記事スクロール時：地図は一切勝手に動かさない（スクロール自動連動は行わない）。
 * 3. 読者が「地名（本文の緑文字・地図ピン・索引項目）」を明示的にクリックした時のみ：
 *    その地名へ移動し、州全体が見渡せる基準縮尺（ズーム7）で表示する。
 * 4. 左下の地名トーストは「📍 地名（よみ） （現在の〇〇） [✕]」の1行に統一する。
 */
(function (global) {
  'use strict';

  // ============================================================================
  // レイアウト・縮尺・描画スタイル定数（マジックナンバー厳禁）
  // ============================================================================
  const PIN_MARKER_PANE_Z_INDEX = 620;          // 地点ピン専用ペインのz-index（強調エリア枠400より常に前面）
  const MAX_TILE_ZOOM = 13;                     // ベースタイルレイヤーの最大ズーム倍率
  const MAX_PHYSICAL_NATIVE_ZOOM = 8;           // 自然地形図タイルのネイティブ最大ズーム倍率
  const STATE_STANDARD_ZOOM = 7;                // 地名クリック時の基準縮尺（州全体が見渡せるズーム7）
  const FIT_BOUNDS_PADDING_PX = 36;             // エリアポリゴン表示時の上下左右余白(px)
  const SINGLE_PIN_CIRCLE_RADIUS_M = 14000;     // 地点フォーカス時の強調赤丸サークル半径(m)
  const PIN_FOCUS_ANIM_DURATION_SEC = 0.45;     // 地名クリック移動時のアニメーション時間(秒)

  const PIN_MARKER_RADIUS_PX = 6.5;             // 地点丸ピンの半径(px)
  const PIN_MARKER_BORDER_WEIGHT_PX = 1.8;      // 地点丸ピンの白縁線幅(px)
  const PIN_TOOLTIP_OFFSET_Y_PX = -7;           // 地点ピンラベルの上方向オフセット(px)

  const RIVER_BASE_WEIGHT_PX = 2.5;             // 常時表示する河川ラインの線幅(px)
  const RIVER_BASE_OPACITY = 0.72;              // 常時表示する河川ラインの不透明度
  const RIVER_HIGHLIGHT_OUTER_WEIGHT_PX = 7.0;  // 河川選択時の外側ハイライト線幅(px)
  const RIVER_HIGHLIGHT_INNER_WEIGHT_PX = 3.5;  // 河川選択時の内側ハイライト線幅(px)

  const COMMANDERY_BORDER_WEIGHT_PX = 1.5;      // 郡エリア枠の線幅(px)
  const PROVINCE_BORDER_WEIGHT_PX = 1.2;        // 州・広域エリア枠の線幅(px)
  const AREA_HIGHLIGHT_BORDER_WEIGHT_PX = 3.5;  // エリア選択時の強調枠線幅(px)
  const PARENT_AREA_BORDER_WEIGHT_PX = 2.4;     // 地点選択時の親エリア枠線幅(px)
  const PIN_CIRCLE_BORDER_WEIGHT_PX = 2.4;      // 地点選択時の強調サークル線幅(px)

  const NATURE_LABEL_WIDTH_PX = 140;            // 山脈・河川ラベルのアイコン幅(px)
  const NATURE_LABEL_HEIGHT_PX = 20;            // 山脈・河川ラベルのアイコン高さ(px)
  const AREA_BANNER_WIDTH_PX = 140;             // エリア強調バナーの幅(px)
  const AREA_BANNER_HEIGHT_PX = 28;             // エリア強調バナーの高さ(px)
  const PARENT_BANNER_WIDTH_PX = 100;           // 親エリアバナーの幅(px)
  const PARENT_BANNER_HEIGHT_PX = 22;           // 親エリアバナーの高さ(px)
  const DEFAULT_INITIAL_LAT = 23.8;             // アラビア半島初期中心緯度
  const DEFAULT_INITIAL_LNG = 42.2;             // アラビア半島初期中心経度
  const TOP_NAV_BAR_HEIGHT_PX = 38;             // 地図上部の共通巻ナビバー高さ(px・三國志準拠)
  const INDEX_OVERLAY_MARGIN_PX = 8;            // 総合索引パネルの上下左右マージン(px)
  const MOBILE_BREAKPOINT_PX = 900;             // スマホ上下分割のブレークポイント幅(px)
  const MOBILE_MAP_PANE_DVH = 42;               // スマホ時の上段地図ペイン高さ比率(dvh)
  const MOBILE_READER_PANE_DVH = 58;            // スマホ時の下段本文ペイン高さ比率(dvh)

  // 左半分（0%〜48%）に地名解説トースト・解説小窓を収め、右半分（50%〜100%）の中央に選択した地点ピン・領域を表示する標準骨格定数
  const MAP_LEFT_PANEL_WIDTH_RATIO = 0.48;      // 左半分の解説領域が占める横幅比率(48%)
  const MAP_RIGHT_HALF_CENTER_OFFSET_RATIO = 0.25; // PC表示時に地点ピンを右半分中央へ置くための中心左シフト比率(25%)
  const MAP_RIGHT_HALF_MOBILE_OFFSET_RATIO = 0.26; // スマホ表示時に地点ピンを右半分中央へ置くための中心左シフト比率(26%)
  const AREA_FIT_RIGHT_MARGIN_PX = 24;          // エリアポリゴンを右半分に収める際の右端余白(px)
  const AREA_FIT_VERTICAL_MARGIN_PX = 36;       // エリアポリゴンを右半分に収める際の上下余白(px)
  const SELECTED_PIN_PANE_Z_INDEX = 750;        // 選択中の地点丸ピン専用ペインのz-index
  const SELECTED_LABEL_PANE_Z_INDEX = 760;      // 選択中の赤名札・エリアバナー専用ペインのz-index

  let sharedStyleInjected = false;
  function ensureSharedMapStyles() {
    if (sharedStyleInjected || typeof document === 'undefined') return;
    sharedStyleInjected = true;
    const styleEl = document.createElement('style');
    styleEl.id = 'antara-shared-map-styles';
    const indexTopPx = TOP_NAV_BAR_HEIGHT_PX + INDEX_OVERLAY_MARGIN_PX;
    styleEl.textContent = [
      'html, body { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; height: 100dvh !important; overflow: hidden !important; overscroll-behavior: none !important; }',
      '.app-shell { width: 100% !important; height: 100% !important; min-height: 0 !important; max-height: 100% !important; overflow: hidden !important; }',
      '.left-pane { display: flex !important; flex-direction: column !important; height: 100% !important; min-height: 0 !important; max-height: 100% !important; overflow: hidden !important; }',
      '.right-pane { height: 100% !important; min-height: 0 !important; max-height: 100% !important; overflow: hidden !important; }',
      `.vol-nav-bar { position: relative !important; top: auto !important; left: auto !important; width: 100% !important; max-width: none !important; height: ${TOP_NAV_BAR_HEIGHT_PX}px !important; min-height: ${TOP_NAV_BAR_HEIGHT_PX}px !important; flex-shrink: 0 !important; background: #2c241b !important; border: none !important; border-bottom: 1.5px solid #8c6d46 !important; border-radius: 0 !important; box-shadow: none !important; justify-content: center !important; padding: 0 10px !important; gap: 8px !important; overflow: hidden !important; }`,
      '#map { flex: 1 1 0% !important; width: 100% !important; height: auto !important; min-height: 0 !important; overflow: hidden !important; }',
      '.map-toast { left: 8px !important; right: auto !important; width: calc(48% - 12px) !important; max-width: 340px !important; box-sizing: border-box !important; white-space: normal !important; overflow: visible !important; text-overflow: clip !important; line-height: 1.4 !important; }',
      `.modal-overlay { top: ${TOP_NAV_BAR_HEIGHT_PX}px !important; }`,
      `.index-overlay { top: ${indexTopPx}px !important; left: ${INDEX_OVERLAY_MARGIN_PX}px !important; right: ${INDEX_OVERLAY_MARGIN_PX}px !important; bottom: ${INDEX_OVERLAY_MARGIN_PX}px !important; }`,
      '.reopen-index-floating-btn { position: absolute; top: 50px; left: 50px; z-index: 1200; background: rgba(62, 39, 35, 0.95); color: #ffe082; border: 1.5px solid #d4af37; border-radius: 5px; padding: 5px 11px; font-size: 0.8rem; font-weight: bold; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.38); display: none; white-space: nowrap; }',
      '.reopen-index-floating-btn:hover { background: #5d4037; color: #fff; }',
      '.transparent-box { background: transparent !important; border: none !important; box-shadow: none !important; padding: 0 !important; }',
      '.transparent-box::before { display: none !important; }',
      '.custom-label { display: inline-block; background: rgba(44, 36, 27, 0.92); color: #fffdf8; border: 1px solid #d4b483; border-radius: 4px; padding: 1px 6px; font-family: system-ui, -apple-system, sans-serif; font-size: 0.74rem; font-weight: 700; box-shadow: 0 1px 4px rgba(0,0,0,0.3); cursor: pointer; white-space: nowrap; }',
      '.custom-label.selected-pin { background: #b71c1c !important; color: #ffffff !important; border-color: #ffeb3b !important; }',
      '.area-banner-label { display: inline-block; background: rgba(216, 67, 21, 0.92); color: #ffffff; border: 1px solid #fff3e0; border-radius: 5px; padding: 2px 8px; font-family: system-ui, -apple-system, sans-serif; font-size: 0.76rem; font-weight: 700; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.28); }',
      '.parent-area-banner-label { display: inline-block; background: rgba(46, 125, 50, 0.88); color: #ffffff; border-radius: 4px; padding: 1px 6px; font-family: system-ui, -apple-system, sans-serif; font-size: 0.7rem; font-weight: 700; white-space: nowrap; }',
      '.nature-label-mountain, .nat-Geo-label.mountain { color: #5c4328; font-size: 0.72rem; font-weight: 700; text-shadow: 1px 1px 2px rgba(255,255,255,0.94), -1px -1px 2px rgba(255,255,255,0.94); white-space: nowrap; font-family: system-ui, -apple-system, sans-serif; text-align: center; }',
      '.nature-label-river, .nat-Geo-label { color: #155799; font-size: 0.72rem; font-weight: 700; text-shadow: 1px 1px 2px rgba(255,255,255,0.94), -1px -1px 2px rgba(255,255,255,0.94); white-space: nowrap; font-family: system-ui, -apple-system, sans-serif; text-align: center; }',
      `@media (min-width: ${MOBILE_BREAKPOINT_PX + 1}px) { .right-pane { height: 100% !important; max-height: 100% !important; } }`,
      `@media (max-width: ${MOBILE_BREAKPOINT_PX}px) { .left-pane { flex: 0 0 ${MOBILE_MAP_PANE_DVH}% !important; height: ${MOBILE_MAP_PANE_DVH}% !important; min-height: 0 !important; max-height: ${MOBILE_MAP_PANE_DVH}% !important; } .right-pane { flex: 1 1 ${MOBILE_READER_PANE_DVH}% !important; height: ${MOBILE_READER_PANE_DVH}% !important; max-height: ${MOBILE_READER_PANE_DVH}% !important; min-height: 0 !important; } .map-toast { left: 6px !important; right: auto !important; bottom: 8px !important; width: calc(48% - 8px) !important; max-width: calc(48% - 8px) !important; padding: 5px 8px !important; font-size: 0.74rem !important; } }`
    ].join('\n');
    document.head.appendChild(styleEl);
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getShortNameWithReading(labelStr) {
    if (!labelStr) return '';
    return String(labelStr).replace(/：[^）]*）$/, '）');
  }

  function resolvePinFillColor(provinceName) {
    if (provinceName === 'ヒジャーズ') return '#2e7d32';
    if (provinceName === 'ナジュド') return '#1565c0';
    if (provinceName === 'イエメン') return '#6a1b9a';
    return '#e65100';
  }

  window.AntaraMapController = {
    STATE_STANDARD_ZOOM: STATE_STANDARD_ZOOM,
    create: createController
  };

  /**
   * 共通地図コントローラを生成・初期化する。
   * @param {Object} options 設定オブジェクト
   */
  function createController(options) {
    ensureSharedMapStyles();
    const cfg = options || {};
    const containerId = cfg.containerId || 'map';
    const toastId = cfg.toastId || 'mapToast';
    const initialCenter = cfg.initialCenter || [DEFAULT_INITIAL_LAT, DEFAULT_INITIAL_LNG];
    const initialZoom = typeof cfg.initialZoom === 'number' ? cfg.initialZoom : 6;
    const places = Array.isArray(cfg.places) ? cfg.places : Object.values(cfg.places || {});
    const naturalFeatures = (Array.isArray(cfg.naturalFeatures) ? cfg.naturalFeatures : []).map(feat => (
      feat && !feat.type ? Object.assign({ type: feat.kind === 'river' ? 'river' : 'mountain' }, feat) : feat
    ));
    const riverLines = Array.isArray(cfg.riverLines) ? cfg.riverLines : [];
    const singlePinOnlyOnFocus = Boolean(cfg.singlePinOnlyOnFocus);
    const natureLabelMode = cfg.natureLabelMode || 'volume';
    // 言語別の地名表示名リゾルバ（未指定時はマスターキーそのまま）
    const nameOf = typeof cfg.displayNameOf === 'function' ? cfg.displayNameOf : (k => k);

    const placeByKey = new Map();
    places.forEach(p => {
      if (p && p.key) placeByKey.set(p.key, p);
    });

    // 1. Leafletマップの初期化とベースタイル設定
    const map = L.map(containerId).setView(initialCenter, initialZoom);

    function setMapViewInRightHalf(lat, lng, zoomLevel) {
      map.invalidateSize({ pan: false });
      const mapSize = map.getSize();
      const offsetRatio = (typeof global.innerWidth === 'number' && global.innerWidth <= MOBILE_BREAKPOINT_PX)
        ? MAP_RIGHT_HALF_MOBILE_OFFSET_RATIO
        : MAP_RIGHT_HALF_CENTER_OFFSET_RATIO;
      const offsetX = Math.round(mapSize.x * offsetRatio);
      const targetPoint = map.project([lat, lng], zoomLevel);
      const shiftedCenter = map.unproject(targetPoint.subtract([offsetX, 0]), zoomLevel);
      map.setView(shiftedCenter, zoomLevel, {
        animate: true,
        duration: PIN_FOCUS_ANIM_DURATION_SEC
      });
    }

    const shadedReliefLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: MAX_TILE_ZOOM,
        maxZoom: MAX_TILE_ZOOM
      }
    );
    const physicalLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: MAX_PHYSICAL_NATIVE_ZOOM,
        maxZoom: MAX_TILE_ZOOM
      }
    );
    physicalLayer.addTo(map);

    L.control.layers(
      {
        '① 自然地形図（山脈と川のみ・道路なし）': physicalLayer,
        '② 陰影白地図（山の凹凸のみ・詳細ズーム可）': shadedReliefLayer
      },
      null,
      { position: 'topright' }
    ).addTo(map);

    // 地図上のトーストやフローティングボタンのクリックが地図へ伝播しないよう保護
    const protectedIds = Array.isArray(cfg.protectedControlIds)
      ? cfg.protectedControlIds
      : [toastId];
    protectedIds.forEach(ctrlId => {
      const el = document.getElementById(ctrlId);
      if (el && L.DomEvent) {
        L.DomEvent.disableClickPropagation(el);
        L.DomEvent.disableScrollPropagation(el);
      }
    });

    // 地点丸ピンを強調ポリゴン枠より常に前面に出す専用ペイン
    map.createPane('pinsTopPane');
    map.getPane('pinsTopPane').style.zIndex = String(PIN_MARKER_PANE_Z_INDEX);
    map.createPane('selectedPinTopPane');
    map.getPane('selectedPinTopPane').style.zIndex = String(SELECTED_PIN_PANE_Z_INDEX);
    map.createPane('selectedLabelTopPane');
    map.getPane('selectedLabelTopPane').style.zIndex = String(SELECTED_LABEL_PANE_Z_INDEX);

    // 2. 常時表示する自然地形（河川ライン・山脈名・大河名）
    const natureGroup = L.layerGroup().addTo(map);
    riverLines.forEach(river => {
      const rLine = L.polyline(river.coords, {
        color: '#1976d2',
        weight: RIVER_BASE_WEIGHT_PX,
        opacity: RIVER_BASE_OPACITY
      }).addTo(natureGroup);
      rLine.bindTooltip(river.name, { sticky: true });
      if (typeof cfg.onRiverClick === 'function') {
        rLine.on('click', () => cfg.onRiverClick(river.key));
      }
    });

    naturalFeatures.forEach(feat => {
      const icon = natureLabelMode === 'glossary'
        ? L.divIcon({
            className: '',
            html: `<span class="nat-Geo-label ${feat.type === 'mountain' ? 'mountain' : ''}">${escapeHtml(feat.name)}</span>`,
            iconSize: [NATURE_LABEL_WIDTH_PX, NATURE_LABEL_HEIGHT_PX],
            iconAnchor: [NATURE_LABEL_WIDTH_PX / 2, NATURE_LABEL_HEIGHT_PX / 2]
          })
        : L.divIcon({
            className: feat.type === 'mountain' ? 'nature-label-mountain' : 'nature-label-river',
            html: feat.name,
            iconSize: [NATURE_LABEL_WIDTH_PX, NATURE_LABEL_HEIGHT_PX],
            iconAnchor: [NATURE_LABEL_WIDTH_PX / 2, NATURE_LABEL_HEIGHT_PX / 2]
          });
      L.marker([feat.lat, feat.lng], { icon: icon, interactive: false }).addTo(natureGroup);
    });

    // 3. 動的レイヤー（段落ごとのエリア枠・地点ピン・クリック時の強調レイヤー）
    const baseAreaGroup = L.layerGroup().addTo(map);
    const pinMarkerGroup = L.layerGroup().addTo(map);
    let activeHighlightLayers = [];
    let currentDirectKeys = [];
    let activeSelectedPinKey = '';

    global.addEventListener('resize', () => {
      map.invalidateSize();
    });

    function isPinPlace(p) {
      return Boolean(p && (p.is_pin || (!p.is_area && !p.is_river)));
    }

    function clearHighlights(hideToast = true) {
      activeHighlightLayers.forEach(layer => map.removeLayer(layer));
      activeHighlightLayers = [];
      document.querySelectorAll('.custom-label').forEach(el => {
        el.classList.remove('selected-pin');
      });
      if (hideToast) {
        activeSelectedPinKey = '';
        const toastEl = document.getElementById(toastId);
        if (toastEl) toastEl.style.display = 'none';
      }
    }

    function handleMapItemClick(placeKey) {
      if (typeof cfg.onPlaceShapeClick === 'function') {
        cfg.onPlaceShapeClick(placeKey);
      } else {
        focusPlace(placeKey, placeKey, true);
      }
    }

    /**
     * 指定された地名キー群のうち、地点の丸ピンのみを描画する。
     * ※リロード時・段落切り替え時は事前の青・茶色エリア枠を一切出さず（クリック時のみ枠を表示）、
     *   地図の中心移動・縮尺変更（fitBounds）も行わない。
     */
    function renderPlaceKeys(rawKeysIterable, keepHighlights = false) {
      if (!keepHighlights) {
        clearHighlights(true);
      }
      baseAreaGroup.clearLayers();
      pinMarkerGroup.clearLayers();

      const directSet = new Set(rawKeysIterable || []);
      currentDirectKeys = Array.from(directSet);

      places.filter(p => isPinPlace(p) && directSet.has(p.key)).forEach(place => {
        const isSelected = place.key === activeSelectedPinKey;
        const selCls = isSelected ? ' selected-pin' : '';
        const fillColor = resolvePinFillColor(place.province);
        const marker = L.circleMarker([place.lat, place.lng], {
          pane: isSelected ? 'selectedPinTopPane' : 'pinsTopPane',
          radius: PIN_MARKER_RADIUS_PX,
          fillColor: fillColor,
          color: '#fff',
          weight: PIN_MARKER_BORDER_WEIGHT_PX,
          fillOpacity: 0.95
        }).addTo(pinMarkerGroup);

        const tooltipOpts = {
          permanent: true,
          interactive: true,
          direction: 'top',
          offset: [0, PIN_TOOLTIP_OFFSET_Y_PX],
          className: 'transparent-box'
        };
        if (isSelected) {
          tooltipOpts.pane = 'selectedLabelTopPane';
        }

        marker.bindTooltip(
          `<span class="custom-label${selCls}" id="pin-label-${escapeHtml(place.key)}">${escapeHtml(nameOf(place.key))}</span>`,
          tooltipOpts
        );
        marker.on('click', () => handleMapItemClick(place.key));
      });
    }

    /**
     * 索引ページの未選択初期状態用：事前のエリア枠は一切出さずクリア状態にする（中心移動なし）。
     */
    function renderOverviewProvinces() {
      clearHighlights(true);
      baseAreaGroup.clearLayers();
      pinMarkerGroup.clearLayers();
      currentDirectKeys = [];
    }

    /**
     * 読者が地名（本文の緑文字・地図ピン・索引項目）を明示的にクリックした時のみ、
     * その地名へ移動し、右半分の中央に基準縮尺（ズーム7）でハイライト・トースト表示する。
     */
    function focusPlace(placeKey, clickedRawSurface = '', showToast = true) {
      if (typeof cfg.beforeFocusPlace === 'function') {
        cfg.beforeFocusPlace();
      }
      const found = placeByKey.get(placeKey);
      clearHighlights(false);
      if (!found) return false;
      activeSelectedPinKey = isPinPlace(found) ? found.key : '';

      if (singlePinOnlyOnFocus) {
        renderPlaceKeys([found.key], true);
      } else {
        const keysToShow = new Set(currentDirectKeys);
        keysToShow.add(found.key);
        renderPlaceKeys(keysToShow, true);
      }

      map.invalidateSize();
      map.stop();

      // (A) エリア（州・郡・広域）の場合：領域ポリゴンと中央バナーを右半分の中央に表示（最大ズーム7）
      if (found.is_area && found.area_polygon) {
        const mapSize = map.getSize();
        const polyBounds = L.latLngBounds(found.area_polygon);
        const horizontalPadPx = Math.round(mapSize.x * MAP_LEFT_PANEL_WIDTH_RATIO) + AREA_FIT_RIGHT_MARGIN_PX;
        const boundsZoom = map.getBoundsZoom(polyBounds, false, L.point(horizontalPadPx, AREA_FIT_VERTICAL_MARGIN_PX));
        const targetAreaZoom = Math.min(STATE_STANDARD_ZOOM, boundsZoom);
        const polyCenter = polyBounds.getCenter();
        setMapViewInRightHalf(polyCenter.lat, polyCenter.lng, targetAreaZoom);

        const areaPoly = L.polygon(found.area_polygon, {
          color: '#d84315',
          weight: AREA_HIGHLIGHT_BORDER_WEIGHT_PX,
          fillColor: '#ffab40',
          fillOpacity: 0.25,
          interactive: false
        }).addTo(map);

        const bannerMarker = L.marker([found.lat, found.lng], {
          pane: 'selectedLabelTopPane',
          icon: L.divIcon({
            className: '',
            html: `<span class="area-banner-label">🗺️ ${escapeHtml(nameOf(found.key))}</span>`,
            iconSize: [AREA_BANNER_WIDTH_PX, AREA_BANNER_HEIGHT_PX],
            iconAnchor: [AREA_BANNER_WIDTH_PX / 2, AREA_BANNER_HEIGHT_PX / 2]
          }),
          interactive: false
        }).addTo(map);
        activeHighlightLayers.push(areaPoly, bannerMarker);
      }
      // (B) 河川の場合：基準縮尺ズーム7で右半分の中央に移動し、水系ポリラインをハイライト
      else if (found.is_river) {
        setMapViewInRightHalf(found.lat, found.lng, STATE_STANDARD_ZOOM);
        riverLines.filter(r => r.key === found.key).forEach(river => {
          const hl = L.polyline(river.coords, {
            color: '#ffeb3b',
            weight: RIVER_HIGHLIGHT_OUTER_WEIGHT_PX,
            opacity: 0.85,
            interactive: false
          }).addTo(map);
          const fg = L.polyline(river.coords, {
            color: '#d32f2f',
            weight: RIVER_HIGHLIGHT_INNER_WEIGHT_PX,
            opacity: 0.95,
            interactive: false
          }).addTo(map);
          activeHighlightLayers.push(hl, fg);
        });
      }
      // (C) 地点（県・城・関・山）の場合：基準縮尺ズーム7で地点ピンを右半分の中央に移動し、親エリア枠＋赤丸を表示
      else {
        const labelEl = document.getElementById(`pin-label-${found.key}`);
        if (labelEl) labelEl.classList.add('selected-pin');

        const parentArea = found.parent_area ? placeByKey.get(found.parent_area) : null;
        if (parentArea && parentArea.is_area && parentArea.area_polygon) {
          const parentPoly = L.polygon(parentArea.area_polygon, {
            color: '#2e7d32',
            weight: PARENT_AREA_BORDER_WEIGHT_PX,
            dashArray: '6, 4',
            fillColor: '#66bb6a',
            fillOpacity: 0.12,
            interactive: false
          }).addTo(map);
          const pLat = parentArea.area_polygon[0][0];
          const pLng = (parentArea.area_polygon[0][1] + parentArea.area_polygon[1][1]) / 2;
          const parentBanner = L.marker([pLat, pLng], {
            icon: L.divIcon({
              className: '',
              html: `<span class="parent-area-banner-label">${escapeHtml(nameOf(parentArea.key))}</span>`,
              iconSize: [PARENT_BANNER_WIDTH_PX, PARENT_BANNER_HEIGHT_PX],
              iconAnchor: [PARENT_BANNER_WIDTH_PX / 2, PARENT_BANNER_HEIGHT_PX / 2]
            }),
            interactive: false
          }).addTo(map);
          activeHighlightLayers.push(parentPoly, parentBanner);
        }

        setMapViewInRightHalf(found.lat, found.lng, STATE_STANDARD_ZOOM);

        const ptCircle = L.circle([found.lat, found.lng], {
          radius: SINGLE_PIN_CIRCLE_RADIUS_M,
          color: '#c62828',
          weight: PIN_CIRCLE_BORDER_WEIGHT_PX,
          fillColor: '#ff5252',
          fillOpacity: 0.24,
          interactive: false
        }).addTo(map);
        activeHighlightLayers.push(ptCircle);
      }

      const toastEl = document.getElementById(toastId);
      if (!toastEl) return true;
      if (!showToast) {
        toastEl.style.display = 'none';
        return true;
      }

      const localizedTitle = nameOf(found.key);
      const shortTitle = localizedTitle !== found.key
        ? localizedTitle
        : getShortNameWithReading(found.label || found.key);
      const modernHtml = found.modern
        ? ` <span style="font-size:0.8rem; color:#ddd;">（現在の${escapeHtml(found.modern)}）</span>`
        : '';
      const inlineActionHtml = typeof cfg.buildToastInlineActionHtml === 'function'
        ? cfg.buildToastInlineActionHtml(found, clickedRawSurface)
        : '';
      const bottomExtraHtml = typeof cfg.buildToastBottomHtml === 'function'
        ? cfg.buildToastBottomHtml(found, clickedRawSurface)
        : '';

      toastEl.innerHTML =
        `<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">` +
          `<div>📍 <strong>${escapeHtml(shortTitle)}</strong>${modernHtml}</div>` +
          `<span style="display:inline-flex; align-items:center; gap:6px; margin-left:auto;">` +
            `${inlineActionHtml}` +
            `<button onclick="document.getElementById('${escapeHtml(toastId)}').style.display='none'" style="background:transparent; border:none; color:#ccc; cursor:pointer; font-size:0.9rem; line-height:1; padding:0 2px;" title="閉じる">✕</button>` +
          `</span>` +
        `</div>` +
        `${bottomExtraHtml}`;
      toastEl.style.display = 'block';
      return true;
    }

    return {
      getMap: () => map,
      clearHighlights: clearHighlights,
      renderPlaceKeys: renderPlaceKeys,
      renderOverviewProvinces: renderOverviewProvinces,
      focusPlace: focusPlace,
      refreshLanguageLabels: () => {
        renderPlaceKeys(currentDirectKeys, true);
      }
    };
  }

  global.ThreeKingdomMapController = {
    STATE_STANDARD_ZOOM: STATE_STANDARD_ZOOM,
    create: createController
  };
})(window);
