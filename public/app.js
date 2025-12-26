const $ = id => document.getElementById(id);

$('evaluate').addEventListener('click', async () => {
  const text = $('article').value;
  if (!text.trim()) {
    alert('Please paste an article');
    return;
  }
  $('evaluate').disabled = true;
  $('status').textContent = 'Sending for evaluation...';
  $('results').style.display = 'none';
  $('stages').innerHTML = '';
  $('summary').innerHTML = '';

  try {
    const resp = await fetch('/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text })
    });

    if (!resp.ok) {
      const err = await resp.json();
      throw new Error(err.error || 'Evaluation failed');
    }

    const data = await resp.json();

    $('status').textContent = 'Evaluation complete.';
    $('results').style.display = 'block';

    // Render stages
    const stagesEl = $('stages');
    for (const s of data.stages) {
      const d = document.createElement('div');
      d.className = 'stage';
      const severityClass = s.severity === 'high' ? 'red' : s.severity === 'medium' ? 'yellow' : 'green';
      d.innerHTML = `
        <h3>${s.stage} <span class="badge ${severityClass}">${s.severity.toUpperCase()}</span></h3>
        <div>Score: <span class="score">${s.score}</span></div>
        <div><strong>Findings:</strong>
          <ul>${s.findings.map(f => `<li>${escapeHtml(f)}</li>`).join('')}</ul>
        </div>
        <div><strong>Recommendation:</strong> ${escapeHtml(s.recommendation || '')}</div>
      `;
      stagesEl.appendChild(d);
    }

    // Summary
    const summary = document.createElement('div');
    summary.className = 'summary-card';
    let decisionClass = data.decision === 'Publish' ? 'green' : data.decision === 'Do not publish' ? 'red' : 'yellow';
    summary.innerHTML = `
      <div><strong>Overall Publishability Score</strong>: <span class="score">${data.overallScore}</span></div>
      <div style="margin-top:8px;"><strong>Final Decision</strong>: <span class="badge ${decisionClass}">${data.decision}</span></div>
      <div style="margin-top:8px;"><strong>Recommendations</strong>:<ul>${data.recommendations.map(r => `<li><strong>${r.stage}:</strong> ${escapeHtml(r.recommendation)}</li>`).join('')}</ul></div>
    `;

    $('summary').appendChild(summary);

  } catch (err) {
    console.error(err);
    $('status').textContent = 'Error: ' + err.message;
  } finally {
    $('evaluate').disabled = false;
  }
});

function escapeHtml(s) {
  if (!s) return '';
  return s.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
