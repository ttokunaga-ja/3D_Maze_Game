# 3D_Maze_Game

小さなブロックでできた迷路を探索する、ブラウザ向けの 3D ゲームです。

要件から作り直している途中です。今は迷路の中を歩き回れる段階で、採掘、敵、勝敗はまだありません。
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

URL に `?seed=7` を付けると同じ迷路を再現し、`?stats` を付けると fps や描画回数を表示します。

スマホの性能は、同じ Wi-Fi につないだ端末からビルド結果を開いて測ります。

```bash
pnpm build && pnpm preview --host
```

表示された Network の URL に `/?seed=7&stats` を付けて開きます。

## ライセンス

[MIT License](LICENSE)
