// -*- coding: utf-8 -*-
/**
 * 『地図と一緒によむ罪と罰』6段階地理階層＋選択ピン最前面対応 共通地図コントローラ（shared_map_controller.js）
 *
 * 【階層＆視認性仕様（Lv.1 大陸 > Lv.2 国 > Lv.3 地方・県 > Lv.4 都市 > Lv.5 地区 > Lv.6 街区・橋・建物）】
 * 1. オートスケール・ベースマップ：広域（Zoom <= 8）は自然地形図、都市・街区（Zoom >= 9）は詳細都市地形図へ自動切替。
 * 2. ズーム連動LOD（詳細度集約）：引いた縮尺では都市・地区ピンへ自動集約し、街区ズーム（Zoom >= 15）で個別建物ピンを展開。
 * 3. 選択ピン・選択エリア最前面優先：クリックした地点ピン(750)および赤名札・エリアバナー(760)を他ピン(620)・他名札(650)より必ず一番上に表示。
 * 4. 階層パンくずバー(780)：地図上部に「🌍 世界 › 大陸 › 国 › 県 › 都市 › 地区 › 📍 地点」を表示し、任意の親階層へワンクリックで引ける。
 */
(function (global) {
  'use strict';

  // ============================================================================
  // レイアウト・縮尺・階層LOD・最前面ペイン定数（マジックナンバー厳禁：単位・役割を明示）
  // ============================================================================
  const PIN_MARKER_PANE_Z_INDEX = 620;            // 通常地点丸ピン専用ペインのz-index
  const SELECTED_PIN_PANE_Z_INDEX = 750;          // 選択中の地点丸ピン専用ペインのz-index（通常名札650より前面）
  const SELECTED_LABEL_PANE_Z_INDEX = 760;        // 選択中の赤名札・選択エリアバナー専用ペインのz-index
  const BREADCRUMB_BAR_Z_INDEX = 780;             // 地図左上 階層パンくずバーのz-index（選択名札760より上・索引1500より下）
  const MAX_TILE_ZOOM = 18;                       // 詳細都市・街路タイルの最大ズーム倍率
  const MAX_PHYSICAL_NATIVE_ZOOM = 8;             // 自然地形図タイルのネイティブ最大ズーム倍率
  const AUTO_STREET_MAP_SWITCH_ZOOM = 9;          // 自然地形図から詳細都市図へ自動切替する境界ズーム倍率
  const STATE_STANDARD_ZOOM = 6;                  // 地方・広域エリアの標準フォールバック縮尺

  const CITY_CLUSTER_ZOOM_THRESHOLD = 11;         // これ未満のズームでは tier>=5（地区・施設）を親都市(tier=4)ピンに集約
  const DISTRICT_CLUSTER_ZOOM_THRESHOLD = 15;     // これ未満のズームでは親が地区(tier=5)の施設(tier=6)を親地区ピンに集約（都市高密度用）

  const WORLD_OVERVIEW_LAT = 28.0;                // 「🌍 世界」ボタン押下時の世界俯瞰中心緯度
  const WORLD_OVERVIEW_LNG = 12.0;                // 「🌍 世界」ボタン押下時の世界俯瞰中心経度
  const WORLD_OVERVIEW_ZOOM = 2;                  // 「🌍 世界」ボタン押下時の世界俯瞰ズーム倍率

  const FIT_BOUNDS_PADDING_PX = 36;               // エリアポリゴン表示時の上下左右余白(px)
  const DEFAULT_PIN_CIRCLE_RADIUS_M = 1200;       // 半径未指定時の強調サークル半径(m)
  const PIN_FOCUS_ANIM_DURATION_SEC = 0.45;       // クリック移動時のアニメーション時間(秒)

  const PIN_MARKER_RADIUS_PX = 6.5;               // 通常ピンの半径(px)
  const CLUSTER_PIN_RADIUS_PX = 8.5;              // 子スポットを集約した親都市ピンの半径(px)
  const PIN_MARKER_BORDER_WEIGHT_PX = 1.8;        // 丸ピンの白縁線幅(px)
  const PIN_TOOLTIP_OFFSET_Y_PX = -7;             // ピンラベルの上方向オフセット(px)

  const RIVER_BASE_WEIGHT_PX = 2.5;               // 河川ラインの基本線幅(px)
  const RIVER_BASE_OPACITY = 0.72;                // 河川ラインの基本不透明度
  const RIVER_HIGHLIGHT_OUTER_WEIGHT_PX = 7.0;    // 河川選択時の外側ハイライト線幅(px)
  const RIVER_HIGHLIGHT_INNER_WEIGHT_PX = 3.5;    // 河川選択時の内側ハイライト線幅(px)

  const AREA_HIGHLIGHT_BORDER_WEIGHT_PX = 3.0;    // エリア選択時の強調枠線幅(px)
  const PIN_CIRCLE_BORDER_WEIGHT_PX = 2.4;        // 地点選択時の強調サークル線幅(px)

  const NATURE_LABEL_WIDTH_PX = 140;              // 自然地形ラベル幅(px)
  const NATURE_LABEL_HEIGHT_PX = 20;              // 自然地形ラベル高さ(px)
  const AREA_BANNER_WIDTH_PX = 150;               // エリア強調バナー幅(px)
  const AREA_BANNER_HEIGHT_PX = 28;               // エリア強調バナー高さ(px)
  const DEFAULT_INITIAL_LAT = 59.9268;            // デフォルト初期中心緯度（サンクトペテルブルク・センナヤ〜運河周辺）
  const DEFAULT_INITIAL_LNG = 30.3135;            // デフォルト初期中心経度
  const TOP_NAV_BAR_HEIGHT_PX = 38;               // 上部ナビバー高さ(px)
  const BREADCRUMB_TOP_OFFSET_PX = 10;            // パンくずバーの上端マージン(px)
  const BREADCRUMB_SIDE_OFFSET_PX = 52;           // 左右のLeafletボタンを避けるマージン(px)
  const INDEX_OVERLAY_MARGIN_PX = 8;              // 総合索引パネルの上下左右マージン(px)
  const MOBILE_BREAKPOINT_PX = 900;               // スマホ上下分割ブレークポイント(px)
  const MOBILE_MAP_PANE_DVH = 42;                 // スマホ時の上段地図高さ比率(dvh)
  const MOBILE_READER_PANE_DVH = 58;              // スマホ時の下段本文高さ比率(dvh)

  // 左半分（0%〜48%）に地名解説トースト・解説小窓を収め、右半分（50%〜100%）の中央に選択した地点ピン・領域を表示する標準骨格定数
  const MAP_LEFT_PANEL_WIDTH_RATIO = 0.48;        // 左半分の解説領域が占める横幅比率(48%)
  const MAP_RIGHT_HALF_CENTER_OFFSET_RATIO = 0.25;// PC表示時に地点ピンを右半分中央へ置くための中心左シフト比率(25%)
  const MAP_RIGHT_HALF_MOBILE_OFFSET_RATIO = 0.26;// スマホ表示時に地点ピンを右半分中央へ置くための中心左シフト比率(26%)
  const AREA_FIT_RIGHT_MARGIN_PX = 24;            // エリアポリゴンを右半分に収める際の右端余白(px)
  const AREA_FIT_VERTICAL_MARGIN_PX = 36;         // エリアポリゴンを右半分に収める際の上下余白(px)

  const WORLD_LABEL_I18N = {
    ja: '🌍 世界',
    en: '🌍 World',
    zh_tw: '🌍 世界',
    zh_cn: '🌍 世界',
    ko: '🌍 세계'
  };

  const TIER_BADGE_I18N = {
    ja: { 1: '大陸', 2: '国', 3: '地方', 4: '都市', 5: '地区', 6: '地点' },
    en: { 1: 'Continent', 2: 'Country', 3: 'Region', 4: 'City', 5: 'District', 6: 'Spot' },
    zh_tw: { 1: '大洲', 2: '國家', 3: '地區', 4: '城市', 5: '城區', 6: '地點' },
    zh_cn: { 1: '大洲', 2: '国家', 3: '地区', 4: '城市', 5: '城区', 6: '地点' },
    ko: { 1: '대륙', 2: '국가', 3: '지방', 4: '도시', 5: '지구', 6: '지점' }
  };

  const DEFAULT_TERRAIN_STANDARD_ZOOM = 7;        // 系統A（州郡・広域地形型）の基準フォーカス縮尺
  const PARENT_AREA_BORDER_WEIGHT_PX = 2.4;       // 系統A：地点選択時の親エリア枠線幅(px)
  const PARENT_BANNER_WIDTH_PX = 100;             // 系統A：親エリアバナー幅(px)
  const PARENT_BANNER_HEIGHT_PX = 22;             // 系統A：親エリアバナー高さ(px)
  const TERRAIN_DEFAULT_PIN_RADIUS_M = 14000;     // 系統A：半径未指定時の強調サークル半径(m)

  const LAYER_LABELS_HIERARCHY_I18N = {
    ja: ['① 詳細都市・地形図（街路まで拡大可）', '② 自然地形図（広域・大陸俯瞰）', '③ 陰影白地図（地形のみ）'],
    en: ['1. Detailed Street & Topo Map', '2. Physical Terrain Map', '3. Shaded Relief Map'],
    zh_tw: ['① 詳細都市・地形圖（可放大至街區）', '② 自然地形圖（廣域俯瞰）', '③ 陰影白地圖（僅地形）'],
    zh_cn: ['① 详细都市・地形图（可放大至街区）', '② 自然地形图（广域俯瞰）', '③ 阴影白地图（仅地形）'],
    ko: ['① 상세 도시·지형도 (거리까지 확대)', '② 자연지형도 (광역 조망)', '③ 음영 백지도 (지형만 표시)']
  };

  const LAYER_LABELS_TERRAIN_I18N = {
    ja: ['① 自然地形図（山脈と川のみ・道路なし）', '② 陰影白地図（山の凹凸のみ・詳細ズーム可）'],
    en: ['1. Physical Terrain Map (No Modern Roads)', '2. Shaded Relief Map'],
    zh_tw: ['① 自然地形圖（僅山脈與河川・無現代道路）', '② 陰影白地圖（山脈起伏・可細部縮放）'],
    zh_cn: ['① 自然地形图（仅山脉与河流・无现代道路）', '② 阴影白地图（山脉起伏・可细部缩放）'],
    ko: ['① 자연지형도 (산맥과 강만 표시·현대 도로 없음)', '② 음영 백지도 (산세 기복·상세 확대 가능)']
  };

  // 『正史三國志』等の常設自然地形（山脈・湖沼・大河）多言語ラベル辞書
  const NATURE_I18N_MAP = {
    '⛰️ 大別山脈': { zh_tw: '⛰️ 大別山脈', zh_cn: '⛰️ 大别山脉', ko: '⛰️ 대별산맥' },
    '⛰️ 大巴山脈': { zh_tw: '⛰️ 大巴山脈', zh_cn: '⛰️ 大巴山脉', ko: '⛰️ 대파산맥' },
    '⛰️ 太行山脈': { zh_tw: '⛰️ 太行山脈', zh_cn: '⛰️ 太行山脉', ko: '⛰️ 태행산맥' },
    '⛰️ 岷山山脈': { zh_tw: '⛰️ 岷山山脈', zh_cn: '⛰️ 岷山山脉', ko: '⛰️ 민산산맥' },
    '⛰️ 嵩山': { zh_tw: '⛰️ 嵩山', zh_cn: '⛰️ 嵩山', ko: '⛰️ 숭산' },
    '⛰️ 泰山': { zh_tw: '⛰️ 泰山', zh_cn: '⛰️ 泰山', ko: '⛰️ 태산' },
    '⛰️ 秦嶺山脈': { zh_tw: '⛰️ 秦嶺山脈', zh_cn: '⛰️ 秦岭山脉', ko: '⛰️ 진령산맥' },
    '⛰️ 荊山': { zh_tw: '⛰️ 荊山', zh_cn: '⛰️ 荆山', ko: '⛰️ 형산' },
    '⛰️ 隴山': { zh_tw: '⛰️ 隴山', zh_cn: '⛰️ 陇山', ko: '⛰️ 농산' },
    '会稽山脈': { zh_tw: '會稽山脈', zh_cn: '会稽山脉', ko: '회계산맥' },
    '南嶺（五嶺）': { zh_tw: '南嶺（五嶺）', zh_cn: '南岭（五岭）', ko: '남령(오령)' },
    '南嶺・五嶺': { zh_tw: '南嶺・五嶺', zh_cn: '南岭・五岭', ko: '남령·오령' },
    '大別山脈': { zh_tw: '大別山脈', zh_cn: '大别山脉', ko: '대별산맥' },
    '天目山脈': { zh_tw: '天目山脈', zh_cn: '天目山脉', ko: '천목산맥' },
    '太湖（震沢）': { zh_tw: '太湖（震澤）', zh_cn: '太湖（震泽）', ko: '태호(진택)' },
    '太行山脈': { zh_tw: '太行山脈', zh_cn: '太行山脉', ko: '태행산맥' },
    '嵩 山': { zh_tw: '嵩 山', zh_cn: '嵩 山', ko: '숭 산' },
    '嵩山・箕山': { zh_tw: '嵩山・箕山', zh_cn: '嵩山・箕山', ko: '숭산·기산' },
    '彭蠡沢（鄱陽湖）': { zh_tw: '彭蠡澤（鄱陽湖）', zh_cn: '彭蠡泽（鄱阳湖）', ko: '팽례택(파양호)' },
    '桐柏山': { zh_tw: '桐柏山', zh_cn: '桐柏山', ko: '동백산' },
    '汴 水': { zh_tw: '汴 水', zh_cn: '汴 水', ko: '변 수' },
    '沂 水': { zh_tw: '沂 水', zh_cn: '沂 水', ko: '기 수' },
    '泗 水': { zh_tw: '泗 水', zh_cn: '泗 水', ko: '사 수' },
    '泰 山': { zh_tw: '泰 山', zh_cn: '泰 山', ko: '태 산' },
    '淮 水': { zh_tw: '淮 水', zh_cn: '淮 水', ko: '회 수' },
    '淯 水': { zh_tw: '淯 水', zh_cn: '淯 水', ko: '육 수' },
    '渭 水': { zh_tw: '渭 水', zh_cn: '渭 水', ko: '위 수' },
    '漢 水': { zh_tw: '漢 水', zh_cn: '汉 水', ko: '한 수' },
    '漳 水': { zh_tw: '漳 水', zh_cn: '漳 水', ko: '장 수' },
    '秦嶺山脈': { zh_tw: '秦嶺山脈', zh_cn: '秦岭山脉', ko: '진령산맥' },
    '長 江': { zh_tw: '長 江', zh_cn: '长 江', ko: '장 강' },
    '雲夢沢・洞庭湖': { zh_tw: '雲夢澤・洞庭湖', zh_cn: '云梦泽・洞庭湖', ko: '운몽택·동정호' },
    '黄 河': { zh_tw: '黃 河', zh_cn: '黄 河', ko: '황 하' },
    '黄山・皖南山地': { zh_tw: '黃山・皖南山地', zh_cn: '黄山・皖南山地', ko: '황산·완남산지' },
    '🌊 嘉陵江（墊江水）': { zh_tw: '🌊 嘉陵江（墊江水）', zh_cn: '🌊 嘉陵江（垫江水）', ko: '🌊 가릉강(전강수)' },
    '🌊 墊江水（嘉陵江・涪江）': { zh_tw: '🌊 墊江水（嘉陵江・涪江）', zh_cn: '🌊 垫江水（嘉陵江・涪江）', ko: '🌊 전강수(가릉강·부강)' },
    '🌊 渭水': { zh_tw: '🌊 渭水', zh_cn: '🌊 渭水', ko: '🌊 위수' },
    '🌊 漢水': { zh_tw: '🌊 漢水', zh_cn: '🌊 汉水', ko: '🌊 한수' },
    '🌊 漢水（沔水）': { zh_tw: '🌊 漢水（沔水）', zh_cn: '🌊 汉水（沔水）', ko: '🌊 한수(면수)' },
    '🌊 長江（大江）': { zh_tw: '🌊 長江（大江）', zh_cn: '🌊 长江（大江）', ko: '🌊 장강(대강)' },
    '🌊 黄河': { zh_tw: '🌊 黃河', zh_cn: '🌊 黄河', ko: '🌊 황하' },
    '呼沲水（滹沱河）': { zh_tw: '呼沲水（滹沱河）', zh_cn: '呼沲水（滹沱河）', ko: '호타수(호타하)' },
    '嘉陵江（墊江水・閬水）': { zh_tw: '嘉陵江（墊江水・閬水）', zh_cn: '嘉陵江（垫江水・阆水）', ko: '가릉강(전강수·낭수)' },
    '墊江水（嘉陵江・涪江水系：江州〜涪）': { zh_tw: '墊江水（嘉陵江・涪江水系：江州～涪）', zh_cn: '垫江水（嘉陵江・涪江水系：江州～涪）', ko: '전강수(가릉강·부강 수계: 강주~부)' },
    '平虜渠': { zh_tw: '平虜渠', zh_cn: '平虏渠', ko: '평로거' },
    '易水': { zh_tw: '易水', zh_cn: '易水', ko: '역수' },
    '汴水（鴻溝）': { zh_tw: '汴水（鴻溝）', zh_cn: '汴水（鸿沟）', ko: '변수(홍구)' },
    '沂水（沂河）': { zh_tw: '沂水（沂河）', zh_cn: '沂水（沂河）', ko: '기수(기하)' },
    '泉州渠': { zh_tw: '泉州渠', zh_cn: '泉州渠', ko: '천주거' },
    '泒水（大清河水系）': { zh_tw: '泒水（大清河水系）', zh_cn: '泒水（大清河水系）', ko: '고수(대청하 수계)' },
    '泗水': { zh_tw: '泗水', zh_cn: '泗水', ko: '사수' },
    '洹水（安陽河）': { zh_tw: '洹水（安陽河）', zh_cn: '洹水（安阳河）', ko: '원수(안양하)' },
    '浙江（銭塘江・富春江）': { zh_tw: '浙江（錢塘江・富春江）', zh_cn: '浙江（钱塘江・富春江）', ko: '절강(전당강·부춘강)' },
    '淇水（淇河）': { zh_tw: '淇水（淇河）', zh_cn: '淇水（淇河）', ko: '기수(기하)' },
    '淮水（淮河）': { zh_tw: '淮水（淮河）', zh_cn: '淮水（淮河）', ko: '회수(회하)' },
    '淯水（白河）': { zh_tw: '淯水（白河）', zh_cn: '淯水（白河）', ko: '육수(백하)' },
    '淯水（白河：宛〜襄陽で漢水に合流）': { zh_tw: '淯水（白河：自宛至襄陽匯入漢水）', zh_cn: '淯水（白河：自宛至襄阳汇入汉水）', ko: '육수(백하: 완~양양에서 한수에 합류)' },
    '渦水（渦河）': { zh_tw: '渦水（渦河）', zh_cn: '涡水（涡河）', ko: '와수(와하)' },
    '渭水': { zh_tw: '渭水', zh_cn: '渭水', ko: '위수' },
    '渭水（渭河）': { zh_tw: '渭水（渭河）', zh_cn: '渭水（渭河）', ko: '위수(위하)' },
    '滏水（滏陽河）': { zh_tw: '滏水（滏陽河）', zh_cn: '滏水（滏阳河）', ko: '부수(부양하)' },
    '漢水': { zh_tw: '漢水', zh_cn: '汉水', ko: '한수' },
    '漢水（沔水）': { zh_tw: '漢水（沔水）', zh_cn: '汉水（沔水）', ko: '한수(면수)' },
    '漳水（漳河）': { zh_tw: '漳水（漳河）', zh_cn: '漳水（漳河）', ko: '장수(장하)' },
    '潞河（鮑丘水・潮白河／北運河）': { zh_tw: '潞河（鮑丘水・潮白河／北運河）', zh_cn: '潞河（鲍丘水・潮白河／北运河）', ko: '노하(포구수·조백하/북운하)' },
    '白溝': { zh_tw: '白溝', zh_cn: '白沟', ko: '백구' },
    '睢陽渠（睢水）': { zh_tw: '睢陽渠（睢水）', zh_cn: '睢阳渠（睢水）', ko: '수양거(수수)' },
    '肥水': { zh_tw: '肥水', zh_cn: '肥水', ko: '비수' },
    '長江（大江）': { zh_tw: '長江（大江）', zh_cn: '长江（大江）', ko: '장강(대강)' },
    '黄河': { zh_tw: '黃河', zh_cn: '黄河', ko: '황하' }
  };

  let sharedStyleInjected = false;
  function ensureSharedMapStyles() {
    if (sharedStyleInjected || typeof document === 'undefined') return;
    sharedStyleInjected = true;
    const styleEl = document.createElement('style');
    styleEl.id = 'standard-map-reader-styles';
    const indexTopPx = TOP_NAV_BAR_HEIGHT_PX + INDEX_OVERLAY_MARGIN_PX;
    styleEl.textContent = [
      'html, body { position: fixed !important; inset: 0 !important; width: 100% !important; height: 100% !important; height: 100dvh !important; overflow: hidden !important; overscroll-behavior: none !important; }',
      '.app-shell, .main-container { width: 100% !important; height: 100% !important; min-height: 0 !important; max-height: 100% !important; overflow: hidden !important; }',
      '.left-pane, .map-column { display: flex !important; flex-direction: column !important; height: 100% !important; min-height: 0 !important; max-height: 100% !important; overflow: hidden !important; }',
      '.right-pane, .reader-panel { display: flex !important; flex-direction: column !important; height: 100% !important; min-height: 0 !important; max-height: 100% !important; overflow: hidden !important; }',
      `.vol-nav-bar { position: relative !important; top: auto !important; left: auto !important; box-sizing: border-box !important; width: 100% !important; max-width: 100% !important; min-width: 0 !important; height: ${TOP_NAV_BAR_HEIGHT_PX}px !important; min-height: ${TOP_NAV_BAR_HEIGHT_PX}px !important; flex-shrink: 0 !important; background: #2c241b !important; border: none !important; border-bottom: 1.5px solid #8c6d46 !important; border-radius: 0 !important; box-shadow: none !important; justify-content: center !important; padding: 0 10px !important; gap: 8px !important; overflow: hidden !important; }`,
      '.para-nav-bar { box-sizing: border-box !important; width: 100% !important; max-width: 100% !important; min-width: 0 !important; flex-shrink: 0 !important; flex-wrap: nowrap !important; overflow: hidden !important; }',
      '.slim-nav-btn { flex: 0 0 auto !important; }',
      '.vol-nav-select, .vol-nav-bar .para-select { flex: 1 1 0px !important; width: 0 !important; min-width: 0 !important; max-width: 230px !important; box-sizing: border-box !important; text-align: left !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; }',
      '.vol-nav-select option, .vol-nav-bar .para-select option { text-align: left !important; }',
      '#map { flex: 1 1 0% !important; width: 100% !important; height: auto !important; min-height: 0 !important; overflow: hidden !important; }',
      '.map-toast { left: 8px !important; right: auto !important; width: calc(48% - 12px) !important; max-width: 340px !important; box-sizing: border-box !important; white-space: normal !important; overflow: visible !important; text-overflow: clip !important; line-height: 1.42 !important; }',
      `.modal-overlay { top: ${TOP_NAV_BAR_HEIGHT_PX}px !important; }`,
      `.app-shell .index-overlay { top: ${indexTopPx}px !important; left: ${INDEX_OVERLAY_MARGIN_PX}px !important; right: ${INDEX_OVERLAY_MARGIN_PX}px !important; bottom: ${INDEX_OVERLAY_MARGIN_PX}px !important; }`,
      `.main-container .index-overlay { top: ${TOP_NAV_BAR_HEIGHT_PX}px !important; }`,
      '.reopen-index-floating-btn { position: absolute; top: 46px !important; left: 10px !important; z-index: 1200; background: rgba(62, 39, 35, 0.95); color: #ffe082; border: 1.5px solid #d4af37; border-radius: 5px; padding: 5px 11px; font-size: 0.8rem; font-weight: bold; cursor: pointer; box-shadow: 0 2px 6px rgba(0,0,0,0.38); display: none; white-space: nowrap; }',
      '#map > .reopen-index-floating-btn { top: 10px !important; left: 10px !important; }',
      '.reopen-index-floating-btn:hover { background: #5d4037; color: #fff; }',
      '.map-lock-btn { right: 54px !important; top: 10px !important; }',
      '.transparent-box { background: transparent !important; border: none !important; box-shadow: none !important; padding: 0 !important; }',
      '.transparent-box::before { display: none !important; }',
      '.custom-label { display: inline-block; background: rgba(44, 36, 27, 0.92); color: #fffdf8; border: 1px solid #d4b483; border-radius: 4px; padding: 1px 6px; font-family: system-ui, -apple-system, sans-serif; font-size: 0.74rem; font-weight: 700; box-shadow: 0 1px 4px rgba(0,0,0,0.3); cursor: pointer; white-space: nowrap; }',
      '.custom-label.selected-pin { background: #b71c1c !important; color: #ffffff !important; border-color: #ffeb3b !important; }',
      '.area-banner-label { display: inline-block; background: rgba(216, 67, 21, 0.92); color: #ffffff; border: 1px solid #fff3e0; border-radius: 5px; padding: 2px 8px; font-family: system-ui, -apple-system, sans-serif; font-size: 0.76rem; font-weight: 700; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.28); }',
      '.parent-area-banner-label { display: inline-block; background: rgba(46, 125, 50, 0.88); color: #ffffff; border-radius: 4px; padding: 1px 6px; font-family: system-ui, -apple-system, sans-serif; font-size: 0.7rem; font-weight: 700; white-space: nowrap; }',
      '.nature-label-mountain, .nat-Geo-label.mountain { color: #5c4328; font-size: 0.72rem; font-weight: 700; text-shadow: 1px 1px 2px rgba(255,255,255,0.94), -1px -1px 2px rgba(255,255,255,0.94); white-space: nowrap; font-family: system-ui, -apple-system, sans-serif; text-align: center; }',
      '.nature-label-river, .nat-Geo-label { color: #155799; font-size: 0.72rem; font-weight: 700; text-shadow: 1px 1px 2px rgba(255,255,255,0.94), -1px -1px 2px rgba(255,255,255,0.94); white-space: nowrap; font-family: system-ui, -apple-system, sans-serif; text-align: center; }',
      '@media (max-width: 1150px) { .vol-nav-bar { gap: 6px !important; padding: 0 8px !important; } .home-top-link { position: static !important; margin-right: auto !important; padding: 2px 6px !important; font-size: 0.72rem !important; flex: 0 0 auto !important; } .vol-nav-select, .vol-nav-bar .para-select { font-size: 0.85rem !important; padding: 2px 6px !important; } }',
      '@media (max-width: 600px) { .para-nav-bar { gap: 4px !important; padding: 0 6px !important; } .para-nav-bar .para-select { flex: 1 1 0px !important; width: 0 !important; min-width: 0 !important; max-width: 155px !important; font-size: 0.8rem !important; padding: 2px 4px !important; overflow: hidden !important; text-overflow: ellipsis !important; white-space: nowrap !important; } .para-nav-bar .slim-nav-btn { padding: 2px 7px !important; font-size: 0.8rem !important; } #rightTopBar { gap: 4px !important; padding: 4px 8px !important; overflow: hidden !important; } }',
      `@media (min-width: ${MOBILE_BREAKPOINT_PX + 1}px) { .right-pane, .reader-panel { height: 100% !important; max-height: 100% !important; } }`,
      `@media (max-width: ${MOBILE_BREAKPOINT_PX}px) { .left-pane, .map-column { flex: 0 0 ${MOBILE_MAP_PANE_DVH}% !important; height: ${MOBILE_MAP_PANE_DVH}% !important; min-height: 0 !important; max-height: ${MOBILE_MAP_PANE_DVH}% !important; } .right-pane, .reader-panel { flex: 1 1 ${MOBILE_READER_PANE_DVH}% !important; height: ${MOBILE_READER_PANE_DVH}% !important; max-height: ${MOBILE_READER_PANE_DVH}% !important; min-height: 0 !important; } .map-toast { left: 6px !important; right: auto !important; bottom: 8px !important; width: calc(48% - 8px) !important; max-width: calc(48% - 8px) !important; padding: 5px 8px !important; font-size: 0.74rem !important; } }`
    ].join('\n');
    document.head.appendChild(styleEl);

    // scrollIntoView 発火時にモバイルSafari等でルート画面が上へズレて一番上のバーが見切れる現象を物理防止
    if (global && typeof global.addEventListener === 'function') {
      global.addEventListener('scroll', () => {
        if (global.scrollY !== 0 || global.scrollX !== 0) {
          global.scrollTo(0, 0);
        }
      }, { passive: true });
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function detectActiveUiLang() {
    if (global.ThreeKingdomI18n && typeof global.ThreeKingdomI18n.getLang === 'function') {
      return global.ThreeKingdomI18n.getLang();
    }
    const htmlLang = String((typeof document !== 'undefined' && document.documentElement.lang) || 'ja').toLowerCase();
    if (htmlLang.indexOf('en') === 0) return 'en';
    if (htmlLang.indexOf('ko') === 0) return 'ko';
    if (htmlLang.indexOf('zh-hant') === 0 || htmlLang === 'zh_tw') return 'zh_tw';
    if (htmlLang.indexOf('zh') === 0) return 'zh_cn';
    return 'ja';
  }

  function stripParenDesc(nameStr) {
    if (!nameStr) return '';
    return String(nameStr).split(/[（(]/)[0].trim();
  }

  function getShortNameWithReading(labelStr) {
    if (!labelStr) return '';
    return String(labelStr).replace(/：[^）]*）$/, '）');
  }

  function formatModernLocationBadge(modernText, lang) {
    if (!modernText) return '';
    const clean = String(modernText).trim();
    if (lang === 'ko') {
      const body = /^현재/.test(clean) ? clean : `현재의 ${clean}`;
      return ` <span style="font-size:0.78rem; color:#d7ccc8;">(${escapeHtml(body)})</span>`;
    }
    if (lang === 'zh_tw') {
      const body = /^(?:今|現)/.test(clean) ? clean : `現今${clean}`;
      return ` <span style="font-size:0.78rem; color:#d7ccc8;">（${escapeHtml(body)}）</span>`;
    }
    if (lang === 'zh_cn') {
      const body = /^(?:今|现)/.test(clean) ? clean : `今${clean}`;
      return ` <span style="font-size:0.78rem; color:#d7ccc8;">（${escapeHtml(body)}）</span>`;
    }
    const bodyJa = /^現在/.test(clean) ? clean : `現在の${clean}`;
    return ` <span style="font-size:0.78rem; color:#d7ccc8;">（${escapeHtml(bodyJa)}）</span>`;
  }

  function resolvePinFillColor(place, hasHierarchyTiers) {
    if (hasHierarchyTiers && place && place.tier) {
      const tier = Number(place.tier || 4);
      if (tier <= 3) return '#6a1b9a';
      if (tier === 4) return '#1565c0';
      if (tier === 5) return '#2e7d32';
      return '#bf360c';
    }
    const prov = String((place && place.province) || '');
    if (prov === '益州' || prov === '涼州') return '#2e7d32';
    if (prov === '荊州') return '#1565c0';
    if (prov === '揚州' || prov === '徐州') return '#6a1b9a';
    return '#bf360c';
  }

  /**
   * 全作品共通・単一地図コントローラ生成関数（系統A・系統B完全統合）
   */
  function createStandardMapController(options) {
    ensureSharedMapStyles();
    const cfg = options || {};
    const containerId = cfg.containerId || 'map';
    const toastId = cfg.toastId || 'mapToast';
    const initialCenter = cfg.initialCenter || [DEFAULT_INITIAL_LAT, DEFAULT_INITIAL_LNG];
    const places = Array.isArray(cfg.places) ? cfg.places : Object.values(cfg.places || {});
    const hasHierarchyTiers = cfg.mapSystem === 'hierarchy' || (
      cfg.mapSystem !== 'terrain' && places.some(p => Boolean(p && p.tier))
    );
    const defaultStandardZoom = hasHierarchyTiers ? STATE_STANDARD_ZOOM : DEFAULT_TERRAIN_STANDARD_ZOOM;
    const initialZoom = typeof cfg.initialZoom === 'number' ? cfg.initialZoom : (hasHierarchyTiers ? 12 : 6);
    const naturalFeatures = (Array.isArray(cfg.naturalFeatures) ? cfg.naturalFeatures : []).map(feat => (
      feat && !feat.type ? Object.assign({ type: feat.kind === 'river' ? 'river' : 'mountain' }, feat) : feat
    ));
    const riverLines = Array.isArray(cfg.riverLines) ? cfg.riverLines : [];
    const singlePinOnlyOnFocus = Boolean(cfg.singlePinOnlyOnFocus);
    const natureLabelMode = cfg.natureLabelMode || 'volume';
    const baseNameOf = typeof cfg.displayNameOf === 'function' ? cfg.displayNameOf : null;

    const placeByKey = new Map();
    places.forEach(p => {
      if (p && p.key) placeByKey.set(p.key, p);
    });

    function nameOf(key) {
      const p = placeByKey.get(key);
      const lg = detectActiveUiLang();
      if (p && p.name_i18n && p.name_i18n[lg]) {
        return p.name_i18n[lg];
      }
      if (baseNameOf) return baseNameOf(key);
      if (global.ThreeKingdomI18n && typeof global.ThreeKingdomI18n.localName === 'function') {
        return stripParenDesc(global.ThreeKingdomI18n.localName('place', key, key));
      }
      return key;
    }

    function localizeNatureName(featOrRiver) {
      const lg = detectActiveUiLang();
      if (featOrRiver && featOrRiver.name_i18n && featOrRiver.name_i18n[lg]) {
        return featOrRiver.name_i18n[lg];
      }
      const raw = String((featOrRiver && featOrRiver.name) || '');
      if (lg !== 'ja' && NATURE_I18N_MAP[raw] && NATURE_I18N_MAP[raw][lg]) {
        return NATURE_I18N_MAP[raw][lg];
      }
      return raw;
    }

    // 1. Leafletマップ初期化（縮尺＋－ボタンは全作品共通で右上 topright 固定）
    const maxMapZoom = hasHierarchyTiers ? MAX_TILE_ZOOM : 13;
    const map = L.map(containerId, { maxZoom: maxMapZoom, zoomControl: false }).setView(initialCenter, initialZoom);
    L.control.zoom({ position: 'topright' }).addTo(map);
    if (cfg.enableScaleBar === true) {
      L.control.scale({ imperial: false, metric: true, position: 'bottomright' }).addTo(map);
    }

    // 2. 全作品共通：左半分(48%)の解説枠と重ならないよう、選択地点を右半分(50%〜100%)の中央へ配置する単一関数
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

    const physicalLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Physical_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: MAX_PHYSICAL_NATIVE_ZOOM,
        maxZoom: maxMapZoom
      }
    );
    const topoStreetLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: MAX_TILE_ZOOM,
        maxZoom: maxMapZoom
      }
    );
    const shadedReliefLayer = L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/World_Shaded_Relief/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: 'Tiles &copy; Esri',
        maxNativeZoom: 13,
        maxZoom: maxMapZoom
      }
    );

    let autoScaleTileEnabled = hasHierarchyTiers;
    function syncAutoScaleBaseLayer() {
      if (!hasHierarchyTiers || !autoScaleTileEnabled) return;
      const z = map.getZoom();
      if (z >= AUTO_STREET_MAP_SWITCH_ZOOM) {
        if (!map.hasLayer(topoStreetLayer)) map.addLayer(topoStreetLayer);
        if (map.hasLayer(physicalLayer)) map.removeLayer(physicalLayer);
      } else {
        if (!map.hasLayer(physicalLayer)) map.addLayer(physicalLayer);
        if (map.hasLayer(topoStreetLayer)) map.removeLayer(topoStreetLayer);
      }
    }
    if (hasHierarchyTiers) {
      syncAutoScaleBaseLayer();
    } else {
      physicalLayer.addTo(map);
    }

    let layerControl = null;
    function rebuildLayerControl() {
      if (layerControl) map.removeControl(layerControl);
      const lg = detectActiveUiLang();
      const baseObj = {};
      if (hasHierarchyTiers) {
        const labels = LAYER_LABELS_HIERARCHY_I18N[lg] || LAYER_LABELS_HIERARCHY_I18N.ja;
        baseObj[labels[0]] = topoStreetLayer;
        baseObj[labels[1]] = physicalLayer;
        baseObj[labels[2]] = shadedReliefLayer;
      } else {
        const labels = LAYER_LABELS_TERRAIN_I18N[lg] || LAYER_LABELS_TERRAIN_I18N.ja;
        baseObj[labels[0]] = physicalLayer;
        baseObj[labels[1]] = shadedReliefLayer;
      }
      layerControl = L.control.layers(baseObj, null, { position: 'topright' }).addTo(map);
    }
    rebuildLayerControl();

    map.on('baselayerchange', () => {
      autoScaleTileEnabled = false;
    });

    const protectedIds = Array.isArray(cfg.protectedControlIds) ? cfg.protectedControlIds : [toastId];
    protectedIds.forEach(ctrlId => {
      const el = document.getElementById(ctrlId);
      if (el && L.DomEvent) {
        L.DomEvent.disableClickPropagation(el);
        L.DomEvent.disableScrollPropagation(el);
      }
    });

    map.createPane('pinsTopPane');
    map.getPane('pinsTopPane').style.zIndex = String(PIN_MARKER_PANE_Z_INDEX);
    map.createPane('selectedPinTopPane');
    map.getPane('selectedPinTopPane').style.zIndex = String(SELECTED_PIN_PANE_Z_INDEX);
    map.createPane('selectedLabelTopPane');
    map.getPane('selectedLabelTopPane').style.zIndex = String(SELECTED_LABEL_PANE_Z_INDEX);

    const natureGroup = L.layerGroup().addTo(map);
    function renderNatureLayers() {
      natureGroup.clearLayers();
      riverLines.forEach(river => {
        const rLine = L.polyline(river.coords, {
          color: '#1976d2',
          weight: RIVER_BASE_WEIGHT_PX,
          opacity: RIVER_BASE_OPACITY
        }).addTo(natureGroup);
        rLine.bindTooltip(localizeNatureName(river), { sticky: true });
        if (typeof cfg.onRiverClick === 'function') {
          rLine.on('click', () => cfg.onRiverClick(river.key));
        }
      });

      naturalFeatures.forEach(feat => {
        const disp = localizeNatureName(feat);
        const icon = natureLabelMode === 'glossary'
          ? L.divIcon({
              className: '',
              html: `<span class="nat-Geo-label ${feat.type === 'mountain' ? 'mountain' : ''}">${escapeHtml(disp)}</span>`,
              iconSize: [NATURE_LABEL_WIDTH_PX, NATURE_LABEL_HEIGHT_PX],
              iconAnchor: [NATURE_LABEL_WIDTH_PX / 2, NATURE_LABEL_HEIGHT_PX / 2]
            })
          : L.divIcon({
              className: feat.type === 'mountain' ? 'nature-label-mountain' : 'nature-label-river',
              html: escapeHtml(disp),
              iconSize: [NATURE_LABEL_WIDTH_PX, NATURE_LABEL_HEIGHT_PX],
              iconAnchor: [NATURE_LABEL_WIDTH_PX / 2, NATURE_LABEL_HEIGHT_PX / 2]
            });
        L.marker([feat.lat, feat.lng], { icon: icon, interactive: false }).addTo(natureGroup);
      });
    }
    renderNatureLayers();

    const baseAreaGroup = L.layerGroup().addTo(map);
    const pinMarkerGroup = L.layerGroup().addTo(map);
    let activeHighlightLayers = [];
    let currentDirectKeys = [];
    let focusedPlaceKey = '';
    let lastFocusedSurface = '';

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
        focusedPlaceKey = '';
        lastFocusedSurface = '';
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

    function drawDirectPins() {
      pinMarkerGroup.clearLayers();
      const directSet = new Set(currentDirectKeys);
      const rawPinPlaces = places.filter(p => isPinPlace(p) && directSet.has(p.key));

      rawPinPlaces.forEach(repPlace => {
        const repKey = repPlace.key;
        const isSelected = focusedPlaceKey === repKey;

        const marker = L.circleMarker([repPlace.lat, repPlace.lng], {
          pane: isSelected ? 'selectedPinTopPane' : 'pinsTopPane',
          radius: PIN_MARKER_RADIUS_PX,
          fillColor: resolvePinFillColor(repPlace, hasHierarchyTiers),
          color: '#ffffff',
          weight: PIN_MARKER_BORDER_WEIGHT_PX,
          fillOpacity: 0.95
        }).addTo(pinMarkerGroup);

        const clsList = ['custom-label'];
        if (isSelected) clsList.push('selected-pin');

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
          `<span class="${clsList.join(' ')}" id="pin-label-${escapeHtml(repKey)}">${escapeHtml(nameOf(repKey))}</span>`,
          tooltipOpts
        );
        marker.on('click', () => {
          autoScaleTileEnabled = hasHierarchyTiers;
          handleMapItemClick(repKey);
        });
      });
    }

    map.on('zoomend', () => {
      syncAutoScaleBaseLayer();
      drawDirectPins();
    });

    function renderPlaceKeys(rawKeysIterable, keepHighlights = false) {
      if (!keepHighlights) {
        clearHighlights(true);
      }
      baseAreaGroup.clearLayers();
      currentDirectKeys = Array.from(new Set(rawKeysIterable || []));
      drawDirectPins();
    }

    function renderOverviewProvinces() {
      clearHighlights(true);
      baseAreaGroup.clearLayers();
      pinMarkerGroup.clearLayers();
      currentDirectKeys = [];
    }

    function renderToastForPlace(found, clickedRawSurface) {
      const toastEl = document.getElementById(toastId);
      if (!toastEl || !found) return;
      const lg = detectActiveUiLang();

      if (hasHierarchyTiers && found.tier) {
        const tierNames = TIER_BADGE_I18N[lg] || TIER_BADGE_I18N.ja;
        const tierBadge = tierNames[Number(found.tier || 4)] || '';
        const pathArr = Array.isArray(found.hierarchy_path) ? found.hierarchy_path : [found.key];
        const ancestorsStr = pathArr.slice(0, -1).map(k => nameOf(k)).join(' › ');
        const pathHtml = ancestorsStr
          ? ` <span style="font-size:0.76rem; color:#d7ccc8;">（${escapeHtml(ancestorsStr)}）</span>`
          : '';
        const badgeHtml = tierBadge
          ? `<span style="background:#5d4037; color:#ffe082; border-radius:3px; padding:1px 5px; font-size:0.7rem; margin-right:5px;">${escapeHtml(tierBadge)}</span>`
          : '';
        toastEl.innerHTML =
          `<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; width:100%;">` +
            `<div style="overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">📍 ${badgeHtml}<strong>${escapeHtml(nameOf(found.key))}</strong>${pathHtml}</div>` +
            `<button onclick="document.getElementById('${escapeHtml(toastId)}').style.display='none'" style="background:transparent; border:none; color:#ccc; cursor:pointer; font-size:0.9rem; line-height:1; padding:0 2px; flex-shrink:0;" title="Close">✕</button>` +
          `</div>`;
        toastEl.style.display = 'inline-flex';
        return;
      }

      const shortTitle = (lg === 'ja' && found.label)
        ? getShortNameWithReading(found.label)
        : nameOf(found.key);
      const modernRaw = (global.ThreeKingdomI18n && typeof global.ThreeKingdomI18n.localPlaceModern === 'function')
        ? global.ThreeKingdomI18n.localPlaceModern(found.key, found.modern)
        : found.modern;
      const modernHtml = formatModernLocationBadge(modernRaw, lg);
      const inlineActionHtml = typeof cfg.buildToastInlineActionHtml === 'function'
        ? cfg.buildToastInlineActionHtml(found, clickedRawSurface)
        : '';
      const bottomExtraHtml = typeof cfg.buildToastBottomHtml === 'function'
        ? cfg.buildToastBottomHtml(found, clickedRawSurface)
        : '';

      toastEl.innerHTML =
        `<div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap; width:100%;">` +
          `<div>📍 <strong>${escapeHtml(shortTitle)}</strong>${modernHtml}</div>` +
          `<span style="display:inline-flex; align-items:center; gap:6px; margin-left:auto;">` +
            `${inlineActionHtml}` +
            `<button onclick="document.getElementById('${escapeHtml(toastId)}').style.display='none'" style="background:transparent; border:none; color:#ccc; cursor:pointer; font-size:0.9rem; line-height:1; padding:0 2px;" title="Close">✕</button>` +
          `</span>` +
        `</div>` +
        `${bottomExtraHtml}`;
      toastEl.style.display = 'block';
    }

    function focusPlace(placeKey, clickedRawSurface = '', showToast = true) {
      if (typeof cfg.beforeFocusPlace === 'function') {
        cfg.beforeFocusPlace();
      }
      const found = placeByKey.get(placeKey);
      clearHighlights(false);
      if (!found) return false;

      focusedPlaceKey = found.key;
      lastFocusedSurface = clickedRawSurface;
      autoScaleTileEnabled = hasHierarchyTiers;

      // 系統B（6階層）は個別 zoom を使用し、系統A（『三國志』等）は狭い地点 zoom(8〜9) を使わず必ず州単位の広域縮尺(STATE_STANDARD_ZOOM=6)を基準にする
      const MIN_PROVINCE_FIT_ZOOM = 5; // 大州（益州・荊州等）を右半分へ収める際の下限縮尺
      const targetZoom = hasHierarchyTiers
        ? (typeof found.zoom === 'number' ? found.zoom : defaultStandardZoom)
        : STATE_STANDARD_ZOOM;

      map.invalidateSize();
      map.stop();

      if (found.is_area && found.area_polygon) {
        const mapSize = map.getSize();
        const polyBounds = L.latLngBounds(found.area_polygon);
        const horizontalPadPx = Math.round(mapSize.x * MAP_LEFT_PANEL_WIDTH_RATIO) + AREA_FIT_RIGHT_MARGIN_PX;
        const boundsZoom = map.getBoundsZoom(polyBounds, false, L.point(horizontalPadPx, AREA_FIT_VERTICAL_MARGIN_PX));
        const targetAreaZoom = hasHierarchyTiers
          ? Math.min(targetZoom, boundsZoom)
          : Math.max(MIN_PROVINCE_FIT_ZOOM, Math.min(STATE_STANDARD_ZOOM, boundsZoom));
        const polyCenter = polyBounds.getCenter();
        setMapViewInRightHalf(polyCenter.lat, polyCenter.lng, targetAreaZoom);

        if (!hasHierarchyTiers || Number(found.tier || 4) > 3) {
          const areaPoly = L.polygon(found.area_polygon, {
            color: '#d84315',
            weight: AREA_HIGHLIGHT_BORDER_WEIGHT_PX,
            dashArray: hasHierarchyTiers ? '6, 4' : undefined,
            fillColor: '#ffab40',
            fillOpacity: hasHierarchyTiers ? 0.16 : 0.22,
            interactive: false
          }).addTo(map);
          activeHighlightLayers.push(areaPoly);
        }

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
        activeHighlightLayers.push(bannerMarker);
      } else if (found.is_river) {
        setMapViewInRightHalf(found.lat, found.lng, targetZoom);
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
      } else {
        if (singlePinOnlyOnFocus) {
          currentDirectKeys = [found.key];
        } else {
          const keysToShow = new Set(currentDirectKeys);
          keysToShow.add(found.key);
          currentDirectKeys = Array.from(keysToShow);
        }

        let pointFocusZoom = targetZoom;
        if (!hasHierarchyTiers) {
          // 系統A（『三國志』等）：狭い郡枠ではなく所属する「州（province）」の枠ポリゴンを優先取得し、州単位の縮尺で表示する
          const primaryProvKey = found.province ? String(found.province).split(/[・\/／]/)[0].trim() : '';
          const provCandidate = primaryProvKey ? placeByKey.get(primaryProvKey) : null;
          const parentCandidate = found.parent_area ? placeByKey.get(found.parent_area) : null;
          const regionArea = (provCandidate && provCandidate.is_area && provCandidate.area_polygon)
            ? provCandidate
            : ((parentCandidate && parentCandidate.is_area && parentCandidate.area_polygon) ? parentCandidate : null);

          if (regionArea) {
            const parentPoly = L.polygon(regionArea.area_polygon, {
              color: '#2e7d32',
              weight: PARENT_AREA_BORDER_WEIGHT_PX,
              dashArray: '6, 4',
              fillColor: '#66bb6a',
              fillOpacity: 0.12,
              interactive: false
            }).addTo(map);
            const pLat = regionArea.area_polygon[0][0];
            const pLng = (regionArea.area_polygon[0][1] + regionArea.area_polygon[1][1]) / 2;
            const parentBanner = L.marker([pLat, pLng], {
              icon: L.divIcon({
                className: '',
                html: `<span class="parent-area-banner-label">${escapeHtml(nameOf(regionArea.key))}</span>`,
                iconSize: [PARENT_BANNER_WIDTH_PX, PARENT_BANNER_HEIGHT_PX],
                iconAnchor: [PARENT_BANNER_WIDTH_PX / 2, PARENT_BANNER_HEIGHT_PX / 2]
              }),
              interactive: false
            }).addTo(map);
            activeHighlightLayers.push(parentPoly, parentBanner);

            const mapSize = map.getSize();
            const rBounds = L.latLngBounds(regionArea.area_polygon);
            const hPadPx = Math.round(mapSize.x * MAP_LEFT_PANEL_WIDTH_RATIO) + AREA_FIT_RIGHT_MARGIN_PX;
            const rZoom = map.getBoundsZoom(rBounds, false, L.point(hPadPx, AREA_FIT_VERTICAL_MARGIN_PX));
            pointFocusZoom = Math.max(MIN_PROVINCE_FIT_ZOOM, Math.min(STATE_STANDARD_ZOOM, rZoom));
          }
        }

        setMapViewInRightHalf(found.lat, found.lng, pointFocusZoom);

        const defaultRadius = hasHierarchyTiers ? DEFAULT_PIN_CIRCLE_RADIUS_M : TERRAIN_DEFAULT_PIN_RADIUS_M;
        const rawRadiusM = typeof found.radius_m === 'number' ? found.radius_m : defaultRadius;
        if (rawRadiusM > 0) {
          const ptCircle = L.circle([found.lat, found.lng], {
            radius: rawRadiusM,
            color: '#c62828',
            weight: PIN_CIRCLE_BORDER_WEIGHT_PX,
            fillColor: '#ff5252',
            fillOpacity: 0.22,
            interactive: false
          }).addTo(map);
          activeHighlightLayers.push(ptCircle);
        }
      }

      syncAutoScaleBaseLayer();
      drawDirectPins();

      const toastEl = document.getElementById(toastId);
      if (!toastEl) return true;
      if (!showToast) {
        toastEl.style.display = 'none';
        return true;
      }
      renderToastForPlace(found, clickedRawSurface);
      return true;
    }

    function refreshLanguageLabels() {
      rebuildLayerControl();
      renderNatureLayers();
      drawDirectPins();
      const toastEl = document.getElementById(toastId);
      if (focusedPlaceKey && toastEl && toastEl.style.display !== 'none') {
        const fp = placeByKey.get(focusedPlaceKey);
        if (fp) renderToastForPlace(fp, lastFocusedSurface);
      }
    }

    if (global.ThreeKingdomI18n && typeof global.ThreeKingdomI18n.onChange === 'function') {
      global.ThreeKingdomI18n.onChange(refreshLanguageLabels);
    }

    return {
      getMap: () => map,
      clearHighlights: clearHighlights,
      renderPlaceKeys: renderPlaceKeys,
      renderOverviewProvinces: renderOverviewProvinces,
      focusPlace: focusPlace,
      refreshLanguageLabels: refreshLanguageLabels
    };
  }

  // 全作品共通の正規エントリ ＆ 既存全作品との100%後方互換エイリアス（すべて同一の単一関数を参照）
  const controllerApi = {
    STATE_STANDARD_ZOOM: STATE_STANDARD_ZOOM,
    create: createStandardMapController
  };
  global.StandardMapController = controllerApi;
  global.AntaraMapController = controllerApi;
  global.ThreeKingdomMapController = controllerApi;
})(window);
