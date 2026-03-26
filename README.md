# Polarity Domain Takedown Request Integration

![status](https://img.shields.io/badge/status-beta-green.svg)

Submit domain takedown requests to **GoDaddy** and/or **Netcraft** directly from the Polarity overlay when analyzing suspicious or malicious domains. Submission history is tracked per-domain for the duration of the server session.

## Supported Entity Types

| Type | Description |
|------|-------------|
| `domain` | All domain entities trigger the overlay and submission form |

## Supported Channels

| Channel | API | Auth |
|---------|-----|------|
| **GoDaddy** | `POST https://api.godaddy.com/v2/abuse/report` | `sso-key {apiKey}:{apiSecret}` |
| **Netcraft** | `POST https://report.netcraft.com/api/v3/report/urls` | `Bearer {apiKey}` |

Customers configure the channel(s) they have credentials for. Each channel is independently enabled/disabled based on whether valid credentials are provided.

## Integration Options

| Option | Type | Required | Description |
|--------|------|----------|-------------|
| **GoDaddy API Key** | `password` | If using GoDaddy | Your GoDaddy API Key from the [GoDaddy Developer Console](https://developer.godaddy.com/keys). Both key and secret are required. |
| **GoDaddy API Secret** | `password` | If using GoDaddy | Your GoDaddy API Secret paired with the API Key above. |
| **Netcraft API Key** | `password` | If using Netcraft | Your Netcraft Takedown API key from your Netcraft account dashboard. |
| **Submitter Email** | `text` | No | Optional email address included in Netcraft submission metadata. |
| **Default Abuse Type** | `select` | No | The default abuse type pre-selected in the form. Defaults to `Phishing`. Options: Phishing, Malware, Spam, Botnet, Pharming. |

## Overlay Features

### Submission Form (always visible)
- **Channel selector** — checkboxes for GoDaddy and/or Netcraft (only shows channels with configured credentials)
- **Abuse type** — dropdown with 5 abuse categories
- **URL** — pre-filled with the triggering domain; analyst can append a specific path
- **Evidence** — free text for supporting detail
- **Submit button** — sends to selected channel(s) simultaneously

### Prior Submissions (collapsible, shown when history exists)
- Shows all submissions for this domain in the current server session
- Displays: Channel, Abuse Type, Report ID, Status badge, Timestamp
- **Refresh Status** button for Netcraft submissions (fetches live status from Netcraft API)

### Status Badges
| Color | Status |
|-------|--------|
| 🟢 Green | Accepted · Submitted · Taken Down |
| 🟡 Yellow | Pending · Processing |
| 🔴 Red | Rejected · Error |

## Installation

Installation instructions for integrations are provided on the [PolarityIO GitHub Page](https://polarityio.github.io/).

After installation, run:

```bash
npm install
```

## Getting API Credentials

### GoDaddy
1. Visit [developer.godaddy.com/keys](https://developer.godaddy.com/keys)
2. Create an API Key for **Production** environment
3. Copy both the **Key** and **Secret** — the secret is only shown once

### Netcraft
1. Log in to your [Netcraft account](https://report.netcraft.com)
2. Navigate to **Account → API Access**
3. Generate or copy your API Key

## Rate Limits
- **GoDaddy**: 60 requests/minute
- **Netcraft**: Contact Netcraft for your account's rate limit

## Notes

- Submission history is **in-memory only** — it is cleared when the Polarity integration server restarts. Persistent history is out of scope for v1.
- GoDaddy handles takedowns for domains it manages (~84M domains). Netcraft automatically routes to the correct registrar, hosting provider, and ISP for all other domains.
- The `polarityIntegrationUuid` in `config.json` must be updated after installation via the Polarity admin UI.

## Polarity

Polarity is a memory-augmentation platform that improves and accelerates analyst decision making.  
[https://polarity.io](https://polarity.io)
