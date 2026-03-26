'use strict';

// In-memory submission store keyed by domain value.
// Cleared on integration server restart — persistent history is out of scope for v1.
const store = new Map();

const STATUS_CLASSES = {
  accepted: 'dtr-status-success',
  submitted: 'dtr-status-success',
  success: 'dtr-status-success',
  'taken down': 'dtr-status-success',
  processing: 'dtr-status-pending',
  pending: 'dtr-status-pending',
  unknown: 'dtr-status-pending',
  rejected: 'dtr-status-error',
  error: 'dtr-status-error',
  failed: 'dtr-status-error'
};

function getStatusClass(status) {
  return STATUS_CLASSES[(status || '').toLowerCase()] || 'dtr-status-pending';
}

function formatTimestamp() {
  return new Date().toISOString().replace('T', ' ').substring(0, 19) + ' UTC';
}

/**
 * Add a new submission record for a domain.
 * @param {string} domain
 * @param {{ channel: string, id: string, status: string, abuseType: string }} submission
 */
function addSubmission(domain, { channel, id, status, abuseType }) {
  const existing = store.get(domain) || [];
  const record = {
    channel,
    id: id || 'N/A',
    status: status || 'Submitted',
    statusClass: getStatusClass(status || 'submitted'),
    abuseType: abuseType || 'PHISHING',
    timestamp: formatTimestamp()
  };
  existing.unshift(record); // newest first
  store.set(domain, existing);
  return record;
}

/**
 * Get all prior submissions for a domain.
 * @param {string} domain
 * @returns {Array}
 */
function getSubmissions(domain) {
  return store.get(domain) || [];
}

/**
 * Update an existing submission by its tracking ID.
 * @param {string} domain
 * @param {string} id
 * @param {object} updates
 */
function updateSubmission(domain, id, updates) {
  const submissions = store.get(domain) || [];
  const idx = submissions.findIndex((s) => s.id === id);
  if (idx !== -1) {
    submissions[idx] = {
      ...submissions[idx],
      ...updates,
      statusClass: getStatusClass(updates.status || submissions[idx].status)
    };
    store.set(domain, submissions);
    return submissions[idx];
  }
  return null;
}

module.exports = { addSubmission, getSubmissions, updateSubmission };
