const { REPLY_DELIMITER } = require('../utils/emailParser');

const APP_BASE_URL = (process.env.APP_BASE_URL || 'https://easemytasks.in').replace(/\/$/, '');

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br/>');
}

function wrapLayout({ companyName, logoUrl, primaryColor = '#0f172a', propertyName, ticketNum, bodyHtml, footerNote }) {
  const fullLogoUrl = logoUrl
    ? logoUrl.startsWith('http')
      ? logoUrl
      : `${APP_BASE_URL}${logoUrl}`
    : null;

  return `
  <!DOCTYPE html>
  <html>
  <body style="margin:0;padding:0;background:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#1e293b;">
    <div style="max-width:620px;margin:0 auto;padding:16px;">
      <p style="font-size:11px;color:#94a3b8;text-align:center;margin:0 0 12px 0;">
        ${REPLY_DELIMITER}
      </p>
      <div style="background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:${primaryColor};padding:20px 24px;color:#ffffff;">
          ${fullLogoUrl ? `<img src="${fullLogoUrl}" alt="${escapeHtml(companyName)}" style="max-height:36px;margin-bottom:8px;display:block;" />` : ''}
          <div style="font-size:16px;font-weight:700;">${escapeHtml(propertyName || companyName)} — IT Support</div>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.6;">
          ${bodyHtml}
        </div>
        <div style="background:#f1f5f9;padding:14px 24px;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;">
          ${footerNote}<br/>
          <span style="color:#94a3b8;">Powered by ${escapeHtml(companyName)} &bull; Ticket Ref: ${escapeHtml(ticketNum)}</span>
        </div>
      </div>
    </div>
  </body>
  </html>`;
}

function buildTicketCreatedEmail({ settings, property, ticket, requesterName }) {
  const ticketUrl = `${APP_BASE_URL}/tickets/${ticket.id}`;
  const bodyHtml = `
    <h2 style="margin:0 0 12px 0;font-size:18px;color:#0f172a;">We have received your request</h2>
    <p style="margin:0 0 16px 0;">Hi ${escapeHtml(requesterName || 'there')},<br/>
    Your support request has been logged and assigned to the <strong>${escapeHtml(property?.name || settings.companyName)}</strong> IT team.</p>
    <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;">
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;width:32%;font-weight:600;">Ticket ID</td><td style="padding:8px;border:1px solid #e2e8f0;font-weight:700;">${escapeHtml(ticket.ticketNum)}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Property</td><td style="padding:8px;border:1px solid #e2e8f0;">${escapeHtml(property ? `${property.name} (${property.code})` : 'Corporate HQ')}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Subject</td><td style="padding:8px;border:1px solid #e2e8f0;">${escapeHtml(ticket.title)}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Category / Priority</td><td style="padding:8px;border:1px solid #e2e8f0;">${escapeHtml(ticket.category)} &bull; ${escapeHtml(ticket.priority)}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Status</td><td style="padding:8px;border:1px solid #e2e8f0;">${escapeHtml(ticket.status)}</td></tr>
    </table>
    ${ticket.description ? `<div style="background:#f8fafc;border-left:3px solid #cbd5e1;padding:12px 14px;margin-bottom:18px;color:#334155;"><strong>Your Message:</strong><br/>${escapeHtml(ticket.description)}</div>` : ''}
    <a href="${ticketUrl}" style="display:inline-block;background:${settings.primaryColor || '#0f172a'};color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:13px;">View Ticket in Portal &rarr;</a>
  `;

  return {
    subject: `[${ticket.ticketNum}] Ticket Received: ${ticket.title}`,
    html: wrapLayout({
      companyName: settings.companyName,
      logoUrl: settings.logoUrl,
      primaryColor: settings.primaryColor,
      propertyName: property?.name,
      ticketNum: ticket.ticketNum,
      bodyHtml,
      footerNote: 'Need to add more details or screenshots? Simply reply directly to this email—your message will automatically appear in the ticket timeline.',
    }),
  };
}

function buildTicketReplyEmail({ settings, property, ticket, comment, senderName, senderRole }) {
  const ticketUrl = `${APP_BASE_URL}/tickets/${ticket.id}`;
  const bodyHtml = `
    <div style="font-size:12px;font-weight:700;color:#4f46e5;text-transform:uppercase;margin-bottom:6px;">
      New Update on Ticket ${escapeHtml(ticket.ticketNum)} &bull; Status: ${escapeHtml(ticket.status)}
    </div>
    <p style="margin:0 0 12px 0;color:#475569;font-size:13px;">
      <strong>${escapeHtml(senderName)}</strong> (${escapeHtml(senderRole)}) wrote:
    </p>
    <div style="background:#f8fafc;border-left:4px solid #4f46e5;padding:14px 16px;border-radius:0 8px 8px 0;margin-bottom:18px;color:#0f172a;">
      ${escapeHtml(comment.message)}
    </div>
    ${comment.fileName ? `<p style="font-size:12px;color:#475569;margin:0 0 16px 0;"><strong>Attachment:</strong> ${escapeHtml(comment.fileName)}</p>` : ''}
    <a href="${ticketUrl}" style="display:inline-block;background:${settings.primaryColor || '#0f172a'};color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:13px;">Reply in Portal &rarr;</a>
  `;

  return {
    subject: `Re: [${ticket.ticketNum}] ${ticket.title}`,
    html: wrapLayout({
      companyName: settings.companyName,
      logoUrl: settings.logoUrl,
      primaryColor: settings.primaryColor,
      propertyName: property?.name,
      ticketNum: ticket.ticketNum,
      bodyHtml,
      footerNote: `Reply directly to this email to respond to ${escapeHtml(senderName)}.`,
    }),
  };
}

function buildTicketStatusEmail({ settings, property, ticket, updatedByName, resolutionNote }) {
  const ticketUrl = `${APP_BASE_URL}/tickets/${ticket.id}`;
  const bodyHtml = `
    <h2 style="margin:0 0 12px 0;font-size:18px;color:#0f172a;">Ticket ${escapeHtml(ticket.ticketNum)} is now ${escapeHtml(ticket.status)}</h2>
    <table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;">
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;width:32%;font-weight:600;">Ticket ID</td><td style="padding:8px;border:1px solid #e2e8f0;font-weight:700;">${escapeHtml(ticket.ticketNum)}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Property</td><td style="padding:8px;border:1px solid #e2e8f0;">${escapeHtml(property?.name || 'Corporate HQ')}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">New Status</td><td style="padding:8px;border:1px solid #e2e8f0;font-weight:700;color:#059669;">${escapeHtml(ticket.status)}</td></tr>
      <tr><td style="padding:8px;border:1px solid #e2e8f0;background:#f8fafc;font-weight:600;">Updated By</td><td style="padding:8px;border:1px solid #e2e8f0;">${escapeHtml(updatedByName || 'IT Team')}</td></tr>
    </table>
    ${resolutionNote ? `<div style="background:#f0fdf4;border-left:4px solid #10b981;padding:12px 14px;margin-bottom:18px;"><strong>Notes:</strong><br/>${escapeHtml(resolutionNote)}</div>` : ''}
    <a href="${ticketUrl}" style="display:inline-block;background:${settings.primaryColor || '#0f172a'};color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:600;font-size:13px;">View Full Conversation &rarr;</a>
  `;

  return {
    subject: `Re: [${ticket.ticketNum}] ${ticket.status}: ${ticket.title}`,
    html: wrapLayout({
      companyName: settings.companyName,
      logoUrl: settings.logoUrl,
      primaryColor: settings.primaryColor,
      propertyName: property?.name,
      ticketNum: ticket.ticketNum,
      bodyHtml,
      footerNote: `Still facing the issue? Reply to this email within 7 days to automatically reopen Ticket ${escapeHtml(ticket.ticketNum)}.`,
    }),
  };
}

module.exports = {
  buildTicketCreatedEmail,
  buildTicketReplyEmail,
  buildTicketStatusEmail,
};