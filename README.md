# 3D_Maze_Game

Three.js + TypeScript + Vite で実装した 3D 迷路探索ゲームです。Cloudflare Workers での公開を前提に静的サイトとしてビルドします。

## 特徴

- **3D 迷路探索**: タンクコントロール（前進・後退・旋回）で迷路を探索
- **ミニマップ**: 視界範囲が自動で探索済み化、敵・アイテム位置も表示
- **アイテム 3 種**: 壁破壊ハンマー（能動）、HP 回復ポーション、時間延長砂時計（取得で自動効果）
- **敵 AI**: 視線が通れば追跡、壁越しは最後に見た位置へ向かう。頭上に HP バー表示
- **ブロック表示と軽量描画の両立**: 見えない壁面を省き、連続する面を結合。細かいブロックは繰り返しテクスチャで描くため、見た目を細かくしても三角形は増えない

## 操作方法

| キー / 操作                                         | 効果                                                       |
| --------------------------------------------------- | ---------------------------------------------------------- |
| `W`                                                 | 前進（押下中ずっと）                                       |
| `S`                                                 | 後退                                                       |
| `A`                                                 | 左旋回                                                     |
| `D`                                                 | 右旋回                                                     |
| `Space` / 左クリック / 画面右下のボタン（モバイル） | 視線上の敵を攻撃、敵がいなければ壁を破壊（要 WallBreaker） |

## ゲームの遊び方

1. 迷路内を探索してゴール（緑タイル）を目指す
2. アイテムを拾うと効果発動：
   - 🔨 **WallBreaker**: 所持後、Space で目の前の壁を 1 個破壊
   - ❤ **HealPotion**: HP 回復（自動、満タン時は拾わない）
   - ⏱ **TimeBonus**: 残時間 +30 秒（自動）
3. 敵に接触されるとダメージ
4. 制限時間内にゴールタイルに到達すればクリア

## 開発

```bash
nvm use            # Node 26
npm install
npm run dev        # ローカル開発（HMR）
npm run typecheck  # TypeScript 型チェック
npm test           # 迷路生成と壁メッシュのテスト
npm run build      # 本番ビルド → dist/
npm run preview    # 本番ビルドのローカル確認
```

## Cloudflare Workers

`main` への push または `gh workflow run deploy.yml --ref main` で本番を更新します。
GitHub Actions は Node.js 26 で `npm ci`、lint、型検査、テスト、`npm run build` を実行し、
`cf deploy dist --dry-run` で検証した成果物を `cf deploy --prebuilt` で配信します。
Worker は `3d-maze-game`、公開先は https://3dmazegame.takumi-tokunaga.com/ です。
production 環境に `CLOUDFLARE_ACCOUNT_ID` と `CLOUDFLARE_API_TOKEN` を設定します。

## ファイル構成

```
.
├─ index.html              # エントリ HTML
├─ public/_headers         # Cloudflare Workers 配信制御
├─ src/
│  ├─ main.ts              # エントリ
│  ├─ Game.ts              # ゲームライフサイクル
│  ├─ styles.css
│  ├─ config/constants.ts  # 全チューニング値
│  ├─ types.ts
│  ├─ maze/                # 迷路生成（部屋分割アルゴリズム）
│  ├─ world/MapUtils.ts    # 座標変換と壁判定
│  ├─ scene/               # Renderer / Lighting / MazeView / 壁メッシュ / ブロック模様
│  ├─ entities/            # Robot / Enemy / Item
│  ├─ controls/            # InputState / PlayerController
│  └─ ui/                  # HUD / Minimap
├─ vite.config.ts
├─ tsconfig.json
└─ package.json
```

## ライセンス

[MIT License](https://opensource.org/licenses/MIT)
