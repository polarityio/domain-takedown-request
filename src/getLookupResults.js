'use strict';

const { getSubmissions } = require('./submissionStore');
const { getOpt } = require('./dataTransformations');

/**
 * Build lookup results for all entities.
 * This integration always returns a result (the form + submission history) —
 * it never returns data: null unless no channels are configured.
 */
function getLookupResults(entities, options, Logger) {
  const hasGodaddy = !!(getOpt(options, 'godaddyApiKey') && getOpt(options, 'godaddyApiSecret'));
  const hasNetcraft = !!getOpt(options, 'netcraftApiKey');

  // Normalize select option — may be { value: 'PHISHING', display: '...' } or plain string
  const defaultAbuseType = getOpt(options, 'defaultAbuseType') || 'PHISHING';

  return entities.map((entity) => {
    if (!hasGodaddy && !hasNetcraft) {
      Logger.debug({ entity: entity.value }, 'No channels configured — suppressing overlay');
      return { entity, data: null };
    }

    const priorSubmissions = getSubmissions(entity.value);
    const count = priorSubmissions.length;

    const summary =
      count > 0
        ? [`${count} Submission${count !== 1 ? 's' : ''}`]
        : ['Submit Takedown'];

    return {
      entity,
      data: {
        summary,
        details: {
          domain: entity.value,
          hasGodaddy,
          hasNetcraft,
          defaultAbuseType,
          priorSubmissions
        }
      }
    };
  });
}

module.exports = { getLookupResults };
