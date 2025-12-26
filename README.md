# Article Evaluator

A minimal Node.js + Express app that lets you paste a news article and evaluates it across multiple AI-driven stages using the OpenAI API.

Features
- Paste article text in the browser and send to a server endpoint
- Server runs multiple evaluation stages (factuality, policy, bias, safety, sensationalism)
- Each stage returns a structured JSON with score, severity, findings, and recommendation
- UI displays stage-wise results, overall risk score, and a final publishability decision

Quick start
1. Copy `.env.example` to `.env` and set your `OPENAI_API_KEY`:

   cp .env.example .env
   # Then edit .env and set OPENAI_API_KEY

2. Install deps

   npm install

3. Run

   npm start

4. Visit `http://localhost:3000` and paste an article then click **Evaluate**.

Notes
- The app uses the `OPENAI_API_KEY` environment variable to call the OpenAI API. Set `EVAL_MODEL` if you'd like to override the default model.
- The evaluator expects the model to return strict JSON; the server attempts a fallback JSON extraction if the model returns surrounding text.

Security and privacy
- This example sends article content to OpenAI for review. Do not paste sensitive personal data or protected information you cannot share.

Customization
- Modify `server/evaluator.js` to change stage prompts, stage weights, or the decision logic.

If you want, I can add a streaming/progress UI, caching to avoid repeated evaluations, or unit tests for the evaluator — tell me which you'd prefer next.
