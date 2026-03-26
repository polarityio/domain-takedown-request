'use strict';

/**
 * Normalize a Polarity option value, handling all wrapping shapes:
 *   - plain string/number/boolean
 *   - { value: 'foo' }                  (standard option)
 *   - { value: { value: 'foo', display: 'Foo' } }  (select option, double-wrapped)
 */
function getOpt(options, key) {
  const raw = options[key];
  if (raw === null || raw === undefined) return '';
  if (typeof raw !== 'object') return raw;
  const v = raw.value;
  if (v !== null && v !== undefined && typeof v === 'object' && 'value' in v) return v.value;
  return v !== undefined ? v : '';
}

/**
 * Serialize an Error into a plain JSON-safe object for logging.
 */
function parseErrorToReadableJSON(error) {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack,
      detail: error.message || 'Unexpected error'
    };
  }
  return error;
}

module.exports = { getOpt, parseErrorToReadableJSON };
