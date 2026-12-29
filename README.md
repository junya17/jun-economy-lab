# jun-economy-lab

A bilingual, mobile-first economics learning lab. Built with vanilla JavaScript, HTML, CSS, and a Cloudflare Worker-compatible backend.

## Features

- Market dashboard with illustrative indicators and Japan–US comparisons
- English economics articles with Japanese translation, grammar and vocabulary
- Nine interactive economic models: FX, mortgage, tariffs, inflation, bonds, GDP, profit, debt, and population
- Japan housing and construction industry learning
- Flashcards, quizzes, speaking prompts, and browser-local progress
- JSON import/export and dated cloud news editions

## Try locally

Requires a modern browser and Python 3 (for the static demo).

```sh
python3 -m http.server 8000 --directory public
```

Open http://localhost:8000. The local demo uses sample articles and indicators. The cloud-news endpoint is unavailable in static mode.

## Tests and build

Requires Node.js 22+.

```sh
node tests/smoke.cjs
node scripts/build.mjs
node tests/worker.mjs
```

The build produces a self-contained `dist/server/index.js`. The example hosting manifest is not linked to any hosted project.

## Cloud editions

The backend stores date-keyed edition JSON files in an R2-compatible `BUCKET` binding. It exposes reading and publishing operations through HTTP and MCP. The hosted version uses an owner-private Sites deployment whose platform authenticates incoming requests before forwarding them.

**Security:** the backend assumes a trusted authentication and authorization boundary. Do not expose its write routes or MCP server on an unauthenticated public endpoint. If deploying to another hosting service, implement and verify authorization on every write route and tool first. No credentials, deployment IDs, hosted data, or user-specific learning progress are included here.

The hosted scheduled task and actual market-data APIs are not included. Initial market values and sample articles are educational examples, not live quotations. Simulations use simplified assumptions shown in the UI and are not investment or lending advice.

## 日本語

世界経済を英語で学ぶための実験用アプリです。為替・住宅ローン・関税・物価・国債・GDPなどの関係を、入力値を変更しながら学べます。ニュース教材には和訳・文法・英単語を収録。住宅建設業界の視点も含みます。

デモの数値はサンプルです。実際のニュース自動更新は、認証済みの非公開ホスティングとスケジュール設定が別途必要です。個人データ、認証情報、ホスティング固有IDは公開ソースに含めていません。
