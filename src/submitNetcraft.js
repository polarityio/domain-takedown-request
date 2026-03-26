'use strict';

const { addSubmission, getSubmissions } = require('./submissionStore');

// Netcraft Takedown API v3: https://report.netcraft.com/api-doc
const NETCRAFT_SUBMIT_ENDPOINT = 'https://report.netcraft.com/api/v3/report/urls';
const NETCRAFT_SCREENSHOT_ENDPOINT = (uuid) =>
  `https://report.netcraft.com/api/v3/submission/${uuid}/report/screenshot`;

// Netcraft uses lowercase reason strings
const ABUSE_TYPE_TO_NETCRAFT_REASON = {
  PHISHING: 'phishing',
  MALWARE: 'malware',
  SPAM: 'spam',
  BOTNET: 'botnet',
  PHARMING: 'pharming'
};

/**
 * Parse a base64 data URL (e.g. "data:image/png;base64,AAAA...") into a Buffer and mime type.
 */
function parseDataUrl(dataUrl) {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return {
    mimeType: match[1],
    buffer: Buffer.from(match[2], 'base64')
  };
}

/**
 * Upload a screenshot to an existing Netcraft submission.
 * Uses multipart/form-data — postman-request handles the Content-Type boundary automatically.
 */
async function uploadNetcraftScreenshot(uuid, screenshotDataUrl, screenshotName, apiKey, requestWithDefaults, Logger) {
  const parsed = parseDataUrl(screenshotDataUrl);
  if (!parsed) {
    Logger.warn({ uuid }, 'Netcraft screenshot: invalid data URL, skipping upload');
    return;
  }

  const ext = parsed.mimeType.split('/')[1] || 'png';
  const filename = screenshotName || `screenshot.${ext}`;

  const requestOptions = {
    method: 'POST',
    uri: NETCRAFT_SCREENSHOT_ENDPOINT(uuid),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json'
    },
    formData: {
      screenshot: {
        value: parsed.buffer,
        options: { filename, contentType: parsed.mimeType }
      }
    }
  };

  Logger.debug({ uri: requestOptions.uri, filename, uuid }, 'Netcraft screenshot upload request');

  return new Promise((resolve) => {
    requestWithDefaults(requestOptions, (error, res, body) => {
      if (error) {
        Logger.warn({ error, uuid }, 'Netcraft screenshot upload transport error (non-fatal)');
        return resolve({ screenshotUploaded: false });
      }
      const ok = res.statusCode === 200 || res.statusCode === 201 || res.statusCode === 204;
      Logger.debug({ statusCode: res.statusCode, body, uuid }, 'Netcraft screenshot upload response');
      resolve({ screenshotUploaded: ok });
    });
  });
}

/**
 * Submit a takedown report to the Netcraft API, then optionally upload a screenshot attachment.
 * Auth: Authorization: Bearer {apiKey}
 * Netcraft handles cross-registrar routing automatically — no RDAP lookup needed.
 * @returns {{ results: Array, priorSubmissions: Array, error: string|null }}
 */
async function submitNetcraft(payload, options, requestWithDefaults, Logger) {
  const { domain, abuseType, url, description, evidenceUrl, screenshotDataUrl, screenshotName } = payload;
  const apiKey = options.netcraftApiKey.value;
  const submitterEmail =
    options.submitterEmail && options.submitterEmail.value
      ? options.submitterEmail.value
      : null;
  const reason = ABUSE_TYPE_TO_NETCRAFT_REASON[abuseType] || 'phishing';

  // Build comment: combine analyst description + evidence URL if provided
  let comment = description || '';
  if (evidenceUrl && evidenceUrl.trim()) {
    comment = comment ? `${comment}\n\nEvidence URL: ${evidenceUrl.trim()}` : `Evidence URL: ${evidenceUrl.trim()}`;
  }

  const requestBody = {
    urls: [
      {
        url: url || `http://${domain}`,
        reason,
        comment
      }
    ]
  };

  if (submitterEmail) {
    requestBody.email = submitterEmail;
  }

  const requestOptions = {
    method: 'POST',
    uri: NETCRAFT_SUBMIT_ENDPOINT,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: requestBody,
    json: true
  };

  Logger.debug({ uri: requestOptions.uri, reason, domain }, 'Netcraft submit request');

  const uuid = await new Promise((resolve, reject) => {
    requestWithDefaults(requestOptions, (error, res, body) => {
      if (error) {
        Logger.error({ error }, 'Netcraft HTTP transport error');
        return reject(new Error(`Netcraft request failed: ${error.message}`));
      }

      Logger.debug({ statusCode: res.statusCode, body }, 'Netcraft response');

      if (res.statusCode === 200 || res.statusCode === 201) {
        return resolve(body && body.uuid ? String(body.uuid) : 'Submitted');
      }
      if (res.statusCode === 401 || res.statusCode === 403) {
        return reject(new Error('Netcraft: Authentication failed — check your API Key.'));
      }
      if (res.statusCode === 429) {
        return reject(new Error('Netcraft: Rate limit exceeded. Please wait before retrying.'));
      }
      if (res.statusCode === 400 || res.statusCode === 422) {
        const msg =
          body && body.message
            ? body.message
            : `Netcraft rejected the report (HTTP ${res.statusCode}).`;
        return reject(new Error(`Netcraft: ${msg}`));
      }

      const msg =
        body && body.message
          ? body.message
          : `Unexpected Netcraft response (HTTP ${res.statusCode}).`;
      return reject(new Error(`Netcraft: ${msg}`));
    });
  });

  // Optionally upload a screenshot attachment if the analyst attached one
  let screenshotUploaded = false;
  if (screenshotDataUrl && uuid !== 'Submitted') {
    const result = await uploadNetcraftScreenshot(
      uuid,
      screenshotDataUrl,
      screenshotName,
      apiKey,
      requestWithDefaults,
      Logger
    );
    screenshotUploaded = result.screenshotUploaded;
  }

  addSubmission(domain, {
    channel: 'Netcraft',
    id: uuid,
    status: 'Submitted',
    abuseType,
    screenshotUploaded
  });

  return {
    results: [{ channel: 'Netcraft', id: uuid, screenshotUploaded }],
    priorSubmissions: getSubmissions(domain),
    error: null
  };
}

module.exports = { submitNetcraft };
