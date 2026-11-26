<div align="center">

# LastSpin

### Replace the disk before its last spin.

A drive-failure prediction workbench for data scientists: fuzzy health score, genetic tuning, temporal proof, replacement queue and spares plan. Deploys to Vercel with no paid API and no keys.

<a href="https://nextjs.org"><img alt="Next.js" src="https://img.shields.io/badge/Next.js_14-000000?style=for-the-badge&logo=nextdotjs&logoColor=white"></a>
<a href="https://react.dev"><img alt="React" src="https://img.shields.io/badge/React_18-20232A?style=for-the-badge&logo=react&logoColor=61DAFB"></a>
<a href="https://nodejs.org"><img alt="Node.js" src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white"></a>
<a href="https://developer.mozilla.org/docs/Web/JavaScript"><img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-F7DF1E?style=for-the-badge&logo=javascript&logoColor=black"></a>
<a href="https://www.python.org"><img alt="Python" src="https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white"></a>
<a href="https://vercel.com"><img alt="Vercel" src="https://img.shields.io/badge/Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white"></a>
<a href="https://github.com"><img alt="GitHub" src="https://img.shields.io/badge/GitHub-181717?style=for-the-badge&logo=github&logoColor=white"></a>
<br>
<a href="https://www.backblaze.com/cloud-storage/resources/hard-drive-test-data"><img alt="Backblaze data" src="https://img.shields.io/badge/Backblaze_Drive_Stats-E21E29?style=for-the-badge&logo=backblaze&logoColor=white"></a>
<a href="https://aistudio.google.com"><img alt="Gemini" src="https://img.shields.io/badge/Gemini_free_tier-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white"></a>
<a href="https://openrouter.ai"><img alt="OpenRouter" src="https://img.shields.io/badge/OpenRouter_free_models-6467F2?style=for-the-badge&logo=openai&logoColor=white"></a>
<a href="https://console.groq.com"><img alt="Groq" src="https://img.shields.io/badge/Groq_free_tier-F55036?style=for-the-badge"></a>
<a href="https://pollinations.ai"><img alt="Pollinations" src="https://img.shields.io/badge/Pollinations_keyless-111827?style=for-the-badge"></a>
<a href="https://github.com/parallax/jsPDF"><img alt="jsPDF" src="https://img.shields.io/badge/jsPDF_reports-B91C1C?style=for-the-badge"></a>
<a href="https://ollama.com"><img alt="Ollama" src="https://img.shields.io/badge/Ollama_self_hosted-000000?style=for-the-badge&logo=ollama&logoColor=white"></a>
<a href="https://mermaid.js.org"><img alt="Mermaid" src="https://img.shields.io/badge/Mermaid_diagrams-FF3670?style=for-the-badge&logo=mermaid&logoColor=white"></a>
<a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/License-MIT-0e7c86?style=for-the-badge"></a>

</div>

---

## Contents

[The idea](#the-idea) · [Features](#features) · [Architecture](#architecture) · [Workflow](#workflow) · [ML design](#ml-design) · [Free AI routing](#free-ai-routing) · [Quick start](#quick-start) · [Real Backblaze data](#real-backblaze-data) · [Deploy to Vercel](#deploy-to-vercel) · [API](#api) · [Project layout](#project-layout) · [Limits and honesty notes](#limits-and-honesty-notes)

## The idea

| Dimension | Plan |
|---|---|
| Data | Backblaze drive stats (504,624 drives and 31,881 recorded failures in the full history) |
| AI | Failure prediction from each drive's health history (SMART counters and their 30-day trend) |
| Soft computing | Fuzzy health score; a genetic algorithm picks signals and limits |
| Engineering | Data pipeline, model versions, prediction API |
| Business view | Replacement queue, spares needed by drive model, cost model |
| Pitch | "Plan the replacement before the outage" |
| Impact | Fewer surprise failures; fewer healthy disks discarded if false alarms stay low |
| Proof | Train on earlier periods, test on later ones |
| Deploy | Small model, replayed data, works without keys |
| Main risk | Rare failures make false alarms likely, so the app reports PR-AUC and false-alarm budgets, not accuracy |

## Features

| Tab | What you can do | Downloads |
|---|---|---|
| **Overview** | Hero with an animated hard drive whose spin slows as fleet health drops; total drive-years, health bands, drive-model and maker donut charts, risk distribution, failure rate by model, live-model test metrics | |
| **Fleet life** | Total life used, average and oldest age, life stages (burn-in, useful life, wear-out), failure-rate-by-age (bathtub) curve with 95% intervals, drive-years per model | Age profile CSV |
| **Fleet explorer** | Upload Backblaze CSV or `fleet.json` and get a **dataset report** (checks, source column and coverage for every feature, first rows as read); search, filter, sort, click a drive for detail and an AI note | Scored fleet CSV, data report CSV |
| **Replacement queue** | Period, cap, threshold; catches vs false alarms; saving from your costs; spares per drive model with buffer; ops runbook checklist | Queue CSV, spares CSV |
| **Model lab** | Temporal split, GA evolution chart, 4-model comparison, ROC and PR curves, threshold explorer, learned limits, version registry | Model JSON, metrics CSV, Markdown report |
| **Drive predictor** | Score one drive, animated drive reflects its risk, life stage, drivers of the score, HTTP example, plain-language note | Prediction JSON, explanation text |
| **Ask AI** | Ask which drive models or makers are most reliable, which are oldest or riskiest; only aggregate statistics are sent (no serials) | Chat Markdown |
| **Reports** | Pick sections and download a **PDF report**; download reliability ranking, maker summary, age profile and queue as CSV | PDF, CSV |
| **Glossary and checklists** | Searchable glossary; data-scientist, ops and deploy checklists | Glossary MD, checklists MD |
| **How to use** | Short guide to the app, API and stack | |

Light and dark themes: use the button at the bottom of the sidebar (your choice is remembered; the first visit follows your system setting).

## Architecture

```mermaid
flowchart TB
  subgraph Sources["Data sources"]
    BB["Backblaze daily CSVs"]
    DEMO["Synthetic demo fleet<br/>scripts/generate-demo.mjs"]
    UP["Browser upload<br/>CSV or JSON"]
  end
  subgraph Offline["Offline tooling"]
    PIPE["pipeline/build_dataset.py<br/>monthly snapshots, 30-day labels"]
    TRAIN["scripts/train.mjs<br/>GA + baselines"]
  end
  subgraph Shared["lib/ (pure JavaScript, runs everywhere)"]
    SIG["signals.js<br/>transforms"]
    SCORE["scoring.js<br/>fuzzy, logreg, naive"]
    GA["ga.js<br/>genetic algorithm"]
    MET["metrics.js<br/>ROC, PR, confusion"]
  end
  subgraph Vercel["Vercel deployment"]
    UI["Next.js app<br/>7 tabs, client-side compute"]
    API["API routes<br/>/api/predict /api/explain /api/health"]
    STATIC["public/data/fleet.json<br/>data/model.json"]
  end
  BB --> PIPE --> STATIC
  DEMO --> STATIC
  STATIC --> TRAIN --> STATIC
  UP --> UI
  STATIC --> UI
  Shared --- UI
  Shared --- API
  Shared --- TRAIN
  API --> LLM["Free AI router<br/>lib/llm.js"]
```

Why this shape: training and scoring are small, so they run in the browser and in Node with the **same code**. Vercel only serves static assets and three light functions, which keeps you far inside Hobby limits. Heavy work (processing years of Backblaze CSVs) happens offline with the Python script.

## Workflow

```mermaid
flowchart LR
  A["1. Load data<br/>demo, upload, or pipeline"] --> B["2. Explore<br/>failure rate by period and model"]
  B --> C["3. Split in time<br/>train earlier, test later"]
  C --> D["4. Train and compare<br/>naive, fuzzy, logreg, GA fuzzy"]
  D --> E["5. Pick threshold<br/>from false-alarm budget"]
  E --> F["6. Replay queue<br/>catches, false alarms, saving"]
  F --> G["7. Ship<br/>download JSON, replace data/model.json, redeploy"]
  G --> H["8. Monitor<br/>re-train on new data, watch drift"]
  H --> C
```

## ML design

```mermaid
flowchart LR
  RAW["Raw SMART values<br/>5, 187, 188, 197, 198, 194, 9<br/>+ 30-day growth of 197"] --> T["Transform<br/>log1p for counts<br/>years for age"]
  T --> MU["Fuzzy membership per signal<br/>ramp from warning limit to critical limit"]
  MU --> OR["Probabilistic OR<br/>risk = 1 - product of (1 - weight x membership)"]
  OR --> H["Health score = 100 x (1 - risk)"]
  H --> B{"risk vs threshold"}
  B -->|"at or above"| R["Replace"]
  B -->|"at or above half"| W["Watch"]
  B -->|"below"| OK["Healthy"]
  GA["Genetic algorithm<br/>genes: used, lo, hi, weight per signal<br/>fitness: train average precision minus size penalty"] -.tunes.-> MU
```

- **Label:** a snapshot is positive if the drive fails within 30 days.
- **Why fuzzy:** every limit and weight is readable by an operator ("pending sectors start to matter at 1 and are fully bad at 54").
- **Why a GA:** the objective (average precision) is not differentiable, and the search also decides which signals to keep. The default population is seeded with the hand-set baseline, so the GA never starts worse than it.
- **Baselines:** a naive "any bad SMART counter" rule and a class-weighted logistic regression keep the comparison honest.
- **Proof:** the GA, the regression and every threshold use only the training period; metrics are reported on later periods. The report includes the random-guess PR-AUC (the failure rate) so you can see the lift.

## Free AI routing

Plain-language explanations and the **Ask AI** tab are optional polish; scoring never depends on them. `lib/llm.js` tries providers in order and never throws:

```mermaid
flowchart TD
  Q["POST /api/explain"] --> C{"cache hit?"}
  C -->|yes| OUT["return text"]
  C -->|no| G{"GEMINI_API_KEY set?"}
  G -->|"yes, call ok"| OUT
  G -->|"no or failed"| Q2{"GROQ_API_KEY set?"}
  Q2 -->|"yes, call ok"| OUT
  Q2 -->|"no or failed"| O{"OPENROUTER_API_KEY set?"}
  O -->|"yes, call ok"| OUT
  O -->|"no or failed"| P{"Pollinations<br/>keyless, 9s timeout"}
  P -->|ok| OUT
  P -->|failed| L{"OLLAMA_URL set?"}
  L -->|"yes, call ok"| OUT
  L -->|"no or failed"| T["Built-in template<br/>always works"] --> OUT
```

Nothing here is paid. Only signal values are sent to providers, never serial numbers. Ollama must be reachable from the server (local dev, or a tunnel URL on Vercel). Free tiers and endpoints change; `GET /api/health` shows which providers are enabled.

## Quick start

```bash
npm install
npm run generate   # synthetic Backblaze-shaped fleet -> public/data/fleet.json
npm run train      # GA + baselines -> data/model.json (prints a comparison table)
npm run dev        # http://localhost:3000
```

The repository already contains generated `fleet.json` and `model.json`, so `npm install && npm run dev` works immediately.

## Real Backblaze data

1. Download the quarterly zips from [Backblaze Drive Stats](https://www.backblaze.com/cloud-storage/resources/hard-drive-test-data) and unzip the CSVs into `pipeline/raw/`.
2. Build the compact dataset (standard-library Python, streams the files):
   ```bash
   python pipeline/build_dataset.py --input ./pipeline/raw --out public/data/fleet.json --sample 0.2
   ```
   `--sample` keeps that fraction of healthy snapshots (all failing snapshots are kept) to fit the Vercel static size comfortably; rates then reflect the sample, so say so when you report them.
3. Retrain: `npm run train -- --through=2022Q4` (adjust the split to your data).
4. Alternatively, upload a Backblaze CSV in **Fleet explorer** to explore it in the browser without touching the repo.

## Deploy to Vercel

1. `git init && git add . && git commit -m "LastSpin" ` and push to a new GitHub repository.
2. In Vercel choose **Add New > Project**, import the repository, keep the **Next.js** preset, and deploy.
3. Optional: add environment variables from `.env.example` (all optional): `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `POLLINATIONS_API_KEY`, `OLLAMA_URL`.
4. Check `https://YOUR-APP.vercel.app/api/health`.

Design choices that keep it within Hobby-plan limits (per your notes: function duration caps, a 4.5 MB request cap, non-commercial use): no server-side training, `/api/predict` accepts at most 5,000 records, explanations time out quickly and fall back to the template.

## API

```bash
curl -X POST https://YOUR-APP.vercel.app/api/predict \
  -H "Content-Type: application/json" \
  -d '{"records":[{"id":"sn-001","s5":0,"s187":0,"s188":0,"s197":8,"s198":0,"d197":2,"temp":38,"hours":30000}]}'
```

| Endpoint | Purpose |
|---|---|
| `POST /api/predict` | Score up to 5,000 records with the model in `data/model.json`; returns risk, health, band and top reasons |
| `GET /api/predict` | Usage and the list of accepted fields |
| `POST /api/explain` | Plain-language note for one score (provider chain above) |
| `POST /api/ask` | Answer a fleet question from aggregate statistics (same chain, local analyst as last fallback) |
| `GET /api/health` | Model version and enabled providers |

**Shipping a new model:** train in the Model lab, click **Model JSON**, replace `data/model.json`, commit, and Vercel redeploys.

## Project layout

```
app/                 Next.js app router: page.jsx, layout, globals.css, api/*
components/          One file per tab, plus charts, checklist and UI primitives
lib/                 signals, scoring, ga, logreg, metrics, dataset, llm, report, content
scripts/             generate-demo.mjs, train.mjs
pipeline/            build_dataset.py (Backblaze CSV -> fleet.json)
data/model.json      Shipped model (used by the API and as the initial live model)
public/data/         fleet.json (demo or your real dataset)
```

## Limits and honesty notes

- The bundled fleet is **synthetic** (Backblaze-shaped, seed 42) so the app runs offline. Numbers you see in the demo are not Backblaze results; run the pipeline on real files for those.
- Failure rates in the demo are inflated on purpose (the synthetic fleet is enriched with failures so models have enough positives to learn from). The same applies to real data built with `--sample`. Compare models and drive types, not absolute levels.
- The explanation cache lives in memory per serverless instance; it speeds repeats but is not shared.
- A snapshot-based label ignores drives that were never observed in a snapshot month; the pipeline uses the first file of each month.
- Model risk is a ranking score, not a calibrated probability.
- Free AI providers can rate-limit or change; that is why the template fallback exists.

## License

MIT, see [LICENSE](LICENSE).
