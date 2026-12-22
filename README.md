# 3D_Maze_Game

小さなブロックでできた迷路を探索する、ブラウザ向けの 3D ゲームです。

https://3dmazegame.takumi-tokunaga.com/ で公開しています。要件は [docs/requirements.md](docs/requirements.md) にあります。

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

URL に `?seed=12` のように付けると同じ迷路を再現します。

スマホでは、同じ Wi-Fi につないだ端末からビルド結果を開いて確認します。

```bash
pnpm build && pnpm preview --host
```

表示された Network の URL を開きます。

## 公開

`main` に push すると、GitHub Actions が検査してから Cloudflare Workers へ公開します。設定は [cloudflare.config.ts](cloudflare.config.ts) と [deploy.yml](.github/workflows/deploy.yml) にあります。

## ライセンス

[MIT License](LICENSE)
