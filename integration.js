'use strict';

const config = require('./config/config');
const fs = require('fs');
const request = require('postman-request');

const { getLookupResults } = require('./src/getLookupResults');
const { submitGodaddy } = require('./src/submitGodaddy');
const { submitNetcraft } = require('./src/submitNetcraft');
const { checkNetcraftStatus } = require('./src/checkNetcraftStatus');
const { getSubmissions } = require('./src/submissionStore');
const { parseErrorToReadableJSON } = require('./src/dataTransformations');

let Logger;
let requestWithDefaults;

function startup(logger) {
  Logger = logger;

  const defaults = {};

  if (typeof config.request.cert === 'string' && config.request.cert.length > 0) {
    defaults.cert = fs.readFileSync(config.request.cert);
  }
  if (typeof config.request.key === 'string' && config.request.key.length > 0) {
    defaults.key = fs.readFileSync(config.request.key);
  }
  if (typeof config.request.passphrase === 'string' && config.request.passphrase.length > 0) {
    defaults.passphrase = config.request.passphrase;
  }
  if (typeof config.request.ca === 'string' && config.request.ca.length > 0) {
    defaults.ca = fs.readFileSync(config.request.ca);
  }
  if (typeof config.request.proxy === 'string' && config.request.proxy.length > 0) {
    defaults.proxy = config.request.proxy;
  }
  if (typeof config.request.rejectUnauthorized === 'boolean') {
    defaults.rejectUnauthorized = config.request.rejectUnauthorized;
  }

  requestWithDefaults = request.defaults(defaults);
}

async function doLookup(entities, options, cb) {
  Logger.debug({ entities }, 'doLookup');
  try {
    const lookupResults = getLookupResults(entities, options, Logger);
    Logger.trace({ lookupResults }, 'Lookup Results');
    cb(null, lookupResults);
  } catch (error) {
    const err = parseErrorToReadableJSON(error);
    Logger.error({ error, formattedError: err }, 'doLookup failed');
    cb({ detail: error.message || 'Lookup failed', err });
  }
}

async function onMessage(payload, options, cb) {
  Logger.debug({ action: payload.action }, 'onMessage');

  const domain = payload.domain;

  try {
    switch (payload.action) {
      case 'submitGodaddy': {
        const result = await submitGodaddy(payload, options, requestWithDefaults, Logger);
        return cb(null, result);
      }

      case 'submitNetcraft': {
        const result = await submitNetcraft(payload, options, requestWithDefaults, Logger);
        return cb(null, result);
      }

      case 'submitBoth': {
        const [godaddySettled, netcraftSettled] = await Promise.allSettled([
          submitGodaddy(payload, options, requestWithDefaults, Logger),
          submitNetcraft(payload, options, requestWithDefaults, Logger)
        ]);

        const results = [];
        const errors = [];

        if (godaddySettled.status === 'fulfilled') {
          results.push(...(godaddySettled.value.results || []));
        } else {
          errors.push(godaddySettled.reason ? godaddySettled.reason.message : 'GoDaddy: Unknown error');
        }

        if (netcraftSettled.status === 'fulfilled') {
          results.push(...(netcraftSettled.value.results || []));
        } else {
          errors.push(netcraftSettled.reason ? netcraftSettled.reason.message : 'Netcraft: Unknown error');
        }

        return cb(null, {
          results,
          priorSubmissions: getSubmissions(domain),
          error: errors.length > 0 ? errors.join(' | ') : null
        });
      }

      case 'checkNetcraftStatus': {
        const result = await checkNetcraftStatus(payload, options, requestWithDefaults, Logger);
        return cb(null, result);
      }

      default:
        Logger.warn({ action: payload.action }, 'Unknown onMessage action');
        return cb({ detail: `Unknown action: ${payload.action}` });
    }
  } catch (error) {
    const err = parseErrorToReadableJSON(error);
    Logger.error({ error, formattedError: err, action: payload.action }, 'onMessage failed');
    return cb(null, {
      results: [],
      priorSubmissions: domain ? getSubmissions(domain) : [],
      error: error.message || 'An unexpected error occurred. Please try again.'
    });
  }
}

function validateOptions(options, callback) {
  const errors = [];

  const godaddyKey = options.godaddyApiKey && options.godaddyApiKey.value;
  const godaddySecret = options.godaddyApiSecret && options.godaddyApiSecret.value;
  const netcraftKey = options.netcraftApiKey && options.netcraftApiKey.value;

  // GoDaddy requires both key AND secret
  if (godaddyKey && !godaddySecret) {
    errors.push({
      key: 'godaddyApiSecret',
      message: 'GoDaddy API Secret is required when an API Key is provided.'
    });
  }
  if (!godaddyKey && godaddySecret) {
    errors.push({
      key: 'godaddyApiKey',
      message: 'GoDaddy API Key is required when an API Secret is provided.'
    });
  }

  // At least one complete channel must be configured
  const godaddyConfigured = !!(godaddyKey && godaddySecret);
  const netcraftConfigured = !!netcraftKey;

  if (!godaddyConfigured && !netcraftConfigured) {
    errors.push({
      key: 'godaddyApiKey',
      message:
        'At least one submission channel must be configured. Provide GoDaddy (API Key + Secret) or Netcraft (API Key) credentials.'
    });
  }

  callback(null, errors);
}

module.exports = { startup, doLookup, onMessage, validateOptions };
