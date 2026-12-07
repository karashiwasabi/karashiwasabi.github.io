/*
 * わが家の味レシピ帳 厳選辞書データ（Hydrogen収集1,924語からHighが重複統合・構造化）
 * - 単独語（string）：1タップでそのまま本文に入り、対応する次候補があれば中段に出す
 * - 展開親（group）：押すと本文を汚さず中段へ部位・別名（豚肩ロースブロック、青ねぎ/白ねぎ/万能ねぎ等）を展開し、
 *   選んだ語を本文へ入れてそのまま次の動作候補へバトンタッチする
 */
window.WagayaVocab = (function () {
  "use strict";

  const ja = {
    ui: {
      nav1: "① 一気に書く",
      nav2: "② 分ける・食器",
      nav3: "③ 完成・送る",
      baseServings: "基準の人数",
      targetServings: "作る人数に換算",
      servingsUnit: "人前",
      clear: "クリア",
      placeholderDraft: "手持ちのレシピ文をそのまま貼り付けるか、下の6分類タブで打てます",
      defaultHint: "よく使う開始ワード（下の6分類タブから選べます）",
      groupPickHintPrefix: "種類を選択：",
      followHintPrefix: "続けて押せる候補：",
      quickPinch: "＋ 少々",
      undo: "↶ 1語戻す",
      newline: "改行 ↵",
      paraBreak: "次の段落 ↵↵",
      totalUtensilsLabel: "最初に出す食器・道具の合計（貼った分が自動集計されます）",
      emptyUtensils: "下のスタンプを押すとここに合計が並びます",
      mergeAbove: "⇅ 上の段落とつなぐ",
      splitHere: "✂ ここで段落を分ける",
      paraPrefix: "段落 ",
      selectedSuffix: "（選択中）",
      dockHintPrefix: "段落 ",
      dockHintSuffix: " に新しく出す器・火・時間・片付けを貼る",
      cleanupPrefix: "片付ける",
      cleanupBtnPrefix: "🚰片付：",
      waitPrefix: "待ち時間",
      titlePlaceholder: "料理名（例：親子丼）",
      addPhotoBtn: "📷 完成写真を1枚そえる（撮る・選ぶ）",
      changePhotoBtn: "📷 写真を撮り直す・変える",
      removePhotoBtn: "外す",
      summaryUtensils: "最初に並べる食器・道具",
      summaryIngredients: "食材・調味料",
      shareBtn: "📤 この人数の1枚画像（PNG）で送る・保存",
      knifeBoardToken: "🔪まな板・包丁"
    },

    units: [
      { unit: "大さじ", isPrefix: true, defaultVal: "1", values: ["1/4", "1/3", "1/2", "1", "1.5", "2", "2.5", "3", "4", "5"] },
      { unit: "小さじ", isPrefix: true, defaultVal: "1", values: ["1/4", "1/3", "1/2", "1", "1.5", "2", "3", "4"] },
      { unit: "g", isPrefix: false, defaultVal: "200", values: ["5", "10", "15", "20", "30", "40", "50", "80", "100", "150", "200", "250", "300", "400", "500"] },
      { unit: "ml", isPrefix: false, defaultVal: "200", values: ["15", "30", "50", "60", "80", "100", "120", "150", "200", "250", "300", "400", "500", "1000", "2000"] },
      { unit: "個", isPrefix: false, defaultVal: "1", values: ["1/6", "1/4", "1/3", "1/2", "1", "2", "3", "4", "5", "6"] },
      { unit: "本", isPrefix: false, defaultVal: "1", values: ["1/4", "1/3", "1/2", "1", "2", "3", "4", "5", "6"] },
      { unit: "枚", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3", "4", "5", "6"] },
      { unit: "かけ", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3", "4"] },
      { unit: "パック", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3"] },
      { unit: "丁", isPrefix: false, defaultVal: "1", values: ["1/4", "1/3", "1/2", "1", "2"] },
      { unit: "杯", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3"] },
      { unit: "分", isPrefix: false, defaultVal: "4", values: ["1", "1.5", "2", "2.5", "3", "4", "5", "7", "10", "15", "20", "30", "40"] },
      { unit: "秒", isPrefix: false, defaultVal: "30", values: ["10", "15", "20", "30", "40", "50"] }
    ],

    // 整理された6分類パッド（器・設備・火・動きを「切る・下準備」「火加減・加熱」「器・鍋・袋」の3つへ明確に分離）
    categories: [
      {
        id: "meat_fish",
        label: "🥩 肉・魚・卵",
        items: [
          { group: "豚肉", label: "豚肉 ▸" },
          { group: "鶏肉", label: "鶏肉 ▸" },
          { group: "牛肉", label: "牛肉 ▸" },
          { group: "ひき肉", label: "ひき肉 ▸" },
          { group: "加工肉", label: "ベーコン・ハム ▸" },
          { group: "鮭・魚", label: "鮭・切り身魚 ▸" },
          { group: "青魚・干物", label: "さば・干物 ▸" },
          { group: "えび・貝", label: "えび・いか・貝 ▸" },
          { group: "缶詰・練り物", label: "ツナ・練り物 ▸" },
          { group: "卵類", label: "卵 ▸" }
        ]
      },
      {
        id: "veg_staple",
        label: "🥬 野菜・豆・麺",
        items: [
          { word: "玉ねぎ" },
          { group: "ねぎ", label: "ねぎ ▸" },
          { word: "じゃがいも" },
          { word: "にんじん" },
          { word: "大根" },
          { word: "キャベツ" },
          { word: "白菜" },
          { group: "葉物野菜", label: "ほうれん草・葉物 ▸" },
          { group: "実野菜", label: "なす・ピーマン・トマト ▸" },
          { group: "根菜・豆", label: "ごぼう・豆・いも ▸" },
          { word: "もやし" },
          { word: "にんにく" },
          { word: "しょうが" },
          { group: "薬味野菜", label: "三つ葉・大葉・薬味 ▸" },
          { group: "きのこ", label: "きのこ ▸" },
          { group: "豆腐・大豆", label: "豆腐・揚げ・納豆 ▸" },
          { group: "海藻・乾物", label: "しらたき・海藻・乾物 ▸" },
          { group: "米・麺・粉", label: "ご飯・麺・粉 ▸" }
        ]
      },
      {
        id: "seasoning",
        label: "🧂 水・味・油",
        items: [
          { word: "水" },
          { group: "だし", label: "だし・スープの素 ▸" },
          { group: "醤油類", label: "醤油・つゆ ▸" },
          { word: "みりん" },
          { word: "料理酒" },
          { word: "砂糖" },
          { word: "塩" },
          { word: "塩こしょう" },
          { group: "味噌・酢", label: "味噌・酢・ポン酢 ▸" },
          { group: "油・脂", label: "サラダ油・ごま油・バター ▸" },
          { group: "洋風ソース", label: "マヨ・ケチャップ・洋風 ▸" },
          { group: "中華・韓国", label: "オイスター・豆板醤・中華 ▸" },
          { group: "スパイス・薬味", label: "こしょう・からし・スパイス ▸" },
          { word: "水溶き片栗粉" }
        ]
      },
      {
        id: "prep_cut",
        label: "🔪 切る・下準備",
        items: [
          { group: "切り方", label: "切り方を選ぶ ▸" },
          { word: "一口大に切る" },
          { word: "薄切り" },
          { word: "みじん切り" },
          { word: "千切り" },
          { word: "小口切り" },
          { word: "すりおろす" },
          { word: "皮をむく" },
          { group: "下処理", label: "種・筋・アク処理 ▸" },
          { word: "水にさらす" },
          { word: "水気を切る" },
          { word: "キッチンペーパーで拭く" },
          { word: "下茹でする" },
          { word: "下味をもみ込む" },
          { group: "粉・衣", label: "粉・衣をつける ▸" },
          { word: "溶きほぐす" },
          { word: "合わせておく" },
          { word: "よく混ぜる" }
        ]
      },
      {
        id: "heat_cook",
        label: "🔥 火加減・加熱",
        items: [
          { word: "弱火", badge: "heat" },
          { word: "中火", badge: "heat" },
          { word: "強火", badge: "heat" },
          { word: "火を止める", badge: "stop" },
          { word: "待ち時間", badge: "wait" },
          { word: "油を熱する" },
          { group: "焼く動作", label: "焼く・蒸し焼き ▸" },
          { group: "炒める動作", label: "炒める ▸" },
          { word: "お湯を沸かす" },
          { group: "茹でる動作", label: "茹でる・湯切り ▸" },
          { group: "煮る動作", label: "煮る・煮込む・アク取り ▸" },
          { group: "揚げる・レンジ", label: "揚げる・レンジ・グリル ▸" },
          { word: "一度取り出す" },
          { word: "戻し入れる" },
          { word: "絡める" },
          { word: "とろみをつける" },
          { word: "味を調える" },
          { group: "冷まし・盛り付け", label: "冷ます・盛り付ける ▸" }
        ]
      },
      {
        id: "tools_vessels",
        label: "🍳 器・鍋・袋",
        items: [
          { word: "フライパン" },
          { group: "鍋類", label: "鍋・深鍋 ▸" },
          { word: "蓋をする" },
          { word: "落とし蓋をする" },
          { word: "ボウル" },
          { word: "ザル" },
          { word: "バット" },
          { group: "袋・シート", label: "ポリ袋・ラップ・ホイル ▸" },
          { word: "小鉢" },
          { word: "小皿" },
          { word: "中皿" },
          { word: "大皿" },
          { word: "丼" },
          { word: "菜箸" },
          { word: "トング" },
          { word: "木べら" },
          { word: "お玉" },
          { word: "電子レンジ" },
          { word: "冷蔵庫" }
        ]
      }
    ],

    // 親ボタン ➔ 具体的な部位・別名展開（選んだ履歴が先頭に学習される）
    groups: {
      "豚肉": {
        unit: "g",
        followKey: "_meat_prep",
        choices: [
          "豚こま切れ", "豚バラ薄切り", "豚バラブロック", "豚肩ロースブロック",
          "豚肩ロース薄切り", "豚ロース薄切り", "豚ロース厚切り", "豚ロースしょうが焼き用",
          "豚もも薄切り", "豚ヒレブロック", "豚スペアリブ"
        ]
      },
      "鶏肉": {
        unit: "g",
        followKey: "_meat_prep",
        choices: [
          "鶏もも肉", "鶏むね肉", "鶏ささみ", "鶏手羽元",
          "鶏手羽先", "鶏手羽中", "鶏ももから揚げ用", "鶏レバー", "鶏砂肝", "鶏せせり"
        ]
      },
      "牛肉": {
        unit: "g",
        followKey: "_meat_prep",
        choices: [
          "牛切り落とし", "牛こま切れ", "牛バラ薄切り", "牛肩ロース薄切り",
          "牛ももブロック", "牛ステーキ用", "牛すじ", "牛タン"
        ]
      },
      "ひき肉": {
        unit: "g",
        followKey: "_mince_prep",
        choices: ["合いびき肉", "豚ひき肉", "鶏ひき肉", "牛ひき肉", "鶏むねひき肉"]
      },
      "加工肉": {
        unit: "g",
        followKey: "_cut_common",
        choices: ["ベーコン", "厚切りベーコン", "ハーフベーコン", "ウインナー", "ロースハム", "生ハム", "焼豚", "スパム"]
      },
      "鮭・魚": {
        unit: "枚",
        followKey: "_fish_prep",
        choices: ["生鮭", "塩鮭", "サーモン", "ぶり", "たら", "さわら", "めかじき", "たい", "かれい", "うなぎ蒲焼き"]
      },
      "青魚・干物": {
        unit: "枚",
        followKey: "_fish_prep",
        choices: ["さば", "塩さば", "あじ", "あじの開き", "さんま", "いわし", "ほっけ", "ししゃも", "しらす"]
      },
      "えび・貝": {
        unit: "g",
        followKey: "_seafood_prep",
        choices: ["むきえび", "えび", "いか", "ゆでだこ", "あさり", "しじみ", "ほたて", "牡蠣"]
      },
      "缶詰・練り物": {
        unit: "個",
        followKey: "_cut_common",
        choices: ["ツナ缶", "さば水煮缶", "カットトマト缶", "ホールトマト缶", "コーン缶", "ちくわ", "カニカマ", "かまぼこ", "さつま揚げ", "はんぺん"]
      },
      "卵類": {
        unit: "個",
        followKey: "_egg_prep",
        choices: ["卵", "卵黄", "卵白", "ゆで卵", "温泉卵", "うずら卵"]
      },
      "ねぎ": {
        unit: "本",
        followKey: "_negi_prep",
        choices: ["長ねぎ", "白ねぎ", "青ねぎ", "万能ねぎ", "小ねぎ", "九条ねぎ", "わけぎ"]
      },
      "葉物野菜": {
        unit: "パック",
        followKey: "_leaf_prep",
        choices: ["ほうれん草", "小松菜", "チンゲン菜", "水菜", "春菊", "豆苗", "レタス", "サニーレタス", "かいわれ大根", "セロリ", "ブロッコリー", "アスパラガス", "にら"]
      },
      "実野菜": {
        unit: "個",
        followKey: "_veg_prep",
        choices: ["なす", "ピーマン", "赤パプリカ", "黄パプリカ", "きゅうり", "トマト", "ミニトマト", "ズッキーニ", "ゴーヤ", "オクラ", "かぼちゃ", "アボカド", "とうもろこし"]
      },
      "根菜・豆": {
        unit: "個",
        followKey: "_root_prep",
        choices: ["ごぼう", "れんこん", "里芋", "さつまいも", "長いも", "かぶ", "たけのこ水煮", "いんげん", "絹さや", "スナップえんどう", "枝豆", "大豆水煮"]
      },
      "薬味野菜": {
        unit: "本",
        followKey: "_yakumi_prep",
        choices: ["三つ葉", "大葉", "みょうが", "パセリ", "バジル", "パクチー", "レモン", "ゆず"]
      },
      "きのこ": {
        unit: "パック",
        followKey: "_mushroom_prep",
        choices: ["しめじ", "えのき", "エリンギ", "生しいたけ", "干ししいたけ", "まいたけ", "マッシュルーム", "なめこ", "きくらげ"]
      },
      "豆腐・大豆": {
        unit: "丁",
        followKey: "_tofu_prep",
        choices: ["木綿豆腐", "絹ごし豆腐", "厚揚げ", "油揚げ", "焼き豆腐", "高野豆腐", "納豆", "豆乳"]
      },
      "海藻・乾物": {
        unit: "パック",
        followKey: "_kanbutsu_prep",
        choices: ["しらたき", "板こんにゃく", "乾燥わかめ", "だし昆布", "塩昆布", "刻みのり", "焼きのり", "ひじき", "春雨", "切り干し大根", "かつお節"]
      },
      "米・麺・粉": {
        unit: "g",
        followKey: "_staple_prep",
        choices: ["温かいご飯", "ご飯", "米", "切り餅", "うどん", "冷凍うどん", "そば", "そうめん", "中華麺", "焼きそば麺", "パスタ", "餃子の皮", "食パン", "薄力粉", "片栗粉", "パン粉"]
      },
      "だし": {
        unit: "ml",
        followKey: null,
        choices: ["だし", "顆粒和風だし", "鶏ガラスープの素", "コンソメ", "白だし", "昆布だし", "かつおだし"]
      },
      "醤油類": {
        unit: "大さじ",
        followKey: null,
        choices: ["醤油", "薄口しょうゆ", "めんつゆ2倍濃縮", "めんつゆ3倍濃縮", "ぽん酢しょうゆ"]
      },
      "味噌・酢": {
        unit: "大さじ",
        followKey: null,
        choices: ["味噌", "合わせ味噌", "赤味噌", "白味噌", "酢", "米酢", "黒酢", "すし酢", "かんたん酢", "レモン汁"]
      },
      "油・脂": {
        unit: "大さじ",
        followKey: null,
        choices: ["サラダ油", "ごま油", "オリーブ油", "こめ油", "バター", "ラー油", "牛脂"]
      },
      "洋風ソース": {
        unit: "大さじ",
        followKey: null,
        choices: ["マヨネーズ", "ケチャップ", "中濃ソース", "ウスターソース", "とんかつソース", "お好みソース", "粒マスタード", "白ワイン", "赤ワイン", "牛乳", "生クリーム", "ピザ用チーズ", "粉チーズ"]
      },
      "中華・韓国": {
        unit: "小さじ",
        followKey: null,
        choices: ["オイスターソース", "豆板醤", "甜麺醤", "コチュジャン", "紹興酒", "ナンプラー", "カレールウ", "カレー粉"]
      },
      "スパイス・薬味": {
        unit: "少々",
        followKey: null,
        choices: ["黒こしょう", "粗びき黒こしょう", "こしょう", "一味唐辛子", "七味唐辛子", "鷹の爪", "からし", "わさび", "柚子胡椒", "白ごま", "すりごま", "おろしにんにくチューブ", "おろししょうがチューブ", "カルダモン", "ナツメグ", "ローリエ"]
      },
      "切り方": {
        unit: null,
        followKey: null,
        choices: [
          "薄切り", "斜め薄切り", "小口切り", "みじん切り", "粗みじん切り",
          "くし切り", "乱切り", "いちょう切り", "半月切り", "輪切り",
          "千切り", "細切り", "ざく切り", "一口大に切る", "削ぎ切り", "角切り", "短冊切り", "ささがき"
        ]
      },
      "下処理": {
        unit: null,
        followKey: null,
        choices: [
          "ヘタを取る", "種とワタを取る", "芯を取る", "石づきを取る", "筋を取る",
          "背ワタを取る", "フォークで穴を開ける", "塩もみする", "アク抜きをする", "油抜きをする", "水で戻す", "解凍する"
        ]
      },
      "粉・衣": {
        unit: null,
        followKey: null,
        choices: ["薄力粉をまぶす", "片栗粉をまぶす", "余分な粉をはたく", "溶き卵にくぐらせる", "パン粉をつける"]
      },
      "焼く動作": {
        unit: "分",
        followKey: null,
        choices: ["皮目から焼く", "両面焼く", "焼き色がつくまで焼く", "こんがり焼く", "裏返す", "触らずに焼く", "蓋をして蒸し焼きにする"]
      },
      "炒める動作": {
        unit: "分",
        followKey: null,
        choices: ["しんなりするまで炒める", "香りが出るまで炒める", "色が変わるまで炒める", "強火でサッと炒める", "ほぐしながら炒める", "炒め合わせる"]
      },
      "茹でる動作": {
        unit: "分",
        followKey: null,
        choices: ["茹でる", "塩ゆでする", "表示より1分短く茹でる", "さっと茹でる", "ザルにあげる", "湯切りする", "冷水にとる"]
      },
      "煮る動作": {
        unit: "分",
        followKey: null,
        choices: ["煮立たせる", "アクを取る", "蓋をして弱火で煮込む", "落とし蓋をして煮る", "コトコト煮る", "途中上下を返す", "煮詰める", "照りが出るまで絡める"]
      },
      "揚げる・レンジ": {
        unit: "分",
        followKey: null,
        choices: ["170℃で揚げる", "180℃で揚げる", "揚げ焼きにする", "油を切る", "ラップをしてレンジ加熱", "トースターで焼く", "グリルで焼く", "オーブンで焼く"]
      },
      "冷まし・盛り付け": {
        unit: null,
        followKey: null,
        choices: ["余熱で火を通す", "汁ごと冷ます", "味を含ませる", "粗熱を取る", "冷蔵庫で冷やす", "皿に盛る", "丼に盛る", "上からかける", "仕上げに散らす", "添える"]
      },
      "鍋類": {
        unit: null,
        followKey: null,
        choices: ["鍋", "小鍋", "大鍋", "深型フライパン", "卵焼き器", "土鍋", "圧力鍋", "耐熱ボウル", "耐熱皿"]
      },
      "袋・シート": {
        unit: null,
        followKey: null,
        choices: ["ポリ袋", "アイラップ", "ジッパー付き保存袋", "キッチンペーパー", "ラップ", "アルミホイル", "クッキングシート", "だしパック"]
      }
    },

    // 選んだ食材・動作の直後に中段へ出る「次の動き」候補
    followUps: {
      "_meat_prep": ["一口大に切る", "削ぎ切り", "食べやすい厚さに切る", "塩こしょう", "ボウル", "ポリ袋", "下味をもみ込む", "片栗粉をまぶす", "皮目から焼く"],
      "_mince_prep": ["ボウル", "塩こしょう", "粘りが出るまでこねる", "色が変わるまで炒める"],
      "_fish_prep": ["塩を振る", "キッチンペーパーで拭く", "一口大に切る", "薄力粉をまぶす", "皮目から焼く", "グリルで焼く"],
      "_seafood_prep": ["背ワタを取る", "砂抜きをする", "水洗いする", "水気を拭く", "酒を振る"],
      "_egg_prep": ["小鉢", "軽く溶く", "割り入れる", "半量回し入れる", "蓋をして蒸し焼き", "半熟手前で火を止める"],
      "_negi_prep": ["青い部分", "白い部分", "小口切り", "斜め薄切り", "みじん切り", "白髪ねぎにする", "小皿", "仕上げに散らす"],
      "_leaf_prep": ["ざく切り", "3〜4cm幅に切る", "千切り", "水にさらす", "水気を切る", "さっと茹でる", "水気を絞る"],
      "_veg_prep": ["乱切り", "薄切り", "細切り", "くし切り", "ヘタを取る", "種とワタを取る", "水にさらす"],
      "_root_prep": ["皮をむく", "一口大に切る", "乱切り", "いちょう切り", "ささがき", "水にさらす", "下茹でする"],
      "_yakumi_prep": ["葉と軸に分ける", "小口切り", "千切り", "みじん切り", "小皿によけておく", "仕上げにのせる"],
      "_mushroom_prep": ["石づきを取る", "手でほぐす", "薄切り", "水で戻す"],
      "_tofu_prep": ["キッチンペーパーで水切り", "さいの目切り", "食べやすい大きさに切る", "油抜きをする"],
      "_kanbutsu_prep": ["水で戻す", "下茹でする", "ザルにあげる", "食べやすい長さに切る"],
      "_staple_prep": ["丼に盛る", "皿に盛る", "お湯を沸かす", "表示通り茹でる", "ザルにあげる"],
      "_cut_common": ["薄切り", "短冊切り", "一口大に切る", "水気を切る"],

      "玉ねぎ": ["薄切り", "くし切り", "みじん切り", "しんなりするまで炒める"],
      "じゃがいも": ["皮をむく", "一口大に切る", "水にさらす", "水気を切る", "竹串がスッと通るまで"],
      "にんじん": ["皮をむく", "いちょう切り", "乱切り", "細切り", "千切り"],
      "大根": ["皮をむく", "いちょう切り", "輪切り", "大根おろしにする", "下茹でする"],
      "キャベツ": ["千切り", "ざく切り", "水にさらす", "水気を切る", "冷蔵庫で冷やす", "皿に敷く"],
      "白菜": ["ざく切り", "芯と葉に分ける", "そぎ切り"],
      "もやし": ["水洗いする", "水気を切る", "強火でサッと炒める"],
      "にんにく": ["みじん切り", "薄切り", "すりおろす", "弱火で香り出し"],
      "しょうが": ["皮ごと", "すりおろす", "みじん切り", "千切り", "仕上げに加えて絡める"],
      "水溶き片栗粉": ["火を弱める", "少しずつ加える", "混ぜ続けながらとろみをつける"],
      "フライパン": ["サラダ油", "ごま油", "オリーブ油", "バター", "中火", "弱火", "あいた所に", "蓋をする"],
      "ボウル": ["水にさらす", "下味をもみ込む", "合わせておく", "よく混ぜる"],
      "ザル": ["水気を切る", "あげる", "湯切りする"],
      "ポリ袋": ["下味をもみ込む", "粉をまぶす", "冷蔵庫で休ませる"],
      "火を止める": ["余熱で火を通す", "汁ごと冷ます", "蓋をしておく", "味を含ませる"],
      "待ち時間": ["ボウルで調味料を合わせる", "付け合わせを切る", "冷蔵庫で冷やす", "生肉の皿と箸を片付ける", "洗い物", "ご飯を盛る"],
      "冷蔵庫": ["冷やしておく", "休ませる", "味をなじませる"],
      "電子レンジ": ["ラップをかけて加熱", "600W", "温める"]
    },

    wordUnits: {
      "玉ねぎ": "個", "じゃがいも": "個", "キャベツ": "個", "トマト": "個", "なす": "本",
      "にんじん": "本", "大根": "本", "きゅうり": "本", "ごぼう": "本", "長ねぎ": "本", "白ねぎ": "本",
      "にんにく": "かけ", "しょうが": "g", "もやし": "パック",
      "水": "ml", "だし": "ml", "牛乳": "ml", "豆乳": "ml", "生クリーム": "ml",
      "みりん": "大さじ", "料理酒": "大さじ", "砂糖": "大さじ", "醤油": "大さじ",
      "サラダ油": "大さじ", "ごま油": "大さじ", "オリーブ油": "大さじ",
      "マヨネーズ": "大さじ", "ケチャップ": "大さじ", "オイスターソース": "大さじ", "水溶き片栗粉": "大さじ",
      "塩": "小さじ", "鶏ガラスープの素": "小さじ", "コンソメ": "小さじ", "豆板醤": "小さじ",
      "バター": "g", "お玉": "杯"
    },

    defaultStartWords: ["豚肉", "鶏肉", "玉ねぎ", "ねぎ", "キャベツ", "フライパン", "鍋"]
  };

  // --- 日英10本の料理動画観察メモ（ja_01〜05 / en_01〜05）に基づく単位・食材・器具・並行＆拭き取り動作の統合補完 ---
  ja.ui.samplePrompt = "📄 見本レシピを選ぶ";

  function insertJaUnitAfter(targetUnit, spec) {
    for (let i = 0; i < ja.units.length; i++) {
      if (ja.units[i].unit === targetUnit) {
        ja.units.splice(i + 1, 0, spec);
        return;
      }
    }
    ja.units.push(spec);
  }

  // ml の実用値（20ml, 600ml, 800ml, 1600ml）を補完し、cc・カップ・切れ・束・片・振り・つまみ を追加
  ja.units.forEach(function (u) {
    if (u.unit === "ml") {
      u.values = ["15", "20", "30", "50", "60", "80", "100", "120", "150", "200", "250", "300", "400", "500", "600", "800", "1000", "1600", "2000"];
    }
  });
  insertJaUnitAfter("g", { unit: "kg", isPrefix: false, defaultVal: "1", values: ["0.5", "1", "1.5", "2"] });
  insertJaUnitAfter("ml", { unit: "cc", isPrefix: false, defaultVal: "200", values: ["15", "20", "30", "50", "80", "100", "150", "200", "300", "400", "500", "600", "800", "1600"] });
  insertJaUnitAfter("cc", { unit: "カップ", isPrefix: false, defaultVal: "1", values: ["1/4", "1/3", "1/2", "1", "1.5", "2", "3", "4"] });
  insertJaUnitAfter("枚", { unit: "切れ", isPrefix: false, defaultVal: "2", values: ["1", "2", "3", "4", "5", "6"] });
  insertJaUnitAfter("かけ", { unit: "片", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3", "4"] });
  insertJaUnitAfter("パック", { unit: "袋", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3", "4"] });
  insertJaUnitAfter("袋", { unit: "缶", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3"] });
  insertJaUnitAfter("缶", { unit: "束", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2", "3", "4"] });
  insertJaUnitAfter("杯", { unit: "振り", isPrefix: false, defaultVal: "2", values: ["1", "2", "3", "5", "8", "10"] });
  insertJaUnitAfter("振り", { unit: "つまみ", isPrefix: false, defaultVal: "1", values: ["1", "2", "3"] });
  insertJaUnitAfter("つまみ", { unit: "cm", isPrefix: false, defaultVal: "2", values: ["0.5", "1", "1.5", "2", "3", "4", "5", "7", "10"] });

  // 切り身魚の規定単位を「切れ」へ適正化
  ja.groups["鮭・魚"].unit = "切れ";
  ja.groups["青魚・干物"].unit = "切れ";

  // 食材・調味料グループ拡充（ja_01〜05）
  ja.groups["豚肉"].choices.push("豚バラしゃぶしゃぶ用", "豚ロースしゃぶしゃぶ用");
  ja.groups["葉物野菜"].choices.push("カット野菜");
  ja.groups["実野菜"].choices.push("ししとう", "スイートコーン");
  ja.groups["根菜・豆"].choices.push("メークイン", "男爵いも", "大根おろし");
  ja.groups["きのこ"].choices.push("乾燥きくらげ");
  ja.groups["豆腐・大豆"].choices.push("無調整豆乳");
  ja.groups["海藻・乾物"].choices.push("お茶漬け海苔", "たらこ茶づけ", "梅干茶づけ", "紅しょうが", "削り節");
  ja.groups["米・麺・粉"].choices.push("棒ラーメン", "細めのパスタ");
  ja.groups["だし"].choices.push("丸鶏がらスープ");
  ja.groups["油・脂"].choices.push("ラード");
  ja.groups["洋風ソース"].choices.push("ミックスチーズ", "トマトジュース");
  ja.groups["中華・韓国"].choices.push("付属の粉末スープ", "付属の調味油");
  ja.groups["スパイス・薬味"].choices.push("テーブルコショウ", "ガーリックパウダー", "おろしにんにく", "おろししょうが");

  // 切り方・下処理・加熱・拭き取り／洗い回し動作拡充（ja_01〜05）
  ja.groups["切り方"].choices.push("斜め乱切り", "厚めのくし切り", "細かめのみじん切り");
  ja.groups["下処理"].choices.push(
    "観音開きにする", "厚い部分を開く", "叩いて薄く伸ばす", "包丁で切れ目を入れる",
    "水気をよく絞る", "手でちぎる", "崩しながら混ぜる", "油ごと入れる", "汁ごと使う",
    "砂糖が溶けるまで混ぜる", "2回に分けて入れる"
  );
  ja.groups["焼く動作"].choices.push(
    "盛り付ける表側を下にして焼く", "箸で押さえながら焼く", "側面に立てかけて皮を焼く", "バーナーで炙る"
  );
  ja.groups["炒める動作"].choices.push("きつね色になるまで焦がす");
  ja.groups["茹でる動作"].choices.push(
    "別鍋でお湯を沸かす", "表示より1分長く茹でる", "氷水で締める", "水でさっと締める", "流水で洗って締める"
  );
  ja.groups["煮る動作"].choices.push(
    "先に煮立たせる", "煮汁に浸す", "半量を入れる", "残りの半量を加える",
    "フライパンをゆすりながら絡める", "鍋底に線が描けるまで煮詰める",
    "とろみがつく寸前で火を止める", "火を強めて水分を飛ばす"
  );
  ja.groups["鍋類"].choices.push("小さいフライパン", "グラタン皿", "耐熱容器");
  ja.groups["拭く・整える"] = {
    unit: null,
    followKey: null,
    choices: [
      "余分な脂をペーパーで拭き取る", "フライパンをさっと洗う", "落とし蓋を再利用する",
      "キッチンバサミで切る", "おかか和えにする", "麺を整える"
    ]
  };
  ja.groups["調理ツール"] = {
    unit: null,
    followKey: null,
    choices: [
      "まな板", "包丁", "キッチンバサミ", "ピーラー", "おろし器", "ゴムべら", "計量カップ",
      "計量スプーン", "肉叩き", "竹串", "キッチンタイマー", "ガスバーナー"
    ]
  };

  ja.categories.forEach(function (cat) {
    if (cat.id === "seasoning") {
      cat.items.splice(1, 0, { word: "追い水" }, { word: "氷水" });
    } else if (cat.id === "heat_cook") {
      cat.items.splice(1, 0, { word: "弱めの中火", badge: "heat" });
      cat.items.splice(3, 0, { word: "強めの中火", badge: "heat" });
      cat.items.push(
        { word: "火を少し弱める" },
        { word: "火をつけ直す" },
        { group: "拭く・整える", label: "脂拭き・洗い回し ▸" }
      );
    } else if (cat.id === "tools_vessels") {
      cat.items.push(
        { word: "中鉢" },
        { word: "ココット" },
        { word: "大きめのボウル" },
        { word: "トースター" },
        { group: "調理ツール", label: "ハサミ・おろし・道具 ▸" }
      );
    }
  });

  ja.followUps["_meat_prep"].unshift("観音開きにする", "叩いて薄く伸ばす");
  ja.followUps["_fish_prep"].push("盛り付ける表側を下にして焼く", "余分な脂をペーパーで拭き取る", "フライパンをゆすりながら絡める");
  ja.followUps["にんにく"].push("細かめのみじん切り", "きつね色になるまで焦がす");
  ja.followUps["待ち時間"].push("別鍋でお湯を沸かす", "氷水を用意する", "調味料のボトルを片付ける");

  Object.assign(ja.wordUnits, {
    "生鮭": "切れ", "塩鮭": "切れ", "サーモン": "切れ", "ぶり": "切れ", "たら": "切れ", "さわら": "切れ", "さば": "切れ", "塩さば": "切れ",
    "ししとう": "本", "メークイン": "個", "男爵いも": "個",
    "ツナ缶": "缶", "さば水煮缶": "缶", "カットトマト缶": "缶", "ホールトマト缶": "缶", "コーン缶": "缶",
    "お茶漬け海苔": "袋", "たらこ茶づけ": "袋", "梅干茶づけ": "袋", "棒ラーメン": "袋", "カット野菜": "袋",
    "トマトジュース": "cc", "無調整豆乳": "cc", "追い水": "カップ",
    "おろしにんにく": "g", "おろししょうが": "g", "乾燥きくらげ": "g", "ミックスチーズ": "g",
    "ガーリックパウダー": "振り", "テーブルコショウ": "振り",
    "にんにくチューブ": "cm", "しょうがチューブ": "cm", "練りからし": "cm", "わさび": "cm", "昆布": "cm"
  });

  // --- 英語版厳選辞書（北米・英国シェフ実レシピ対応：オーブン温度・時間・個数単位・6分類） ---
  const en = {
    ui: {
      nav1: "1. Quick Write",
      nav2: "2. Split & Dishes",
      nav3: "3. Card & Share",
      baseServings: "Base Servings",
      targetServings: "Scale to",
      servingsUnit: "srv",
      clear: "Clear",
      samplePrompt: "📄 Load Sample Recipe",
      placeholderDraft: "Paste any recipe text directly, or tap words & drum below",
      defaultHint: "Quick start words (or pick from the 6 tabs below)",
      groupPickHintPrefix: "Choose cut / type: ",
      followHintPrefix: "Common next words: ",
      quickPinch: "+ pinch",
      undo: "↶ Undo",
      newline: "Line ↵",
      paraBreak: "Next Block ↵↵",
      totalUtensilsLabel: "Total Cookware & Dishes Needed Upfront",
      emptyUtensils: "Tap stamps below to count dishes needed",
      mergeAbove: "⇅ Merge with above",
      splitHere: "✂ Split into new block here",
      paraPrefix: "Step ",
      selectedSuffix: " (Selected)",
      dockHintPrefix: "Add dishes, heat, time & cleanup to Step ",
      dockHintSuffix: "",
      cleanupPrefix: "Clean up",
      cleanupBtnPrefix: "🚰Clean: ",
      waitPrefix: "Meanwhile",
      titlePlaceholder: "Recipe Title (e.g. Braised Pork & Eggs)",
      addPhotoBtn: "📷 Add Finished Dish Photo",
      changePhotoBtn: "📷 Change Dish Photo",
      removePhotoBtn: "Remove",
      summaryUtensils: "Get Ready Before Cooking",
      summaryIngredients: "Ingredients",
      shareBtn: "📤 Share / Save as Single PNG Image",
      knifeBoardToken: "🔪Knife & Board"
    },

    units: [
      { unit: "tbsp", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "1.5", "2", "3", "4", "5"] },
      { unit: "heaped tbsp", isPrefix: false, defaultVal: "1", values: ["1", "2", "3"] },
      { unit: "tsp", isPrefix: false, defaultVal: "1", values: ["1/4", "1/2", "1", "1.5", "2", "3"] },
      { unit: "cup", isPrefix: false, defaultVal: "1", values: ["1/4", "1/3", "1/2", "2/3", "3/4", "1", "1.5", "2", "3", "4"] },
      { unit: "oz", isPrefix: false, defaultVal: "8", values: ["2", "4", "6", "8", "12", "14", "16"] },
      { unit: "lb", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "1.5", "2", "3", "4"] },
      { unit: "g", isPrefix: false, defaultVal: "200", values: ["10", "30", "50", "100", "150", "200", "250", "300", "400", "500"] },
      { unit: "kg", isPrefix: false, defaultVal: "1", values: ["0.5", "1", "1.5", "2"] },
      { unit: "ml", isPrefix: false, defaultVal: "200", values: ["30", "60", "80", "100", "150", "200", "300", "400", "500"] },
      { unit: "L", isPrefix: false, defaultVal: "1", values: ["0.5", "1", "1.5", "2"] },
      { unit: "pcs", isPrefix: false, defaultVal: "2", values: ["1/2", "1", "2", "3", "4", "6", "8"] },
      { unit: "slice", isPrefix: false, defaultVal: "2", values: ["1", "2", "4", "6", "8"] },
      { unit: "clove", isPrefix: false, defaultVal: "2", values: ["1", "2", "3", "4", "6"] },
      { unit: "stalk", isPrefix: false, defaultVal: "2", values: ["1/2", "1", "2", "3", "4"] },
      { unit: "knob", isPrefix: false, defaultVal: "1", values: ["1", "2"] },
      { unit: "splash", isPrefix: false, defaultVal: "1", values: ["1", "2"] },
      { unit: "can", isPrefix: false, defaultVal: "1", values: ["1/2", "1", "2"] },
      { unit: "pack", isPrefix: false, defaultVal: "1", values: ["1", "2", "3"] },
      { unit: "inch", isPrefix: false, defaultVal: "1/2", values: ["1/4", "1/2", "1", "2"] },
      { unit: "cm", isPrefix: false, defaultVal: "2", values: ["0.5", "1", "1.5", "2", "3", "4", "5", "7", "10"] },
      { unit: "min", isPrefix: false, defaultVal: "5", values: ["1", "2", "3", "4", "5", "7", "10", "15", "20", "25", "30", "45", "60", "75"] },
      { unit: "sec", isPrefix: false, defaultVal: "30", values: ["15", "20", "30", "45"] },
      { unit: "hr", isPrefix: false, defaultVal: "1", values: ["0.5", "1", "1.25", "1.5", "2"] },
      { unit: "°F", isPrefix: false, defaultVal: "375", values: ["325", "350", "375", "400", "425", "450"] },
      { unit: "°C", isPrefix: false, defaultVal: "190", values: ["160", "170", "180", "190", "200", "220"] }
    ],

    categories: [
      {
        id: "meat_fish",
        label: "🥩 Meat & Fish",
        items: [
          { group: "Pork", label: "Pork ▸" },
          { group: "Chicken", label: "Chicken ▸" },
          { group: "Beef", label: "Beef ▸" },
          { word: "bacon" },
          { word: "sausage" },
          { group: "Fish", label: "Salmon & Fish ▸" },
          { group: "Shellfish", label: "Shrimp & Shellfish ▸" },
          { group: "Eggs", label: "Eggs ▸" }
        ]
      },
      {
        id: "veg_staple",
        label: "🥬 Veg & Pasta",
        items: [
          { group: "Onion", label: "Onion & Scallion ▸" },
          { word: "garlic" },
          { word: "ginger" },
          { group: "PotatoRoot", label: "Potato, Carrot & Celery ▸" },
          { group: "Greens", label: "Cabbage & Greens ▸" },
          { group: "VegFruit", label: "Pepper, Tomato & Veg ▸" },
          { group: "Mushrooms", label: "Mushrooms ▸" },
          { group: "Herbs", label: "Fresh Herbs ▸" },
          { word: "tofu" },
          { group: "GrainsPasta", label: "Rice, Pasta & Bread ▸" }
        ]
      },
      {
        id: "seasoning",
        label: "🧂 Oils & Sauces",
        items: [
          { word: "water" },
          { group: "Broth", label: "Broth & Stock ▸" },
          { word: "olive oil" },
          { word: "vegetable oil" },
          { word: "sesame oil" },
          { word: "butter" },
          { word: "salt" },
          { word: "kosher salt" },
          { word: "black pepper" },
          { word: "sugar" },
          { word: "brown sugar" },
          { word: "soy sauce" },
          { word: "sake" },
          { word: "mirin" },
          { group: "Sauces", label: "Sauces, Wine & Cream ▸" },
          { group: "Spices", label: "Spices & Sesame ▸" },
          { word: "cornstarch slurry" }
        ]
      },
      {
        id: "prep_cut",
        label: "🔪 Prep & Cut",
        items: [
          { group: "CutStyles", label: "Chopping Styles ▸" },
          { word: "dice" },
          { word: "mince" },
          { word: "thinly slice" },
          { word: "cut into strips" },
          { word: "cut into bite-sized pieces" },
          { word: "peel" },
          { word: "thaw" },
          { word: "rinse and drain" },
          { word: "squeeze out excess water" },
          { word: "pat dry with paper towels" },
          { word: "bring to room temperature" },
          { word: "season with salt and pepper" },
          { word: "toss to coat" },
          { word: "whisk together" },
          { word: "marinate" }
        ]
      },
      {
        id: "heat_cook",
        label: "🔥 Heat & Cook",
        items: [
          { word: "low heat", badge: "heat" },
          { word: "medium heat", badge: "heat" },
          { word: "medium-high heat", badge: "heat" },
          { word: "high heat", badge: "heat" },
          { word: "remove from heat", badge: "stop" },
          { word: "Meanwhile", badge: "wait" },
          { word: "preheat oven" },
          { word: "heat oil" },
          { word: "on and off heat" },
          { group: "SearSaute", label: "Sear, Baste & Sauté ▸" },
          { word: "arrange in a single layer" },
          { word: "roast in oven" },
          { word: "bring to a boil" },
          { group: "SimmerBoil", label: "Simmer, Boil & Steam ▸" },
          { word: "baste with butter" },
          { word: "fold in" },
          { word: "scrape the bottom of the pan" },
          { word: "wipe excess oil from pan" },
          { word: "transfer directly to pan" },
          { word: "cut with kitchen shears" },
          { word: "reheat covered in microwave" },
          { word: "taste and adjust seasoning" },
          { word: "strain through mesh sieve" },
          { word: "transfer to a plate" },
          { word: "let rest" },
          { word: "carve thinly" },
          { word: "slide onto rice" },
          { word: "garnish and serve" }
        ]
      },
      {
        id: "tools_vessels",
        label: "🍳 Pans & Bowls",
        items: [
          { word: "skillet" },
          { word: "cast-iron skillet" },
          { word: "sheet pan" },
          { word: "saucepan" },
          { word: "cold saucepan" },
          { word: "large pot" },
          { word: "roasting pan" },
          { word: "lid" },
          { word: "mixing bowl" },
          { word: "small bowl" },
          { word: "rice bowl" },
          { word: "serving plate" },
          { word: "platter" },
          { word: "colander" },
          { word: "coarse sieve" },
          { word: "fine-mesh strainer" },
          { word: "microwave" },
          { word: "tongs" },
          { word: "chopsticks" },
          { word: "kitchen shears" },
          { word: "rubber spatula" },
          { word: "basting spoon" },
          { word: "ladle" },
          { word: "carving knife" },
          { word: "paper towels" },
          { word: "foil" }
        ]
      }
    ],

    groups: {
      "Pork": { unit: "lb", followKey: "_en_meat", choices: ["pork shoulder", "pork belly", "pork loin", "pork chops", "thinly sliced pork", "ground pork"] },
      "Chicken": { unit: "lb", followKey: "_en_meat", choices: ["boneless skinless chicken thighs", "chicken thighs", "chicken breast", "chicken drumsticks", "chicken wings", "ground chicken"] },
      "Beef": { unit: "lb", followKey: "_en_meat", choices: ["ribeye steak", "strip steak", "sirloin steak", "filet mignon", "flank steak", "topside of beef", "rib roast", "beef sirloin roast", "beef chuck roast", "ground beef", "thinly sliced beef"] },
      "Fish": { unit: "oz", followKey: "_en_meat", choices: ["salmon fillets", "smoked salmon", "cod fillets", "yellowtail fillets", "tilapia", "canned tuna"] },
      "Shellfish": { unit: "oz", followKey: "_en_meat", choices: ["peeled and deveined shrimp", "scallops", "clams", "mussels", "squid"] },
      "Eggs": { unit: "pcs", followKey: "eggs", choices: ["eggs", "egg yolk", "egg white", "boiled eggs"] },
      "Onion": { unit: "pcs", followKey: "_en_veg", choices: ["yellow onion", "red onion", "green onion", "scallions", "spring onions", "leek", "shallots", "chives", "whole garlic bulb"] },
      "PotatoRoot": { unit: "pcs", followKey: "_en_veg", choices: ["russet potato", "Yukon gold potato", "sweet potato", "carrot", "celery", "daikon radish"] },
      "Greens": { unit: "cup", followKey: "_en_veg", choices: ["green cabbage", "napa cabbage", "baby spinach", "frozen spinach", "broccoli florets", "bok choy", "romaine lettuce", "asparagus"] },
      "VegFruit": { unit: "cup", followKey: "_en_veg", choices: ["bell peppers", "bell pepper", "cherry tomatoes", "roma tomato", "zucchini", "eggplant", "cucumber", "green beans", "avocado"] },
      "Mushrooms": { unit: "oz", followKey: "_en_veg", choices: ["cremini mushrooms", "button mushrooms", "shiitake mushrooms", "enoki mushrooms"] },
      "Herbs": { unit: "tbsp", followKey: "_en_veg", choices: ["cilantro", "flat-leaf parsley", "fresh basil", "rosemary", "thyme", "mitsuba", "lemon"] },
      "GrainsPasta": { unit: "oz", followKey: null, choices: ["cooked rice", "precooked rice", "white rice", "sweet potato starch noodles", "glass noodles", "spaghetti", "penne", "udon noodles", "croissants", "day-old croissants", "Yorkshire puddings", "all-purpose flour", "cornstarch", "panko breadcrumbs"] },
      "Broth": { unit: "cup", followKey: null, choices: ["chicken broth", "beef stock", "beef broth", "vegetable broth", "dashi", "dashi powder", "coconut milk"] },
      "Sauces": { unit: "tbsp", followKey: null, choices: ["maple syrup", "honey", "red wine", "white wine", "heavy cream", "crème fraîche", "oyster sauce", "fish sauce", "ketchup", "mayonnaise", "Dijon mustard", "horseradish sauce", "Worcestershire sauce", "hot sauce", "jam", "rice vinegar", "apple cider vinegar"] },
      "Spices": { unit: "tsp", followKey: null, choices: ["freshly ground black pepper", "toasted sesame seeds", "shichimi togarashi", "red pepper flakes", "paprika", "smoked paprika", "chili powder", "ground cumin", "curry powder", "garlic powder", "dried oregano", "bay leaves"] },
      "CutStyles": { unit: null, followKey: null, choices: ["finely chop", "roughly chop", "mince", "dice", "thinly slice", "slice into rounds", "slice at an angle", "cut against the grain", "cut into strips", "cut into chunks", "julienne", "cut into wedges", "halve", "score the fat", "remove seeds and ribs", "trim excess fat", "grate"] },
      "SearSaute": { unit: "min", followKey: null, choices: ["cook undisturbed until browned", "sear skin-side down", "sear fat-side down", "render the fat", "sear all over", "lay away from you", "toast in a dry pan", "toast cut-side down", "cook until golden brown", "baste with butter", "brown the butter", "add garlic and herbs", "sauté until translucent", "sauté until fragrant", "stir-fry", "flip halfway through"] },
      "SimmerBoil": { unit: "min", followKey: null, choices: ["skim off foam", "skim off fat", "reduce heat to low", "cover and simmer", "cook until barely set", "boil until al dente", "steam", "mash in the pan", "pour resting juices into sauce", "thicken sauce", "deglaze the pan"] }
    },

    followUps: {
      "_en_meat": ["pat dry", "bring to room temperature", "trim excess fat", "slice at an angle", "cut against the grain", "season with salt and pepper", "lay away from you", "cook undisturbed until browned", "baste with butter", "let rest"],
      "_en_veg": ["remove seeds and ribs", "cut into strips", "thinly slice", "roughly chop", "dice", "rinse and drain", "squeeze out excess water", "arrange in a single layer"],
      "garlic": ["mince", "thinly slice", "sauté until fragrant"],
      "eggs": ["crack into cold saucepan", "lightly beat", "separate egg yolk", "stir constantly with rubber spatula", "on and off heat", "cook until barely set"],
      "preheat oven": ["375 °F", "400 °F", "425 °F", "190 °C", "200 °C"],
      "Meanwhile": ["boil water in large pot", "whisk sauce in small bowl", "reheat rice in microwave", "deglaze roasting pan", "put away seasoning bottles", "wash raw meat board & hands"]
    },

    wordUnits: {
      "eggs": "pcs", "egg yolk": "pcs", "egg white": "pcs",
      "croissants": "pcs", "day-old croissants": "pcs", "smoked salmon": "slice", "garlic": "clove", "celery": "stalk",
      "sweet potato starch noodles": "oz", "glass noodles": "oz",
      "water": "cup", "beef stock": "L", "red wine": "cup",
      "olive oil": "tbsp", "vegetable oil": "tbsp", "sesame oil": "tbsp", "butter": "knob",
      "heavy cream": "tbsp", "crème fraîche": "tbsp", "all-purpose flour": "heaped tbsp",
      "soy sauce": "tbsp", "sake": "tbsp", "mirin": "tbsp", "maple syrup": "tbsp",
      "sugar": "tbsp", "brown sugar": "tbsp",
      "salt": "tsp", "kosher salt": "tsp", "black pepper": "tsp", "dashi powder": "tsp", "toasted sesame seeds": "tbsp",
      "preheat oven": "°F"
    },

    defaultStartWords: ["Pork", "Chicken", "Beef", "Eggs", "Onion", "skillet", "sheet pan"]
  };

  Object.assign(ja.ui, {
    nav1: "① 書く",
    nav2: "② 分ける",
    nav3: "③ 送る",
    bookBtn: "📖 開く",
    clear: "消す",
    newRecipeOption: "新規作成",
    editingOptionPrefix: "編集中：",
    samplePrompt: "📄 見本",
    undo: "↶ 戻す",
    newline: "改行 ↵",
    paraBreak: "区切る ↵↵",
    totalUtensilsLabel: "最初に出す食器・道具",
    mergeAbove: "⇅ つなぐ",
    splitHere: "✂ 分ける",
    dockHintPrefix: "🍳 【作り方】 #",
    dockHintSuffix: " に貼る",
    photoLabel: "📷 完成写真",
    addPhotoBtn: "選ぶ",
    changePhotoBtn: "変える",
    removePhotoBtn: "外す",
    resetIngBtn: "↻ 戻す",
    addIngBtn: "足す",
    saveShortBtn: "💾 保存",
    shareShortBtn: "📤 送る",
    shareBtn: "📤 送る",
    bookModalTitle: "📖 Family Recipe Note",
    bookSearchPlaceholder: "🔍 料理名・食材で探す",
    emptyBookMsg: "保存したレシピがここに並びます。",
    untitledFallbackSuffix: " のレシピ",
    untitledEmpty: "無題のレシピ",
    backupSectionTitle: "バックアップ",
    exportBackupBtn: "保存する",
    importBackupBtn: "開く",
    toastSaved: "✓ 保存しました",
    toastDeleted: "削除しました",
    toastEmptyDraft: "作り方または料理名を書いてから保存してください",
    confirmDelete: "このレシピを削除しますか？",
    importedMsgPrefix: "✓ ",
    importedMsgSuffix: " 件のレシピを開きました",
    importErrorMsg: "バックアップファイル（.json）を読み取れませんでした"
  });

  Object.assign(en.ui, {
    nav1: "1. Write",
    nav2: "2. Split",
    nav3: "3. Share",
    bookBtn: "📖 Open",
    clear: "Clear",
    newRecipeOption: "New Recipe",
    editingOptionPrefix: "Editing: ",
    samplePrompt: "📄 Sample",
    undo: "↶ Undo",
    newline: "Line ↵",
    paraBreak: "Break ↵↵",
    totalUtensilsLabel: "Dishes Needed Upfront",
    mergeAbove: "⇅ Merge",
    splitHere: "✂ Split",
    dockHintPrefix: "Add to Step ",
    dockHintSuffix: "",
    photoLabel: "📷 Photo",
    addPhotoBtn: "Choose",
    changePhotoBtn: "Change",
    removePhotoBtn: "Remove",
    resetIngBtn: "↻ Reset",
    addIngBtn: "Add",
    saveShortBtn: "💾 Save",
    shareShortBtn: "📤 Share",
    shareBtn: "📤 Share",
    bookModalTitle: "📖 Family Recipe Note",
    bookSearchPlaceholder: "🔍 Search recipes",
    emptyBookMsg: "Saved recipes appear here.",
    untitledFallbackSuffix: " Recipe",
    untitledEmpty: "Untitled Recipe",
    backupSectionTitle: "Backup",
    exportBackupBtn: "Save",
    importBackupBtn: "Open",
    toastSaved: "✓ Saved",
    toastDeleted: "Removed",
    toastEmptyDraft: "Write steps or a title first",
    confirmDelete: "Delete this recipe?",
    importedMsgPrefix: "✓ Opened ",
    importedMsgSuffix: " recipes",
    importErrorMsg: "Could not read backup JSON file"
  });

  return { ja: ja, en: en };
})();
