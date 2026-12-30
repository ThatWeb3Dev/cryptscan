# CryptScan

<img src="public/logo.svg" width="96" alt="CryptScan logo">

Public-source intelligence on crypto exchange incidents, reserves, outages and regulation.
Next.js 16, React 19, TypeScript, Three.js, D3. No database and no paid API.

## Run it

```
npm install
npm run dev
```

Open http://localhost:3000. It works with no keys.

## Put it online

1. Push this folder to a GitHub repository.
2. In Vercel choose Add New, Project, and import the repository. No settings to change.

`vercel.json` runs the server in Mumbai (`bom1`), because some exchange APIs refuse US addresses.

## Optional keys

Copy `.env.example` to `.env.local`, or add the same names in Vercel under Settings, Environment Variables.

| Key | Cost | What it turns on |
|---|---|---|
| `GEMINI_API_KEY` | Free tier | AI headline classification, translation, summaries, written analyst answers |
| `COINGECKO_API_KEY` | Free demo key | Higher rate limit for exchange volume |
| `CONTACT_EMAIL` | Free | Identifies the app to the SEC feed, which can refuse anonymous readers |
| `CRON_SECRET` with `TELEGRAM_BOT_TOKEN` and `TELEGRAM_CHAT_ID`, or `DIGEST_WEBHOOK_URL` | Free | Daily digest at 09:00 IST |

Headlines sent to Gemini's free tier may be used by Google for training. They are public headlines; the analyst also sends the question a visitor types.

## Free sources

DefiLlama (hacks, exchange balances, DEX volume, BTC price), CoinGecko (exchange volume), public status pages and APIs of 21 venues, RSS from CoinDesk, Cointelegraph, The Block, Decrypt, DL News, Blockworks, Kraken, Google News, SEC, CFTC and FCA. Settings, Source health shows which of them answer.

DefiLlama's `/hacks` address is public but is not listed in its free API documentation, so it could change. The bundled archive in `lib/archive.ts` keeps working if it does.

## Where to change things

| To | Edit |
|---|---|
| Add an exchange | one line in `lib/exchanges.ts` |
| Add or correct an incident | `lib/archive.ts`, always with a source link |
| Add a news feed or status source | `FEEDS` or `S` in `lib/collect.ts` |
| Change scoring | `lib/score.ts`, and the matching text in `app/settings/page.tsx` |
| Rename the app | `lib/config.ts` |

The half-circle button in the top bar switches between dark and light. Colours and small controls: `app/globals.css`. Page layouts: `app/views.css`. Charts and the iris: `components/viz.tsx`. Colours for the globe, maps and graph: `components/theme.ts`.

## Not included

- Stored history: past status checks and past score snapshots need a database.
- Accounts: the watchlist lives in the browser, so it does not follow a person between devices.
- Single large on-chain transfers with explorer links: these need a keyed data source.
- Per-user email or Telegram alerts: these need accounts. The daily digest goes to one owner.
- Browser alerts work only while a tab is open.

Map relief and night lights come from the `three-globe` example textures; borders from `world-atlas` (Natural Earth).
