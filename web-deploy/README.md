# ELA Standards Deviation Analysis — Web Deploy

A static HTML page with a Claude-powered Q&A chat over the K-5 ELA standards deviation dataset (50 states, 18 high-deviation states, 3,136 captured K-5 standards, canary roster with legislative context).

## What's in this folder

```
web-deploy/
├── index.html          # The page itself — self-contained, ~565 KB
├── api/
│   └── ask.js          # Vercel serverless function — calls Claude API
├── package.json        # Node dependency: @anthropic-ai/sdk
├── .env.example        # Environment variable template
├── .gitignore          # Excludes .env, node_modules, etc.
└── README.md           # This file
```

## What it does

- **Static page** (`index.html`) renders the Canaries roster, Theme×Grade, Sub-themes×Grade, State Lookup, Key Findings, and Source Files tabs. Pure HTML/CSS/JS, no build step.
- **`Ask the data` chat** sends questions + relevant filtered context to `/api/ask`, which forwards to the Claude API. Your API key stays on the server.
- **Optional password gate** to restrict access without setting up full auth.

## Deploy to Vercel (recommended, ~10 minutes)

You need:
- A GitHub account (free)
- A Vercel account (free, sign in with GitHub)
- An Anthropic API key — get one at https://console.anthropic.com/settings/keys

### Step 1: Push this folder to GitHub

```bash
cd web-deploy
git init
git add .
git commit -m "Initial commit"
# Create a new private repo on github.com first, then:
git remote add origin https://github.com/YOUR_USERNAME/ela-standards.git
git branch -M main
git push -u origin main
```

### Step 2: Connect to Vercel

1. Go to https://vercel.com/new
2. Click "Import Git Repository"
3. Select the repo you just pushed
4. **Don't change any build settings** — Vercel auto-detects this as a static site with serverless functions

### Step 3: Add environment variables

In the Vercel project settings → Environment Variables, add:

| Variable | Value | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | `sk-ant-...` | Required. Your Anthropic API key. |
| `CLAUDE_MODEL` | `claude-sonnet-4-5` | Optional. Default is Sonnet. Use `claude-haiku-4-5-20251001` for cheaper. |
| `MAX_TOKENS` | `1024` | Optional. Higher = longer answers. |
| `SHARED_PASSWORD` | (your choice) | Optional. If set, users must enter this password on first visit. |

### Step 4: Deploy

Click Deploy. Vercel will build and host. You'll get a URL like `https://ela-standards-yourname.vercel.app`.

### Step 5: Test

1. Open the URL
2. Go to the "Ask the data" tab
3. Click "Test connection" — you should see a green status banner and the test response in the debug log
4. If you set a `SHARED_PASSWORD`, you'll be prompted for it first

## Cost expectations

Hosting is free on Vercel. Each Claude API question costs roughly:
- **Sonnet 4.5**: $0.01-0.05 per question (input ~50K tokens of data context, output ~350 words)
- **Haiku 4.5**: ~$0.003-0.015 per question (3-5x cheaper, slightly less nuanced)

100 questions ≈ $1-5 on Sonnet, $0.30-1.50 on Haiku.

To switch to Haiku: change `CLAUDE_MODEL` env var to `claude-haiku-4-5-20251001` and redeploy.

## Customizing access

**Open access (anyone with URL):** leave `SHARED_PASSWORD` unset. Anyone who has the URL can use the page.

**Password gate:** set `SHARED_PASSWORD` to something like `inquired2026`. Users enter it once on first visit; it's stored in their browser's localStorage and sent as a header to `/api/ask`.

**Email-based auth:** for stronger access control, use Vercel's [password protection](https://vercel.com/docs/security/deployment-protection) (paid feature) or a tool like Cloudflare Access.

## Local development (optional)

```bash
npm install
# Copy .env.example to .env.local and fill in your values
cp .env.example .env.local
# Run with Vercel CLI (npm i -g vercel)
vercel dev
```

The page will be at http://localhost:3000.

## Updating the data

The page embeds all data inline — 50-state master, 3,136 K-5 standards, canary roster, theme distributions. To refresh:

1. Re-run the data extraction in the original analysis session
2. Replace the `MASTER`, `STANDARDS`, `CANARIES`, `THEME_GRADE`, `SUB_THEMES`, and `FINDINGS` constants in `index.html`
3. `git push` — Vercel auto-redeploys

## Troubleshooting

**"Test connection" shows red banner with `ANTHROPIC_API_KEY not set`** → Add the env var in Vercel project settings, then redeploy.

**401 errors** → If you set `SHARED_PASSWORD`, make sure users entered the right one. They can clear their stored password by opening DevTools → Application → Local Storage → delete `ela_pw`.

**429 rate limit errors** → Anthropic's rate limit was hit. Either wait, upgrade your Anthropic tier, or switch to Haiku.

**Empty answers** → Check the debug log on the Ask page. Most often `MAX_TOKENS` is too low for the question.

## What this isn't

- Not a long-running app — each question is independent. No conversation memory between questions (artifact's `conversation` array is local-only).
- Not real-time data — the embedded standards snapshot is from when the analysis was run. Re-run the analysis to refresh.
- Not protected from abuse — set `SHARED_PASSWORD` if you don't want random visitors burning your API credits.
