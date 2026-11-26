'use client';
import { Card } from './Ui.jsx';

export default function Guide() {
  return (
    <Card title="How to use LastSpin and the tools behind it">
      <div className="guide">
        <h4>In the app</h4>
        <ol>
          <li><b>Overview</b>: total drive life, health bands, drive-model and maker shares, and how well the live model separates failed from healthy drives. The spinning drive slows as fleet health drops.</li>
          <li><b>Fleet life</b>: ages, life stages and the failure-rate-by-age curve with uncertainty.</li>
          <li><b>Fleet explorer</b>: upload Backblaze CSV or fleet.json and read the dataset report (what was found, how each feature was filled). Filter, open drive details and download scored drives.</li>
          <li><b>Model lab</b>: choose the split, train, compare four models, tune the threshold, then use, save or download the model.</li>
          <li><b>Replacement queue</b>: set the period, cap, threshold and costs; download the queue and the spares table.</li>
          <li><b>Drive predictor</b>: score one drive by hand and read the plain-language note.</li>
          <li><b>Ask AI</b>: ask which drive models are most reliable, which are oldest or riskiest. Only aggregate statistics are sent.</li>
          <li><b>Reports</b>: download a PDF report (choose sections) or CSV tables. Use the sun/moon button in the sidebar to switch light and dark themes.</li>
        </ol>
        <h4>Run it yourself</h4>
        <pre>{`npm install\nnpm run generate   # demo fleet -> public/data/fleet.json\nnpm run train      # GA + baselines -> data/model.json\nnpm run dev        # http://localhost:3000`}</pre>
        <h4>Use real Backblaze data</h4>
        <pre>{`python pipeline/build_dataset.py --input ./pipeline/raw --out public/data/fleet.json\nnpm run train -- --through=2022Q4`}</pre>
        <h4>Deploy</h4>
        <p>Push to GitHub, import the repository in Vercel, and deploy. No keys are required. Optional free keys (<code>GEMINI_API_KEY</code>, <code>GROQ_API_KEY</code>, <code>OPENROUTER_API_KEY</code>, <code>POLLINATIONS_API_KEY</code>, <code>OLLAMA_URL</code>) only improve the AI answers.</p>
        <h4>API</h4>
        <p><code>POST /api/predict</code> scores up to 5000 records, <code>POST /api/explain</code> writes a note, <code>POST /api/ask</code> answers fleet questions, <code>GET /api/health</code> lists providers and the model version.</p>
        <h4>The stack in one line each</h4>
        <ul>
          <li><b>Next.js 14 and React 18</b>: one codebase for the UI and the serverless API routes on Vercel.</li>
          <li><b>Plain JavaScript modules in lib/</b>: the same scoring, GA and metrics code runs in the browser, in Node training and in the API.</li>
          <li><b>Fuzzy health score and genetic algorithm</b>: an interpretable score whose limits and weights are evolved on the training period.</li>
          <li><b>Free AI routing</b>: Gemini, OpenRouter, Pollinations or Ollama, with a template that always works.</li>
          <li><b>Python and the csv module</b>: the optional pipeline that turns Backblaze daily files into the app's compact format.</li>
        </ul>
      </div>
    </Card>
  );
}
