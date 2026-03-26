'use strict';

const { addSubmission, getSubmissions } = require('./submissionStore');

// GoDaddy Abuse Reporting API: https://developer.godaddy.com/doc/endpoint/abuse
const GODADDY_ENDPOINT = 'https://api.godaddy.com/v2/abuse/report';

// GoDaddy accepted abuse type values
const ABUSE_TYPE_MAP = {
  PHISHING: 'PHISHING',
  MALWARE: 'MALWARE',
  SPAM: 'SPAM',
  BOTNET: 'BOTNET',
  PHARMING: 'PHARMING'
};

/**
 * Submit a takedown report to the GoDaddy Abuse API.
 * Auth: Authorization: sso-key {apiKey}:{apiSecret}
 * @returns {{ results: Array, priorSubmissions: Array, error: string|null }}
 */
async function submitGodaddy(payload, options, requestWithDefaults, Logger) {
  const { domain, abuseType, url, description } = payload;
  const apiKey = options.godaddyApiKey.value;
  const apiSecret = options.godaddyApiSecret.value;
  const mappedType = ABUSE_TYPE_MAP[abuseType] || 'PHISHING';

  const requestOptions = {
    method: 'POST',
    uri: GODADDY_ENDPOINT,
    headers: {
      Authorization: `sso-key ${apiKey}:${apiSecret}`,
      'Content-Type': 'application/json',
      Accept: 'application/json'
    },
    body: {
      type: mappedType,
      url: url || `http://${domain}`,
      comments: description || '',
      intentional: false,
      proxy: false
    },
    json: true
  };

  Logger.debug({ uri: requestOptions.uri, type: mappedType, domain }, 'GoDaddy submit request');

  return new Promise((resolve, reject) => {
    requestWithDefaults(requestOptions, (error, res, body) => {
      if (error) {
        Logger.error({ error }, 'GoDaddy HTTP transport error');
        return reject(new Error(`GoDaddy request failed: ${error.message}`));
      }

      Logger.debug({ statusCode: res.statusCode, body }, 'GoDaddy response');

      if (res.statusCode === 200 || res.statusCode === 201) {
        const reportId = body && body.id ? String(body.id) : 'Submitted';
        addSubmission(domain, {
          channel: 'GoDaddy',
          id: reportId,
          status: 'Accepted',
          abuseType: mappedType
        });
        return resolve({
          results: [{ channel: 'GoDaddy', id: reportId }],
          priorSubmissions: getSubmissions(domain),
          error: null
        });
      }

      if (res.statusCode === 401) {
        return reject(new Error('GoDaddy: Authentication failed — check your API Key and Secret.'));
      }
      if (res.statusCode === 429) {
        return reject(
          new Error('GoDaddy: Rate limit exceeded (60 req/min). Please wait before retrying.')
        );
      }
      if (res.statusCode === 400 || res.statusCode === 422) {
        const msg =
          body && body.message
            ? body.message
            : `GoDaddy rejected the report (HTTP ${res.statusCode}).`;
        return reject(new Error(`GoDaddy: ${msg}`));
      }

      const msg =
        body && body.message
          ? body.message
          : `Unexpected GoDaddy response (HTTP ${res.statusCode}).`;
      return reject(new Error(`GoDaddy: ${msg}`));
    });
  });
}

module.exports = { submitGodaddy };
