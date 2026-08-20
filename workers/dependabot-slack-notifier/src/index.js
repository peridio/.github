const ACTIVE_ACTIONS = new Set(['created', 'reopened', 'reintroduced', 'auto_reopened']);
const NOTIFY_SEVERITIES = new Set(['high', 'critical']);

async function verifySignature(secret, rawBody, signatureHeader) {
  if (!secret || !signatureHeader) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const mac = await crypto.subtle.sign('HMAC', key, encoder.encode(rawBody));
  const expected = 'sha256=' + [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, '0')).join('');

  if (expected.length !== signatureHeader.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ signatureHeader.charCodeAt(i);
  }
  return diff === 0;
}

export default {
  async fetch(request, env) {
    if (request.method !== 'POST') {
      return new Response('Method Not Allowed', { status: 405 });
    }

    const rawBody = await request.text();
    const signature = request.headers.get('X-Hub-Signature-256');
    if (!(await verifySignature(env.GITHUB_WEBHOOK_SECRET, rawBody, signature))) {
      return new Response('Unauthorized', { status: 401 });
    }

    if (request.headers.get('X-GitHub-Event') !== 'dependabot_alert') {
      return new Response('OK', { status: 200 });
    }

    let payload;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response('Bad Request', { status: 400 });
    }

    if (!ACTIVE_ACTIONS.has(payload.action)) {
      return new Response('OK', { status: 200 });
    }

    const alert = payload.alert ?? {};
    const advisory = alert.security_advisory ?? {};
    const severity = advisory.severity ?? 'unknown';
    if (!NOTIFY_SEVERITIES.has(severity)) {
      return new Response('OK', { status: 200 });
    }

    const pkg = alert.dependency?.package?.name ?? 'unknown package';
    const summary = advisory.summary ?? 'No summary available';
    const repoName = payload.repository?.full_name ?? 'unknown repo';
    const url = alert.html_url ?? payload.repository?.html_url;

    const text = `*Dependabot alert (${severity})* on \`${repoName}\`\n*${pkg}*: ${summary}` +
      (url ? `\n<${url}|View alert>` : '');

    const resp = await fetch(env.SLACK_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        blocks: [{ type: 'section', text: { type: 'mrkdwn', text } }],
      }),
    });

    return resp.ok
      ? new Response('OK', { status: 200 })
      : new Response('Slack error', { status: 502 });
  },
};
