'use strict';

const { addSubmission, getSubmissions } = require('./submissionStore');

// Netcraft Takedown API v3: https://report.netcraft.com/api-doc
const NETCRAFT_SUBMIT_ENDPOINT = 'https://report.netcraft.com/api/v3/report/urls';

// Netcraft uses lowercase reason strings
const ABUSE_TYPE_TO_NETCRAFT_REASON = {
  PHISHING: 'phishing',
  MALWARE: 'malware',
  SPAM: 'spam',
  BOTNET: 'botnet',
  PHARMING: 'pharming'
};

/**
 * Submit a takedown report to the Netcraft API.
 * Auth: Authorization: Bearer {apiKey}
 * Netcraft handles cross-registrar routing automatically — no RDAP lookup needed.
 * @returns {{ results: Array, priorSubmissions: Array, error: string|null }}
 */
async function submitNetcraft(payload, options, requestWithDefaults, Logger) {
  const { domain, abuseType, url, description } = payload;
  const apiKey = options.netcraftApiKey.value;
  const submitterEmail =
    options.submitterEmail && options.submitterEmail.value
      ? options.submitterEmail.value
      : null;
  const reason = ABUSE_TYPE_TO_NETCRAFT_REASON[abuseType] || 'phishing';

  const requestBody = {
    urls: [
      {
        url: url || `http://${domain}`,
        reason,
        comment: description || ''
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

  return new Promise((resolve, reject) => {
    requestWithDefaults(requestOptions, (error, res, body) => {
      if (error) {
        Logger.error({ error }, 'Netcraft HTTP transport error');
        return reject(new Error(`Netcraft request failed: ${error.message}`));
      }

      Logger.debug({ statusCode: res.statusCode, body }, 'Netcraft response');

      if (res.statusCode === 200 || res.statusCode === 201) {
        const uuid = body && body.uuid ? String(body.uuid) : 'Submitted';
        addSubmission(domain, {
          channel: 'Netcraft',
          id: uuid,
          status: 'Submitted',
          abuseType
        });
        return resolve({
          results: [{ channel: 'Netcraft', id: uuid }],
          priorSubmissions: getSubmissions(domain),
          error: null
        });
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
}

module.exports = { submitNetcraft };
