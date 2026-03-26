polarity.export = PolarityComponent.extend({
  details: Ember.computed.alias('block.data.details'),

  hasGodaddy: Ember.computed('details.hasGodaddy', function () {
    return this.get('details.hasGodaddy') === true;
  }),

  hasNetcraft: Ember.computed('details.hasNetcraft', function () {
    return this.get('details.hasNetcraft') === true;
  }),

  hasPriorSubmissions: Ember.computed('details.priorSubmissions.[]', function () {
    const subs = this.get('details.priorSubmissions');
    return Array.isArray(subs) && subs.length > 0;
  }),

  // Show intentional toggle only when GoDaddy is the only selected channel
  // (it's a GoDaddy-specific concept not applicable to Netcraft)
  showIntentionalToggle: Ember.computed(
    'block._state.selectedGodaddy',
    'block._state.selectedNetcraft',
    function () {
      return this.get('block._state.selectedGodaddy');
    }
  ),

  // Show screenshot notice when GoDaddy is selected (they don't support file upload)
  showGodaddyScreenshotNote: Ember.computed(
    'block._state.selectedGodaddy',
    'block._state.screenshotName',
    function () {
      return this.get('block._state.selectedGodaddy') && !!this.get('block._state.screenshotName');
    }
  ),

  canSubmit: Ember.computed(
    'block._state.isSubmitting',
    'block._state.selectedGodaddy',
    'block._state.selectedNetcraft',
    'block._state.urlInput',
    function () {
      if (this.get('block._state.isSubmitting')) return false;
      if (!this.get('block._state.selectedGodaddy') && !this.get('block._state.selectedNetcraft'))
        return false;
      const url = this.get('block._state.urlInput');
      if (!url || !url.trim()) return false;
      return true;
    }
  ),

  init() {
    this._super(...arguments);
    if (!this.get('block._state')) {
      const details = this.get('details') || {};
      this.set('block._state', {
        isSubmitting: false,
        submissionResults: null,
        submissionError: null,
        selectedGodaddy: details.hasGodaddy === true,
        selectedNetcraft: details.hasNetcraft === true,
        abuseType: details.defaultAbuseType || 'PHISHING',
        urlInput: details.domain || '',
        description: '',
        evidenceUrl: '',
        intentional: false,
        screenshotDataUrl: null,
        screenshotName: null,
        screenshotType: null,
        screenshotError: null,
        showPriorSubmissions: false,
        isCheckingStatus: false,
        checkStatusError: null
      });
    }
  },

  actions: {
    togglePriorSubmissions() {
      this.set(
        'block._state.showPriorSubmissions',
        !this.get('block._state.showPriorSubmissions')
      );
    },

    toggleGodaddy() {
      this.set('block._state.selectedGodaddy', !this.get('block._state.selectedGodaddy'));
    },

    toggleNetcraft() {
      this.set('block._state.selectedNetcraft', !this.get('block._state.selectedNetcraft'));
    },

    toggleIntentional() {
      this.set('block._state.intentional', !this.get('block._state.intentional'));
    },

    setAbuseType(value) {
      this.set('block._state.abuseType', value);
    },

    setUrlInput(value) {
      this.set('block._state.urlInput', value);
    },

    setDescription(value) {
      this.set('block._state.description', value);
    },

    setEvidenceUrl(value) {
      this.set('block._state.evidenceUrl', value);
    },

    handleFileSelect(event) {
      const file = event.target.files && event.target.files[0];
      if (!file) return;

      this.set('block._state.screenshotError', null);

      // Enforce 5 MB limit
      if (file.size > 5 * 1024 * 1024) {
        this.set('block._state.screenshotError', 'Screenshot must be under 5 MB.');
        return;
      }

      // Only accept images
      if (!file.type.startsWith('image/')) {
        this.set('block._state.screenshotError', 'Please select an image file (PNG, JPG, GIF, WebP).');
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        this.set('block._state.screenshotDataUrl', e.target.result);
        this.set('block._state.screenshotName', file.name);
        this.set('block._state.screenshotType', file.type);
      };
      reader.onerror = () => {
        this.set('block._state.screenshotError', 'Failed to read file. Please try again.');
      };
      reader.readAsDataURL(file);
    },

    clearScreenshot() {
      this.set('block._state.screenshotDataUrl', null);
      this.set('block._state.screenshotName', null);
      this.set('block._state.screenshotType', null);
      this.set('block._state.screenshotError', null);
    },

    submit() {
      if (this.get('block._state.isSubmitting')) return;

      const selectedGodaddy = this.get('block._state.selectedGodaddy');
      const selectedNetcraft = this.get('block._state.selectedNetcraft');
      if (!selectedGodaddy && !selectedNetcraft) return;

      const urlInput = this.get('block._state.urlInput');
      if (!urlInput || !urlInput.trim()) return;

      let action;
      if (selectedGodaddy && selectedNetcraft) action = 'submitBoth';
      else if (selectedGodaddy) action = 'submitGodaddy';
      else action = 'submitNetcraft';

      this.set('block._state.isSubmitting', true);
      this.set('block._state.submissionResults', null);
      this.set('block._state.submissionError', null);

      this.sendIntegrationMessage({
        action,
        domain: this.get('details.domain'),
        abuseType: this.get('block._state.abuseType'),
        url: urlInput.trim(),
        description: this.get('block._state.description'),
        evidenceUrl: this.get('block._state.evidenceUrl'),
        intentional: this.get('block._state.intentional'),
        screenshotDataUrl: this.get('block._state.screenshotDataUrl'),
        screenshotName: this.get('block._state.screenshotName')
      })
        .then((response) => {
          this.set('block._state.isSubmitting', false);
          if (response && response.error) {
            this.set('block._state.submissionError', response.error);
          }
          if (response && response.results && response.results.length > 0) {
            this.set('block._state.submissionResults', response.results);
          }
          if (response && response.priorSubmissions) {
            this.set('details.priorSubmissions', response.priorSubmissions);
          }
        })
        .catch(() => {
          this.set('block._state.isSubmitting', false);
          this.set(
            'block._state.submissionError',
            'An unexpected error occurred. Please try again.'
          );
        });
    },

    checkNetcraftStatus(uuid) {
      if (this.get('block._state.isCheckingStatus')) return;
      this.set('block._state.isCheckingStatus', true);
      this.set('block._state.checkStatusError', null);

      this.sendIntegrationMessage({
        action: 'checkNetcraftStatus',
        uuid,
        domain: this.get('details.domain')
      })
        .then((response) => {
          this.set('block._state.isCheckingStatus', false);
          if (response && response.error) {
            this.set('block._state.checkStatusError', response.error);
          }
          if (response && response.priorSubmissions) {
            this.set('details.priorSubmissions', response.priorSubmissions);
          }
        })
        .catch(() => {
          this.set('block._state.isCheckingStatus', false);
          this.set('block._state.checkStatusError', 'Failed to check status. Please try again.');
        });
    }
  }
});
