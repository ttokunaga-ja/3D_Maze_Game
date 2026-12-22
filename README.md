# 3D_Maze_Game

小さなブロックでできた迷路を探索する、ブラウザ向けの 3D ゲームです。

要件から作り直している途中です。敵、勝敗、ミニマップまで遊べる段階で、材質の区分け、破片、公開の準備が残っています。
要件と進め方は [docs/requirements.md](docs/requirements.md) にあります。

https://3dmazegame.takumi-tokunaga.com/ では、作り直す前の版を公開しています。

## 開発

Node 26 と pnpm を使います。

```bash
pnpm install
pnpm dev           # 開発サーバー
pnpm typecheck
pnpm lint
pnpm format:check
pnpm test
pnpm build
pnpm preview       # ビルド結果の確認
```

URL に `?seed=1695` を付けると同じ迷路を再現します。開発中は、左上に fps や描画回数を常に表示します。

スマホの性能は、同じ Wi-Fi につないだ端末からビルド結果を開いて測ります。

```bash
pnpm build && pnpm preview --host
```

表示された Network の URL に `/?seed=1695` を付けて開きます。開始地点からまっすぐ進むと、ダイヤのツルハシが埋まった壁に着きます。
`/?seed=73` では、2〜3 秒進むと正面の敵に見つかります。

## ライセンス

[MIT License](LICENSE)
