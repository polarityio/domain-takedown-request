'use strict';

const { updateSubmission, getSubmissions } = require('./submissionStore');

// Netcraft submission status endpoint
const NETCRAFT_STATUS_BASE = 'https://report.netcraft.com/api/v3/submission';

/**
 * Check the current status of a Netcraft submission by UUID.
 * Auth: Authorization: Bearer {apiKey}
 * Netcraft status values: submitted, processing, rejected, taken_down, etc.
 * @returns {{ priorSubmissions: Array, error: string|null }}
 */
async function checkNetcraftStatus(payload, options, requestWithDefaults, Logger) {
  const { domain, uuid } = payload;
  const apiKey = options.netcraftApiKey.value;

  const requestOptions = {
    method: 'GET',
    uri: `${NETCRAFT_STATUS_BASE}/${encodeURIComponent(uuid)}`,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      Accept: 'application/json'
    },
    json: true
  };

  Logger.debug({ uri: requestOptions.uri, uuid, domain }, 'Netcraft status check');

  return new Promise((resolve, reject) => {
    requestWithDefaults(requestOptions, (error, res, body) => {
      if (error) {
        Logger.error({ error }, 'Netcraft status check HTTP transport error');
        return reject(new Error(`Netcraft status check failed: ${error.message}`));
      }

      Logger.debug({ statusCode: res.statusCode, body }, 'Netcraft status response');

      if (res.statusCode === 200) {
        // Normalize state: "taken_down" → "Taken Down"
        const rawStatus = body && body.state ? body.state : 'unknown';
        const displayStatus = rawStatus
          .replace(/_/g, ' ')
          .replace(/\b\w/g, (c) => c.toUpperCase());
        updateSubmission(domain, uuid, { status: displayStatus });
        return resolve({ priorSubmissions: getSubmissions(domain), error: null });
      }

      if (res.statusCode === 404) {
        return resolve({
          priorSubmissions: getSubmissions(domain),
          error: `Submission ${uuid} was not found in Netcraft.`
        });
      }
      if (res.statusCode === 401 || res.statusCode === 403) {
        return reject(
          new Error('Netcraft: Authentication failed when checking status — check your API Key.')
        );
      }

      const msg =
        body && body.message
          ? body.message
          : `Unexpected Netcraft status response (HTTP ${res.statusCode}).`;
      return reject(new Error(`Netcraft: ${msg}`));
    });
  });
}

module.exports = { checkNetcraftStatus };
