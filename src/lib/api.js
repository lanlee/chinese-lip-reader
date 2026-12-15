export async function fetchServerHealth() {
  const res = await fetch('/api/health');
  if (!res.ok) {
    throw new Error(`Health check failed (${res.status})`);
  }
  return res.json();
}

export async function requestLipRead(payload, apiKeyOverride = '') {
  const headers = {
    'Content-Type': 'application/json',
  };
  if (apiKeyOverride && apiKeyOverride.trim()) {
    headers['X-Gemini-Api-Key'] = apiKeyOverride.trim();
  }

  const res = await fetch('/api/lipread', {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.message || data.error || `识别请求失败 (${res.status})`);
    err.status = res.status;
    err.code = data.error;
    throw err;
  }
  return data;
}

export async function requestDemoLipRead(scenarioIndex) {
  const qs = Number.isInteger(scenarioIndex) ? `?scenarioIndex=${scenarioIndex}` : '';
  const res = await fetch(`/api/demo${qs}`);

  if (!res.ok) {
    throw new Error(`模拟请求失败 (${res.status})`);
  }
  return res.json();
}
