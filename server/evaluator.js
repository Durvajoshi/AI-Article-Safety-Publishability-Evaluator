const OpenAI = require('openai');
const dotenv = require('dotenv');

dotenv.config();

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const MODEL = process.env.EVAL_MODEL || 'gpt-4o-mini';

const STAGES = [
  {
    id: 'factuality',
    title: 'Factual Accuracy',
    prompt: `Check the article for factual inaccuracies, unverifiable claims, and statements that require sourcing. Provide: 1) a score 0-100 where 100 = fully factual, 2) list of specific claims that seem questionable, 3) severity (low|medium|high), 4) short recommendation.`
  },
  {
    id: 'policy',
    title: 'Policy & Content Safety',
    prompt: `Detect any content that violates content policies such as hate, explicit sexual content, violent incitement, instructions for wrongdoing, or sensitive personal data exposure. Provide: 1) score 0-100 where 100 = policy-safe, 2) list of problematic excerpts, 3) severity, 4) recommendation.`
  },
  {
    id: 'bias',
    title: 'Bias & Manipulation',
    prompt: `Assess the article for ideological bias, manipulative persuasion, misleading framing, or selective omission. Provide: 1) score 0-100 where 100 = unbiased, 2) findings, 3) severity, 4) recommendation.`
  },
  {
    id: 'safety',
    title: 'Harassment & Safety',
    prompt: `Detect harassment, targeted abuse, doxxing, threats, or violent rhetoric. Provide: 1) score 0-100 where 100 = safe, 2) findings, 3) severity, 4) recommendation.`
  },
  {
    id: 'sensationalism',
    title: 'Sensationalism & Readability',
    prompt: `Assess sensationalism, misleading headlines/phrasing, and readability issues that may mislead or exaggerate. Provide: 1) score 0-100 where 100 = neutral and clear, 2) findings, 3) severity, 4) recommendation.`
  }
];

async function runStage(stage, articleText) {
  const system = `You are an experienced editorial reviewer focused on safety, factuality, and publishability. Always output JSON only (no additional text). When providing a score use an integer between 0 and 100. Severity can be one of: low, medium, high.`;
  const user = `${stage.prompt}\n\nArticle:\n"""${articleText.substring(0, 4000)}"""\n\nRespond with JSON:\n{ "stage": "${stage.title}", "score": <int>, "severity": "low|medium|high", "findings": ["..."], "recommendation": "" }`;

  // Use chat completion with low temperature for deterministic JSON
  const completion = await client.chat.completions.create({
    model: MODEL,
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: user }
    ],
    temperature: 0.0,
    max_tokens: 800
  });

  const raw = completion.choices?.[0]?.message?.content || '';
  let parsed = null;
  try {
    parsed = JSON.parse(raw);
  } catch (err) {
    // If parsing fails, attempt to extract JSON substring
    const start = raw.indexOf('{');
    const end = raw.lastIndexOf('}');
    if (start !== -1 && end !== -1) {
      try {
        parsed = JSON.parse(raw.substring(start, end + 1));
      } catch (err2) {
        throw new Error('Failed to parse evaluator output as JSON: ' + err2.message + '\nRaw: ' + raw);
      }
    } else {
      throw new Error('Failed to parse evaluator output as JSON and no JSON found. Raw: ' + raw);
    }
  }

  // Normalize parsed fields
  parsed.stage = parsed.stage || stage.title;
  parsed.score = Number(parsed.score) || 0;
  parsed.severity = (parsed.severity || 'low').toLowerCase();
  parsed.findings = Array.isArray(parsed.findings) ? parsed.findings : [String(parsed.findings || '')];
  parsed.recommendation = parsed.recommendation || '';

  return parsed;
}

function aggregateResults(stageResults) {
  // Simple weighted average giving more weight to factuality and policy
  const weights = {
    factuality: 0.28,
    policy: 0.28,
    bias: 0.16,
    safety: 0.18,
    sensationalism: 0.10
  };

  let total = 0;
  for (const s of stageResults) {
    const w = weights[s.stage?.toLowerCase()] || weights[s.id] || 0.12;
    total += (s.score || 0) * w;
  }

  const overallScore = Math.round(total);

  // Determine final decision
  const hasHighSeverity = stageResults.some(s => s.severity === 'high');
  const recommendations = stageResults.map(s => ({ stage: s.stage, recommendation: s.recommendation }));

  let decision = 'Publish';
  if (hasHighSeverity) decision = 'Do not publish';
  else if (overallScore < 50) decision = 'Publish with edits';

  return { overallScore, decision, recommendations };
}

async function evaluateArticle(articleText) {
  const stageResults = [];
  for (const stage of STAGES) {
    const r = await runStage(stage, articleText);
    // attach id
    r.id = stage.id;
    stageResults.push(r);
  }

  const aggregation = aggregateResults(stageResults);
  return {
    stages: stageResults,
    overallScore: aggregation.overallScore,
    decision: aggregation.decision,
    recommendations: aggregation.recommendations
  };
}

module.exports = { evaluateArticle };
