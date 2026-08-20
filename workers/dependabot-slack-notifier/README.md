# dependabot-slack-notifier

Cloudflare Worker that receives GitHub `dependabot_alert` webhook events and posts clean messages to Slack.

## Cloudflare account

- **Account ID:** a7b0ffea9218ed3fbf07524e2dfea3c0
- **Worker URL:** https://avocado-dependabot-notifier.developer-a7b.workers.dev

## How it works

GitHub fires a `dependabot_alert` webhook whenever an alert is created, reopened, reintroduced, or auto-reopened (dismissed/fixed alerts are silently dropped). The Worker verifies the request's `X-Hub-Signature-256` HMAC against `GITHUB_WEBHOOK_SECRET`, filters to `high`/`critical` severity, then posts a Block Kit message to Slack with the package name, severity, summary, and a link to the alert.

## Setup

### Prerequisites

- Node.js
- Cloudflare account (same account as `grafana-slack-notifier`)
- Slack incoming webhook URL

### Install

```bash
npm install
```

### Secrets

```bash
npx wrangler secret put SLACK_WEBHOOK_URL --config workers/dependabot-slack-notifier/wrangler.toml
npx wrangler secret put GITHUB_WEBHOOK_SECRET --config workers/dependabot-slack-notifier/wrangler.toml
```

`GITHUB_WEBHOOK_SECRET` must match the secret entered in the GitHub webhook configuration below — generate one with `openssl rand -hex 32`.

### Deploy

```bash
npx wrangler deploy --config workers/dependabot-slack-notifier/wrangler.toml
```

## GitHub configuration

`dependabot_alert` webhooks can be registered at the repository, organization, or GitHub App level. For org-wide coverage:

1. Org **Settings > Webhooks > Add webhook** (requires org owner permissions).
2. **Payload URL**: the deployed Worker URL.
3. **Content type**: `application/json`.
4. **Secret**: same value as `GITHUB_WEBHOOK_SECRET`.
5. **Which events**: choose "Let me select individual events" and check only **Dependabot alerts**.

Note: an org webhook only receives events for repos where Dependabot alerts are enabled, and only fires for repos the org owner (or the GitHub App, if used instead) has access to.

## Currently wired alerts

| Scope | Webhook ID | Events |
|-------|-----------|--------|
| `peridio` org | `668297687` | `dependabot_alert` |

Covers `high`/`critical` alerts across every repo in the org with Dependabot alerts enabled. Registered under GitHub account **jasontwong**.
