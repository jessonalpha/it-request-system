const REPLY_DELIMITER = '##- Please type your reply above this line -##';

const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB per file
const MAX_ATTACHMENTS_PER_EMAIL = 5;
const MIN_INLINE_IMAGE_BYTES = 30 * 1024; // Skip inline icons/logos smaller than 30 KB

const IGNORED_FILENAME_PATTERN = /^(winmail\.dat|smime\.p7s)$/i;
const IGNORED_EXTENSION_PATTERN = /\.(vcf|ics|p7s|asc)$/i;

// Strips quoted email history, corporate signatures, disclaimers, and extra blank lines
function stripQuotedReply(rawText = '') {
  if (!rawText) return '';
  let text = rawText.replace(/\r\n/g, '\n').replace(/\u00a0/g, ' ');

  // 1. Cut cleanly at our top reply delimiter
  const delimiterIdx = text.indexOf(REPLY_DELIMITER);
  if (delimiterIdx !== -1) {
    text = text.slice(0, delimiterIdx);
  }

  // 2. Cut at quoted reply headers (Gmail, Outlook, Apple Mail)
  const quotePatterns = [
    /^On .+ wrote:\s*$/im,
    /^From:\s.+$/im,
    /^-{2,}\s*Original Message\s*-{2,}$/im,
    /^_{5,}$/m,
    /^Sent from (?:my )?(iPhone|iPad|Android|Galaxy|Outlook|Mail for Windows)/im,
    /^Get Outlook for (?:iOS|Android)/im,
  ];

  for (const pattern of quotePatterns) {
    const match = text.match(pattern);
    if (match && match.index > 0) {
      text = text.slice(0, match.index);
    }
  }

  // 3. Cut at standard email signature sign-offs & legal disclaimers (even if at line 0)
  const signaturePatterns = [
    /^\s*--\s*$/m,
    /^\s*(?:warm\s+regards|best\s+regards|kind\s+regards|thanks\s*(?:&|and)\s*regards|with\s+regards|regards|sincerely|yours\s+(?:truly|sincerely|faithfully)|cheers|best\s+wishes|thank\s+you|thanks)\s*[,!.]?\s*$/im,
    /^\s*(?:confidentiality\s+notice|disclaimer|this\s+e-?mail\s+and\s+any\s+attachments)/im,
  ];

  let sigCutIndex = -1;
  for (const pattern of signaturePatterns) {
    const match = text.match(pattern);
    if (match && (sigCutIndex === -1 || match.index < sigCutIndex)) {
      sigCutIndex = match.index;
    }
  }
  if (sigCutIndex !== -1) {
    text = text.slice(0, sigCutIndex);
  }

  // 4. Remove trailing quoted ">" lines and collapse excessive blank lines
  const lines = text.split('\n');
  while (
    lines.length > 0 &&
    (lines[lines.length - 1].trim().startsWith('>') || lines[lines.length - 1].trim() === '')
  ) {
    lines.pop();
  }

  return lines
    .join('\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

// Collects embedded Content-IDs (cid:) located inside Outlook/Gmail signature HTML blocks
function extractSignatureCids(html = '') {
  const cids = new Set();
  if (!html) return cids;

  const htmlSignatureMarkers = [
    /id=["']Signature["']/i,
    /class=["'][^"']*(?:gmail_signature|OutlookSignature)[^"']*["']/i,
    />\s*(?:warm\s+regards|best\s+regards|kind\s+regards|thanks\s*(?:&amp;|&|and)\s*regards|with\s+regards|regards|sincerely|cheers)\s*[,!.]?\s*</i,
    /confidentiality\s+notice|this\s+e-?mail\s+and\s+any\s+attachments/i,
  ];

  let cutIndex = -1;
  for (const pattern of htmlSignatureMarkers) {
    const match = html.match(pattern);
    if (match && (cutIndex === -1 || match.index < cutIndex)) {
      cutIndex = match.index;
    }
  }

  if (cutIndex === -1) return cids;

  const sigSection = html.slice(cutIndex);
  const cidRegex = /cid:([^"'\s>]+)/gi;
  let match;
  while ((match = cidRegex.exec(sigSection)) !== null) {
    cids.add(match[1].replace(/[<>]/g, '').trim().toLowerCase());
  }
  return cids;
}

// Drops signature icons, tracking pixels, oversized files, and Outlook metadata junk
function filterValidAttachments(attachments = [], html = '') {
  if (!Array.isArray(attachments) || attachments.length === 0) return [];

  const signatureCids = extractSignatureCids(html);
  const kept = [];

  for (const att of attachments) {
    if (!att || !att.content) continue;
    if (kept.length >= MAX_ATTACHMENTS_PER_EMAIL) break;

    const size = att.size || att.content.length || 0;
    if (size === 0 || size > MAX_ATTACHMENT_BYTES) continue;

    const filename = (att.filename || '').trim();
    if (IGNORED_FILENAME_PATTERN.test(filename) || IGNORED_EXTENSION_PATTERN.test(filename)) {
      continue;
    }

    const rawCid = (att.cid || att.contentId || '').replace(/[<>]/g, '').trim().toLowerCase();
    if (rawCid && signatureCids.has(rawCid)) {
      continue;
    }

    const isInline = att.contentDisposition === 'inline' || Boolean(att.related) || Boolean(rawCid);
    const isImage = (att.contentType || '').toLowerCase().startsWith('image/');

    // Drop small inline images (social icons, logos, spacer/tracking pixels)
    if (isInline && isImage && size < MIN_INLINE_IMAGE_BYTES) {
      continue;
    }

    // Drop Outlook auto-named inline signature images (image001.png, image008.jpg) under 80 KB
    if (isInline && /^image\d{3}\.(png|jpe?g|gif)$/i.test(filename) && size < 80 * 1024) {
      continue;
    }

    kept.push(att);
  }

  return kept;
}

// Extracts [REQ1001] or [GGTVM-1001] from subject line
function extractTicketNum(subject = '') {
  const match = subject.match(/\[([A-Z]{2,6}-?\d+)\]/i);
  return match ? match[1].toUpperCase() : null;
}

// Prevents infinite auto-responder / Out-Of-Office / mailing-list loops
function isAutomatedEmail(parsed) {
  const headers = parsed.headers;
  const getHeader = (name) => {
    if (!headers || typeof headers.get !== 'function') return '';
    const val = headers.get(name);
    if (!val) return '';
    if (typeof val === 'string') return val.toLowerCase();
    if (Array.isArray(val)) {
      return val.map((v) => (typeof v === 'object' ? v.value || '' : v)).join(' ').toLowerCase();
    }
    if (typeof val === 'object' && val.value) return String(val.value).toLowerCase();
    return '';
  };

  const autoSubmitted = getHeader('auto-submitted');
  if (autoSubmitted && autoSubmitted !== 'no') return true;

  const precedence = getHeader('precedence');
  if (['bulk', 'junk', 'auto_reply', 'list'].includes(precedence)) return true;

  if (getHeader('x-auto-response-suppress') || getHeader('list-unsubscribe')) return true;

  const subject = (parsed.subject || '').toLowerCase();
  if (/^(auto:|automatic reply|out of office|undeliverable|delivery status notification|mailer-daemon)/i.test(subject)) {
    return true;
  }

  const fromAddr = (parsed.from?.value?.[0]?.address || '').toLowerCase();
  if (/^(no-?reply|mailer-daemon|postmaster)@/i.test(fromAddr)) return true;

  return false;
}

// Keyword routing for Category & Priority
function analyzeEmailContent(subject = '', textBody = '') {
  let category = 'Software';
  let priority = 'Medium';
  const content = `${subject} ${textBody}`.toLowerCase();

  if (/(wifi|wi-fi|internet|network|router|switch|offline|vpn|lan|firewall)/.test(content)) {
    category = 'Network';
  } else if (/(laptop|desktop|mouse|keyboard|screen|printer|pos|monitor|cable|scanner|hardware)/.test(content)) {
    category = 'Hardware';
  } else if (/(login|password|access|account|locked|auth|email|outlook|permission|onboarding)/.test(content)) {
    category = 'Access';
  }

  if (/(urgent|critical|vip|broken|immediately|emergency|down|outage|queuing|check-in)/.test(content)) {
    priority = 'High';
  } else if (/(request|inquiry|question|minor|enhancement|when possible)/.test(content)) {
    priority = 'Low';
  }

  return { category, priority };
}

module.exports = {
  REPLY_DELIMITER,
  stripQuotedReply,
  extractSignatureCids,
  filterValidAttachments,
  extractTicketNum,
  isAutomatedEmail,
  analyzeEmailContent,
};