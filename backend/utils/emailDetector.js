const detectEmailSettings = (input = '') => {
  const emailLower = String(input).trim().toLowerCase();

  if (
    emailLower.includes('@gmail.com') ||
    emailLower.includes('@googlemail.com') ||
    emailLower.includes('google workspace') ||
    emailLower.includes('google')
  ) {
    return {
      provider: 'Gmail / Google Workspace',
      type: 'IMAP',
      imapHost: 'imap.gmail.com',
      imapPort: 993,
      imapTls: true,
      smtpHost: 'smtp.gmail.com',
      smtpPort: 587,
      smtpSecure: false, // STARTTLS
      authMethod: 'App Password',
      // Backward-compatible aliases
      host: 'imap.gmail.com',
      port: 993,
      tls: true,
    };
  }

  if (
    emailLower.includes('@outlook.') ||
    emailLower.includes('@hotmail.') ||
    emailLower.includes('@live.') ||
    emailLower.includes('office365') ||
    emailLower.includes('microsoft')
  ) {
    return {
      provider: 'Microsoft 365 / Outlook',
      type: 'IMAP',
      imapHost: 'outlook.office365.com',
      imapPort: 993,
      imapTls: true,
      smtpHost: 'smtp.office365.com',
      smtpPort: 587,
      smtpSecure: false, // STARTTLS
      authMethod: 'App Password / OAuth2',
      host: 'outlook.office365.com',
      port: 993,
      tls: true,
    };
  }

  if (emailLower.includes('@zoho.') || emailLower.includes('zoho')) {
    const isIndia = emailLower.includes('.in');
    const imapHost = isIndia ? 'imap.zoho.in' : 'imap.zoho.com';
    const smtpHost = isIndia ? 'smtp.zoho.in' : 'smtp.zoho.com';
    return {
      provider: 'Zoho Mail',
      type: 'IMAP',
      imapHost,
      imapPort: 993,
      imapTls: true,
      smtpHost,
      smtpPort: 465,
      smtpSecure: true, // SSL/TLS
      authMethod: 'App Password',
      host: imapHost,
      port: 993,
      tls: true,
    };
  }

  if (emailLower.includes('@yahoo.')) {
    return {
      provider: 'Yahoo Mail',
      type: 'IMAP',
      imapHost: 'imap.mail.yahoo.com',
      imapPort: 993,
      imapTls: true,
      smtpHost: 'smtp.mail.yahoo.com',
      smtpPort: 465,
      smtpSecure: true,
      authMethod: 'App Password',
      host: 'imap.mail.yahoo.com',
      port: 993,
      tls: true,
    };
  }

  if (
    emailLower.includes('sendgrid') ||
    emailLower.includes('mailgun') ||
    emailLower.includes('postmark')
  ) {
    const isMailgun = emailLower.includes('mailgun');
    const isPostmark = emailLower.includes('postmark');
    return {
      provider: isMailgun ? 'Mailgun' : isPostmark ? 'Postmark' : 'SendGrid',
      type: 'WEBHOOK',
      imapHost: '',
      imapPort: 993,
      imapTls: true,
      smtpHost: isMailgun
        ? 'smtp.mailgun.org'
        : isPostmark
          ? 'smtp.postmarkapp.com'
          : 'smtp.sendgrid.net',
      smtpPort: 587,
      smtpSecure: false,
      authMethod: 'API Key / Token',
      host: 'Auto-generated Webhook URL',
      port: null,
      tls: true,
    };
  }

  return {
    provider: 'Custom Domain',
    type: 'IMAP',
    imapHost: '',
    imapPort: 993,
    imapTls: true,
    smtpHost: '',
    smtpPort: 587,
    smtpSecure: false,
    authMethod: 'Password / App Password',
    host: '',
    port: 993,
    tls: true,
  };
};

module.exports = {
  detectEmailSettings,
  detectEmailService: detectEmailSettings, // Keeps legacy imports working
};