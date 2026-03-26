module.exports = {
  name: 'Domain Takedown Request',
  acronym: 'DTR',
  description:
    'Submit domain takedown requests to GoDaddy and/or Netcraft directly from the Polarity overlay when analyzing suspicious or malicious domains.',
  entityTypes: ['domain'],
  defaultColor: 'light-red',
  styles: ['./styles/styles.less'],
  onDemandOnly: false,
  block: {
    component: { file: './components/block.js' },
    template: { file: './templates/block.hbs' }
  },
  request: {
    cert: '',
    key: '',
    passphrase: '',
    ca: '',
    proxy: '',
    rejectUnauthorized: true
  },
  logging: { level: 'info' },
  options: [
    {
      key: 'godaddyApiKey',
      name: 'GoDaddy API Key',
      description:
        'Your GoDaddy API Key for the Abuse Reporting API. Leave blank to disable the GoDaddy submission channel. Both the API Key and API Secret are required to enable GoDaddy.',
      default: '',
      type: 'password',
      userCanEdit: false,
      adminOnly: true
    },
    {
      key: 'godaddyApiSecret',
      name: 'GoDaddy API Secret',
      description: 'Your GoDaddy API Secret paired with the API Key above.',
      default: '',
      type: 'password',
      userCanEdit: false,
      adminOnly: true
    },
    {
      key: 'netcraftApiKey',
      name: 'Netcraft API Key',
      description:
        'Your Netcraft Takedown API key. Leave blank to disable the Netcraft submission channel. Obtain from your Netcraft account dashboard.',
      default: '',
      type: 'password',
      userCanEdit: false,
      adminOnly: true
    },
    {
      key: 'submitterEmail',
      name: 'Submitter Email',
      description:
        'Optional email address included in Netcraft submission metadata to identify the submitting analyst or team.',
      default: '',
      type: 'text',
      userCanEdit: false,
      adminOnly: true
    },
    {
      key: 'defaultAbuseType',
      name: 'Default Abuse Type',
      description: 'The default abuse type pre-selected in the takedown submission form.',
      default: { value: 'PHISHING', display: 'Phishing' },
      options: [
        { value: 'PHISHING', display: 'Phishing' },
        { value: 'MALWARE', display: 'Malware' },
        { value: 'SPAM', display: 'Spam' },
        { value: 'BOTNET', display: 'Botnet' },
        { value: 'PHARMING', display: 'Pharming' }
      ],
      type: 'select',
      multiple: false,
      userCanEdit: false,
      adminOnly: true
    }
  ]
};
