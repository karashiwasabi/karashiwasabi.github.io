# わさびとからし（wasabikarashi.com）ホームページ構造・レイアウト仕組み (`SITE_STRUCTURE.md`)

- **最終更新日**: 2026年12月27日
- **リポジトリ**: `C:\work\karashiwasabi.github.io`
- **公開URL**: `https://wasabikarashi.com/`（GitHub Pages / `main` ブランチ）

---

## 1. サイト全体のページ区分（変更対象と保護対象）

### A. ホームページ本体（共通A4縦レイアウト・共通ヘッダーの対象）
| 区分 | ファイル | 備考 |
| :--- | :--- | :--- |
| トップページ | `index.html` | 4シート構成・5言語対応（`ja` / `en` / `zh-CN` / `zh-TW` / `ko`） |
| 法務ページ | `privacy.html`, `terms.html` | トップと同一の机＋A4縦白紙＋共通ヘッダー |
| ツール（Line-aligned） | `linealigned/index.html`, `linealigned/common.css`, ガイド10ページ | `common.css` でA4縦・共通ヘッダー・角丸ゼロを一元管理 |
| わさびの書斎 | `study/index.html`, `study/usb-c-wiring.html` | 灰茶の書斎トーンを維持しつつ、幅（`860px`）と共通ヘッダー構造を統一 |
| からしのインテリア | `interior/index.html`, `interior/layouts.html` | 緑×からし色のインテリアトーンで、幅（`860px`）と共通ヘッダー構造を統一（第2話に実寸図解＋商品・書籍棚） |

### B. 対象外・保護ファイル（レイアウト改築で勝手に触らない）
- **よみもの（地図連動リーダー系）**：`threekingdom/`、`utamakura/`、`crime/`、`80days/`、`arthur/`
- **Google OAuth 審査登録URL（変更厳禁）**：`linealigned/privacy.html`、`linealigned/terms.html`
- **Line-aligned 出力見本HTML**：`linealigned/sample-oshinagaki.html`、`sample-kanbun-html.html`、`sample-gsite-oshinagaki.html`
- **全画面2分割の図解手順書**：`linealigned/ruby-guide.html`、`linealigned/novel-epub-guide.html`
- **トップ未掲載の別アプリ／ツール**：`recipe/`、`recipe-preview/`、`tanka/`、`visual-guide-studio.html`

---

## 2. A4縦レイアウトとスマホ100%の仕組み

### 基本公式
```text
スマホ1列（幅 360〜430px・width: 100%） × 2列 ＝ PC紙面（max-width: 860px ≒ A4縦 210mm）
```

- **A4縦の幅 `210mm`（≒ `794px`）の左右半分は `105mm`（≒ `397px`）** であり、一般的なスマホ画面幅（`360〜430px`）とほぼ1対1で一致する。
- この関係を使い、**PCは「A4縦・2列（`max-width: 860px`）」、スマホは「その片側1列を `width: 100%` で縦積み」** の1本ルールで統一する。
- PCのワイドモニタでは紙面（`860px`）の左右に机の背景（`#e4e8ee`）が出るが、1列幅がPC・スマホとも約 `390〜400px` で一致するため、文字サイズも改行密度も崩れない。

### ブレークポイントと寸法定数
| 画面幅 | レイアウト | 紙面幅・余白 |
| :--- | :--- | :--- |
| **PC（`795px` 以上）** | **2列**（A4縦基準） | `width: 100%; max-width: 860px;`（机の左右余白 `16px`） |
| **狭幅（`794px` 以下）** | **1列縦積み** | すべての2列グリッド・左右配置を1列へ解除 |
| **スマホ（`680px` 以下）** | **1列・画面全幅** | `width: 100%;`（机の左右余白 `6px` のみ。旧 `100mm` 上限は廃止） |
| **印刷（`@media print`）** | **JIS A4縦** | `@page { size: A4 portrait; }`（トップは幅 `210mm`・各シート改ページ） |

### 全ブラウザで破綻させない4つの鉄則
1. **`100vw` を使わない**：Windows ブラウザは縦スクロールバー幅（約15〜17px）が `100vw` に含まれて横ズレ・横スクロールの原因になる。必ず親要素の `padding` ＋ 子要素の `width: 100%; max-width: 860px;` で組む。
2. **画面表示で高さを固定しない（`height: auto`）**：OS別フォント・Windows 125%/150%拡大・英語翻訳で文字量が変わるため、画面上で高さを固定＋`overflow: hidden` にすると必ず文字が切れる。
3. **印刷時も `overflow: hidden` で切らない**：Firefox / Safari 等の余白解釈差で文字がブツ切りにならないよう `height: auto; overflow: visible;` を基本とする。
4. **縦書き枠（`writing-mode: vertical-rl`）は余裕を持って組む**：Safari / Firefox の描画差で崩れないよう、`max-width: 100%; overflow: hidden;` と十分な列ピッチ（画面 `34px`）を確保する。

---

## 3. 共通グローバルヘッダーと言語切替の仕組み

### 全ページ共通の固定バー（1行統一）
ホームページ本体の全ページで、最上部の固定ナビゲーションは常に同一の5項目に固定する。

```text
HOME   ツール   よみもの   書斎   インテリア                [日本語 ▾]
```

| 項目 | リンク先 | 現在地ハイライト（`.is-current`） |
| :--- | :--- | :--- |
| `HOME` | `/`（トップでは `#sheet-p1`） | `index.html` |
| `ツール` | `/#dept-tools` | `linealigned/` 全ページ |
| `よみもの` | `/#dept-reading` | — |
| `書斎` | `/#dept-study` | `study/` 全ページ |
| `インテリア` | `/#dept-interior` | `interior/` 全ページ |

- **言語切替UI**：多言語対応ページ（`index.html`、`linealigned/index.html`、`linealigned/vertical-html.html`、`study/*.html`）のみ右端に `<select class="lang-select">` プルダウンを置く。4連ボタン方式や、日本語専用ページへの動かない言語切替の設置は禁止。
- **スマホ1段収容**：`680px` 以下では `font-size: 0.74rem`、`gap: 4px 8px`、`padding: 6px 10px`、`white-space: nowrap` とし、最小スマホ幅（`360px`）でも1行に収めつつ、英語等の長い言語では自然に折り返してはみ出しを防ぐ。
- **ページ固有リンクの分離**：`サンプル一覧（20種）` `料金（$7.00）` `エディタを開く` や記事内目次など、そのページ専用のリンクは上の固定バーに混ぜず、**本文の冒頭**に配置する。

---

## 4. 文言・UI表記の禁止事項（再発防止）

- **`手元の原稿` / `手元ファイル` / `手元の〜`**：意味が通じないAI表現のため全面禁止。代わりに「書いた文章」「Word・Markdown・テキストファイル」「パソコンやスマホ内のファイル」など具体的に書く。
- **`実寸罫線ピッチ固定・縦横混在組版見本`** のような漢字詰め込み造語：全面禁止。「縦書きの表示例（行間固定・ルビ付き）」など一目で伝わる普通の言葉を使う。
- **`総合トップ` / `総合案内（第1面）` / `紙面基準：A4…` / PCだけの青い看板（`.brand-tag`）**：誰も必要としない重複・自己主張表記のため全面禁止。

---

## 5. 関連ドキュメントとGit運用

- 製品詳細・表記ルール：[linealigned/SITE_DESIGN_POLICY.md](linealigned/SITE_DESIGN_POLICY.md)
- 書斎・アフィリエイト運用ルール：[study/STUDY_POLICY.md](study/STUDY_POLICY.md)
- Git 運用：`git add -A` / `git add .` は禁止。変更したファイルだけを明示指定してコミットし、`origin/main` へプッシュする。
