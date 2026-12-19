const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const nodemailer = require('nodemailer');
const { ImapFlow } = require('imapflow');
const { simpleParser } = require('mailparser');
const { decrypt } = require('../utils/encryption');
const {
  stripQuotedReply,
  filterValidAttachments,
  extractTicketNum,
  isAutomatedEmail,
  analyzeEmailContent,
} = require('../utils/emailParser');
const {
  buildTicketCreatedEmail,
  buildTicketReplyEmail,
  buildTicketStatusEmail,
} = require('./emailTemplates');

const UPLOADS_DIR = path.join(__dirname, '..', 'prisma', 'uploads');
const LEGACY_UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const POLL_INTERVAL_MS = 60 * 1000; // 60 seconds
const syncingIds = new Set();
let pollTimer = null;

function formatMailError(err) {
  if (!err) return 'Unknown mail error';
  const parts = [err.message];
  if (err.responseText && !err.message.includes(err.responseText)) {
    parts.push(err.responseText);
  }
  return parts.filter(Boolean).join(' — ');
}

function getCleanPassword(encryptedValue) {
  const plain = decrypt(encryptedValue);
  if (!plain) return null;
  return String(plain).replace(/\s+/g, '');
}

function htmlToPlainText(html = '') {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(p|div|tr|li|h[1-6])>/gi, '\n')
    .replace(/<[^>]+>/g, ' ');
}

const GENERIC_SENDER_NAMES = new Set([
  'microsoft outlook',
  'outlook',
  'mail',
  'apple mail',
  'gmail',
  'thunderbird',
  'windows mail',
  'mail for windows',
  'user',
  'admin',
  'owner',
  'pc',
  'desktop',
  'laptop',
  'unknown',
  'guest',
]);

function resolveSenderName(rawName, fromEmail) {
  const cleaned = String(rawName || '')
    .replace(/^["']+|["']+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const lower = cleaned.toLowerCase();
  const isGeneric =
    !cleaned ||
    GENERIC_SENDER_NAMES.has(lower) ||
    lower.includes('microsoft outlook') ||
    lower === fromEmail.toLowerCase();

  if (isGeneric) {
    return { firstName: fromEmail, lastName: null };
  }

  const parts = cleaned.split(' ');
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ') || null,
  };
}

// --- Helpers ---
async function getGlobalSettings(prisma) {
  let settings = await prisma.tenant_Settings.findUnique({ where: { id: 1 } });
  if (!settings) settings = { companyName: 'EaseMyTasks', logoUrl: null, primaryColor: '#0f172a' };
  return settings;
}

async function resolveEmailConfig(prisma, propertyId) {
  if (propertyId) {
    const hotelConfig = await prisma.emailConfig.findFirst({
      where: { propertyId: Number(propertyId), isActive: true },
      include: { property: true },
    });
    if (hotelConfig) return hotelConfig;
  }
  return prisma.emailConfig.findFirst({
    where: { propertyId: null, isActive: true },
    include: { property: true },
  });
}

function buildTransporter(config) {
  const user = config.sameAuthAsImap ? (config.imapUser || config.email) : (config.smtpUser || config.email);
  const rawPass = config.sameAuthAsImap ? config.imapPassword : config.smtpPassword;
  const pass = getCleanPassword(rawPass);

  if (!config.smtpHost || !pass) {
    throw new Error(`SMTP host or credentials missing/undecryptable for ${config.email}. Re-enter password and save.`);
  }

  return nodemailer.createTransport({
    host: config.smtpHost,
    port: Number(config.smtpPort) || 587,
    secure: Boolean(config.smtpSecure) || Number(config.smtpPort) === 465,
    auth: { user, pass },
    tls: { rejectUnauthorized: false },
  });
}

function makeMessageId(ticketNum, suffix, fromEmail) {
  const domain = (fromEmail.split('@')[1] || 'easemytasks.in').replace(/[^a-z0-9.-]/gi, '');
  return `<${ticketNum.toLowerCase()}.${suffix}@${domain}>`;
}

function resolveAttachmentOnDisk(fileUrl) {
  if (!fileUrl) return null;
  if (!fileUrl.startsWith('/api/uploads/') && !fileUrl.startsWith('/uploads/')) return null;

  const baseName = path.basename(fileUrl);
  const primaryPath = path.join(UPLOADS_DIR, baseName);
  if (fs.existsSync(primaryPath)) return primaryPath;

  const fallbackPath = path.join(LEGACY_UPLOADS_DIR, baseName);
  if (fs.existsSync(fallbackPath)) return fallbackPath;

  return null;
}

async function notifyPropertyAdmins(prisma, propertyId, title, description, excludeUserId = null) {
  try {
    const staff = await prisma.user.findMany({
      where: {
        status: 'Active',
        OR: [
          { role: 'Super_Admin' },
          ...(propertyId ? [{ role: 'Admin', propertyId: Number(propertyId) }] : [{ role: 'Admin' }]),
        ],
      },
      select: { id: true },
    });

    const recipients = staff.map((u) => u.id).filter((id) => id !== excludeUserId);
    if (recipients.length > 0) {
      await prisma.notification.createMany({
        data: recipients.map((userId) => ({ userId, title, description })),
      });
    }
  } catch (err) {
    console.error('[Email Notify Admins] Error:', err.message);
  }
}

// ==========================================
// OUTBOUND EMAIL FUNCTIONS
// ==========================================

async function sendTicketCreatedEmail(prisma, ticketId) {
  try {
    const ticket = await prisma.request.findUnique({
      where: { id: ticketId },
      include: { user: true, property: true },
    });
    if (!ticket) return;

    const recipient = ticket.externalSenderEmail || ticket.user?.email;
    if (!recipient) return;

    const config = await resolveEmailConfig(prisma, ticket.propertyId || ticket.user?.propertyId);
    if (!config || !config.autoAck || !config.smtpHost) return;

    const settings = await getGlobalSettings(prisma);
    const requesterName = ticket.user
      ? [ticket.user.firstName, ticket.user.lastName].filter(Boolean).join(' ') || ticket.user.email
      : recipient.split('@')[0];

    const { subject, html } = buildTicketCreatedEmail({
      settings,
      property: ticket.property || config.property,
      ticket,
      requesterName,
    });

    const rootMessageId = ticket.emailThreadId || makeMessageId(ticket.ticketNum, 'root', config.email);
    const transporter = buildTransporter(config);

    await transporter.sendMail({
      from: `"${config.displayName}" <${config.email}>`,
      replyTo: config.email,
      to: recipient,
      ...(ticket.ccEmails ? { cc: ticket.ccEmails } : {}),
      subject,
      html,
      messageId: ticket.emailThreadId ? makeMessageId(ticket.ticketNum, `ack.${Date.now()}`, config.email) : rootMessageId,
      ...(ticket.emailThreadId ? { inReplyTo: ticket.emailThreadId, references: [ticket.emailThreadId] } : {}),
    });

    if (!ticket.emailThreadId) {
      await prisma.request.update({
        where: { id: ticket.id },
        data: { emailThreadId: rootMessageId },
      });
    }
  } catch (err) {
    console.error('[Email Outbound - Created] Error:', formatMailError(err));
  }
}

async function sendTicketReplyEmail(prisma, ticketId, commentId) {
  try {
    const comment = await prisma.comment.findUnique({
      where: { id: commentId },
      include: {
        user: true,
        request: { include: { user: true, property: true } },
      },
    });
    if (!comment) return;
    if (comment.isInternalNote) {
      console.log(`[Email Outbound - Reply] Skipped comment #${comment.id}: internal note`);
      return;
    }
    if (comment.sourceChannel === 'EMAIL') return;

    const ticket = comment.request;
    const recipient = (ticket.externalSenderEmail || ticket.user?.email || '').trim().toLowerCase();
    if (!recipient) {
      console.log(`[Email Outbound - Reply] Skipped ${ticket.ticketNum}: no requester email`);
      return;
    }

    const config = await resolveEmailConfig(prisma, ticket.propertyId || ticket.user?.propertyId);
    if (!config || !config.smtpHost) {
      console.log(`[Email Outbound - Reply] Skipped ${ticket.ticketNum}: no active SMTP mailbox configured`);
      return;
    }

    // Never email the hotel's own support mailbox (prevents infinite loops)
    if (recipient === config.email.trim().toLowerCase()) {
      console.log(`[Email Outbound - Reply] Skipped ${ticket.ticketNum}: recipient matches support mailbox`);
      return;
    }

    // Only skip self-emails for standard Users; always dispatch Admin / Super_Admin portal replies
    const commenterEmail = (comment.user?.email || '').trim().toLowerCase();
    const isStaff = comment.user?.role === 'Admin' || comment.user?.role === 'Super_Admin';
    if (!isStaff && commenterEmail && commenterEmail === recipient) {
      console.log(`[Email Outbound - Reply] Skipped ${ticket.ticketNum}: requester replied in portal`);
      return;
    }

    const settings = await getGlobalSettings(prisma);
    const senderName =
      [comment.user?.firstName, comment.user?.lastName].filter(Boolean).join(' ') ||
      comment.user?.email ||
      'IT Support';

    const { subject, html } = buildTicketReplyEmail({
      settings,
      property: ticket.property || config.property,
      ticket,
      comment,
      senderName,
      senderRole: comment.user?.role || 'IT Admin',
    });

    const msgId = makeMessageId(ticket.ticketNum, `c${comment.id}`, config.email);
    const rootId = ticket.emailThreadId || makeMessageId(ticket.ticketNum, 'root', config.email);

    const attachments = [];
    const diskPath = resolveAttachmentOnDisk(comment.fileUrl);
    if (diskPath && fs.statSync(diskPath).size <= 5 * 1024 * 1024) {
      attachments.push({ filename: comment.fileName || path.basename(diskPath), path: diskPath });
    }

    const transporter = buildTransporter(config);
    await transporter.sendMail({
      from: `"${senderName} (${config.displayName})" <${config.email}>`,
      replyTo: config.email,
      to: recipient,
      ...(ticket.ccEmails ? { cc: ticket.ccEmails } : {}),
      subject,
      html,
      messageId: msgId,
      inReplyTo: rootId,
      references: [rootId],
      attachments,
    });

    await prisma.comment.update({
      where: { id: comment.id },
      data: { externalMessageId: msgId },
    });

    console.log(`[Email Outbound - Reply] Sent ${ticket.ticketNum} comment #${comment.id} to ${recipient}`);
  } catch (err) {
    console.error('[Email Outbound - Reply] Error:', formatMailError(err));
  }
}

async function sendTicketStatusEmail(prisma, ticketId, updatedByUser, resolutionNote = '') {
  try {
    const ticket = await prisma.request.findUnique({
      where: { id: ticketId },
      include: { user: true, property: true },
    });
    if (!ticket) return;

    const recipient = ticket.externalSenderEmail || ticket.user?.email;
    if (!recipient) return;

    const config = await resolveEmailConfig(prisma, ticket.propertyId || ticket.user?.propertyId);
    if (!config || !config.smtpHost) return;

    const settings = await getGlobalSettings(prisma);
    const updatedByName =
      [updatedByUser?.firstName, updatedByUser?.lastName].filter(Boolean).join(' ') ||
      updatedByUser?.email ||
      'IT Team';

    const { subject, html } = buildTicketStatusEmail({
      settings,
      property: ticket.property || config.property,
      ticket,
      updatedByName,
      resolutionNote,
    });

    const rootId = ticket.emailThreadId || makeMessageId(ticket.ticketNum, 'root', config.email);
    const transporter = buildTransporter(config);

    await transporter.sendMail({
      from: `"${config.displayName}" <${config.email}>`,
      replyTo: config.email,
      to: recipient,
      ...(ticket.ccEmails ? { cc: ticket.ccEmails } : {}),
      subject,
      html,
      messageId: makeMessageId(ticket.ticketNum, `status.${Date.now()}`, config.email),
      inReplyTo: rootId,
      references: [rootId],
    });
  } catch (err) {
    console.error('[Email Outbound - Status] Error:', formatMailError(err));
  }
}

// ==========================================
// INBOUND EMAIL PROCESSING (IMAP & WEBHOOK)
// ==========================================

function saveAttachmentsToDisk(attachments = []) {
  if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  const saved = [];
  for (const att of attachments) {
    if (!att.content) continue;
    const safeName = (att.filename || `email_file_${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueName = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}-${safeName}`;
    fs.writeFileSync(path.join(UPLOADS_DIR, uniqueName), att.content);
    saved.push({ fileUrl: `/api/uploads/${uniqueName}`, fileName: att.filename || safeName });
  }
  return saved;
}

async function generateTicketNum(prisma, property) {
  const prefix = property?.code ? `${property.code.toUpperCase()}-` : 'REQ';
  const count = await prisma.request.count();
  let seq = 1001 + count;
  while (await prisma.request.findUnique({ where: { ticketNum: `${prefix}${seq}` } })) {
    seq++;
  }
  return `${prefix}${seq}`;
}

async function processInboundEmail(prisma, parsed, emailConfig) {
  // 0. Skip historical emails received before the mailbox's baseline cutoff
  if (emailConfig.syncFromDate && parsed.date) {
    const msgTime = new Date(parsed.date).getTime();
    const cutoffTime = new Date(emailConfig.syncFromDate).getTime();
    if (!Number.isNaN(msgTime) && !Number.isNaN(cutoffTime) && msgTime < cutoffTime) {
      return { skipped: 'older-than-cutoff' };
    }
  }

  if (isAutomatedEmail(parsed)) return { skipped: 'auto-responder' };

  const fromEmail = (parsed.from?.value?.[0]?.address || '').trim().toLowerCase();
  const fromName = (parsed.from?.value?.[0]?.name || '').trim();
  if (!fromEmail) return { skipped: 'no-sender' };

  const ownMailbox = await prisma.emailConfig.findFirst({ where: { email: fromEmail } });
  if (ownMailbox) return { skipped: 'self-loop (sent from support mailbox)' };

  const subject = (parsed.subject || 'No Subject').trim();
  const rawBody = parsed.text || (parsed.html ? htmlToPlainText(parsed.html) : '');
  const cleanBody = stripQuotedReply(rawBody) || 'No additional description provided (see subject).';

  const fallbackHash = crypto
    .createHash('sha256')
    .update(`${fromEmail}|${subject}|${parsed.date ? new Date(parsed.date).toISOString() : cleanBody.slice(0, 120)}`)
    .digest('hex')
    .slice(0, 24);
  const effectiveMessageId = (parsed.messageId || `<hash-${fallbackHash}@dedup.local>`).trim();

  const [existingRootTicket, existingComment] = await Promise.all([
    prisma.request.findFirst({ where: { emailThreadId: effectiveMessageId } }),
    prisma.comment.findUnique({ where: { externalMessageId: effectiveMessageId } }),
  ]);
  if (existingRootTicket || existingComment) {
    return { skipped: 'duplicate-message' };
  }

  const ccList = (parsed.cc?.value || [])
    .map((v) => v.address?.toLowerCase())
    .filter((addr) => addr && addr !== emailConfig.email.toLowerCase() && addr !== fromEmail);
  const ccEmails = ccList.length > 0 ? ccList.join(', ') : null;

  const parsedName = resolveSenderName(fromName, fromEmail);
  let user = await prisma.user.findUnique({ where: { email: fromEmail } });

  if (!user) {
    if (!emailConfig.allowUnregistered) return { skipped: 'unregistered-sender' };

    const baseUsername = fromEmail.split('@')[0].replace(/[^a-z0-9_]/gi, '').toLowerCase() || 'guest';
    const uniqueUsername = `${baseUsername}_${Date.now().toString().slice(-5)}`;
    const randomPass = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);

    user = await prisma.user.create({
      data: {
        username: uniqueUsername,
        firstName: parsedName.firstName,
        lastName: parsedName.lastName,
        email: fromEmail,
        password: randomPass,
        role: 'User',
        status: 'Active',
        accountSource: 'EMAIL_CONTACT',
        propertyId: emailConfig.propertyId || null,
      },
    });
  } else {
    // Auto-fix previously created guest users saved with a generic mail-client name
    const storedFullName = [user.firstName, user.lastName].filter(Boolean).join(' ').trim().toLowerCase();
    if (GENERIC_SENDER_NAMES.has(storedFullName) || storedFullName.includes('microsoft outlook')) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          firstName: parsedName.firstName,
          lastName: parsedName.lastName,
        },
      });
    }
  }

  const displaySender = [user.firstName, user.lastName].filter(Boolean).join(' ') || fromEmail;

  // Filter out Outlook/Gmail signature icons, tracking pixels, and metadata junk before saving to disk
  const validAttachments = filterValidAttachments(parsed.attachments || [], parsed.html || '');
  const savedAttachments = saveAttachmentsToDisk(validAttachments);
  const primaryFile = savedAttachments[0] || null;

  let existingTicket = null;
  const refIds = [
    parsed.inReplyTo,
    ...(Array.isArray(parsed.references) ? parsed.references : parsed.references ? [parsed.references] : []),
  ].filter(Boolean);

  if (refIds.length > 0) {
    existingTicket = await prisma.request.findFirst({
      where: {
        OR: [
          { emailThreadId: { in: refIds } },
          { comments: { some: { externalMessageId: { in: refIds } } } },
        ],
      },
    });
  }

  if (!existingTicket) {
    const token = extractTicketNum(subject);
    if (token) {
      existingTicket = await prisma.request.findUnique({ where: { ticketNum: token } });
    }
  }

  if (existingTicket) {
    const comment = await prisma.comment.create({
      data: {
        message: cleanBody,
        fileUrl: primaryFile?.fileUrl || null,
        fileName: primaryFile?.fileName || null,
        requestId: existingTicket.id,
        userId: user.id,
        sourceChannel: 'EMAIL',
        externalMessageId: effectiveMessageId,
        isInternalNote: false,
      },
    });

    for (let i = 1; i < savedAttachments.length; i++) {
      await prisma.comment.create({
        data: {
          message: `Attached file: ${savedAttachments[i].fileName}`,
          fileUrl: savedAttachments[i].fileUrl,
          fileName: savedAttachments[i].fileName,
          requestId: existingTicket.id,
          userId: user.id,
          sourceChannel: 'EMAIL',
          isInternalNote: false,
        },
      });
    }

    if (existingTicket.status === 'Resolved') {
      await prisma.request.update({
        where: { id: existingTicket.id },
        data: { status: 'Open' },
      });
    }

    await notifyPropertyAdmins(
      prisma,
      existingTicket.propertyId || emailConfig.propertyId,
      `Email Reply on ${existingTicket.ticketNum}`,
      `${displaySender}: ${cleanBody.slice(0, 120)}`,
      user.id
    );

    return { action: 'comment_added', ticketNum: existingTicket.ticketNum, commentId: comment.id };
  }

  const { category, priority } = analyzeEmailContent(subject, cleanBody);
  const property = emailConfig.propertyId
    ? await prisma.property.findUnique({ where: { id: emailConfig.propertyId } })
    : null;
  const ticketNum = await generateTicketNum(prisma, property);

  let connectTags;
  if (ccList.length > 0) {
    const matchedCcUsers = await prisma.user.findMany({
      where: { email: { in: ccList }, status: 'Active' },
      select: { id: true },
    });
    if (matchedCcUsers.length > 0) {
      connectTags = { connect: matchedCcUsers.map((u) => ({ id: u.id })) };
    }
  }

  const newTicket = await prisma.request.create({
    data: {
      ticketNum,
      title: subject.slice(0, 150),
      description: cleanBody.slice(0, 4000),
      category,
      priority,
      status: 'Open',
      userId: user.id,
      propertyId: emailConfig.propertyId || user.propertyId || null,
      sourceChannel: 'EMAIL',
      emailThreadId: effectiveMessageId,
      externalSenderEmail: fromEmail,
      ccEmails,
      ...(connectTags ? { taggedUsers: connectTags } : {}),
    },
  });

  try {
    for (const att of savedAttachments) {
      await prisma.comment.create({
        data: {
          message: `Attached via email: ${att.fileName}`,
          fileUrl: att.fileUrl,
          fileName: att.fileName,
          requestId: newTicket.id,
          userId: user.id,
          sourceChannel: 'EMAIL',
          isInternalNote: false,
        },
      });
    }

    await notifyPropertyAdmins(
      prisma,
      newTicket.propertyId,
      `New Email Ticket: ${newTicket.ticketNum}`,
      `${subject.slice(0, 100)} (from ${displaySender})`,
      user.id
    );
  } catch (postErr) {
    console.error('[Email Post-Create Warning]:', postErr.message);
  }

  sendTicketCreatedEmail(prisma, newTicket.id);

  return { action: 'ticket_created', ticketNum: newTicket.ticketNum, requestId: newTicket.id };
}

// ==========================================
// IMAP BASELINE & POLLING MANAGER
// ==========================================

// Fast-forwards the mailbox baseline to the current highest UID so existing inbox emails are never imported
async function initializeMailboxBaseline(prisma, configId) {
  const config = await prisma.emailConfig.findUnique({ where: { id: configId } });
  if (!config || config.type !== 'IMAP' || !config.imapHost || !config.imapPassword) return null;

  const password = getCleanPassword(config.imapPassword);
  if (!password) return null;

  const client = new ImapFlow({
    host: config.imapHost,
    port: Number(config.imapPort) || 993,
    secure: Boolean(config.imapTls),
    auth: { user: config.imapUser || config.email, pass: password },
    logger: false,
  });

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    let lastUid = 0;
    try {
      const uidNext = Number(client.mailbox?.uidNext || 1);
      lastUid = Math.max(0, uidNext - 1);
    } finally {
      lock.release();
    }
    await client.logout();

    const now = new Date();
    await prisma.emailConfig.update({
      where: { id: config.id },
      data: {
        lastSyncedUid: lastUid,
        syncFromDate: now,
        lastSyncAt: now,
        lastError: null,
      },
    });
    console.log(`[IMAP Baseline] ${config.email}: skipped existing emails up to UID ${lastUid}`);
    return { lastSyncedUid: lastUid, syncFromDate: now };
  } catch (err) {
    console.error(`[IMAP Baseline Error] ${config.email}:`, formatMailError(err));
    try { await client.close(); } catch (_) {}
    return null;
  }
}

async function syncMailbox(prisma, config) {
  if (config.type !== 'IMAP' || !config.imapHost || !config.imapPassword) return { synced: 0 };
  if (syncingIds.has(config.id)) return { skipped: 'already-syncing' };

  syncingIds.add(config.id);
  const password = getCleanPassword(config.imapPassword);
  if (!password) {
    syncingIds.delete(config.id);
    const msg = 'Unable to decrypt IMAP password. Edit this mailbox and re-enter the App Password.';
    await prisma.emailConfig.update({ where: { id: config.id }, data: { lastError: msg } });
    return { error: msg };
  }

  const client = new ImapFlow({
    host: config.imapHost,
    port: Number(config.imapPort) || 993,
    secure: Boolean(config.imapTls),
    auth: { user: config.imapUser || config.email, pass: password },
    logger: false,
  });

  let processedCount = 0;
  let createdCount = 0;
  let replyCount = 0;
  const skippedReasons = [];

  try {
    await client.connect();
    const lock = await client.getMailboxLock('INBOX');
    let highestUid = typeof config.lastSyncedUid === 'number' ? config.lastSyncedUid : 0;

    try {
      // If mailbox has never established a UID baseline, capture it now and skip historical emails
      if (config.lastSyncedUid === null || config.lastSyncedUid === undefined) {
        const uidNext = Number(client.mailbox?.uidNext || 1);
        highestUid = Math.max(0, uidNext - 1);
        console.log(`[IMAP Baseline] ${config.email}: initialized baseline at UID ${highestUid}`);
      } else {
        // Subtract 24h from syncFromDate for IMAP's date-only SINCE search, then enforce exact timestamp in JS
        const sinceDate = config.syncFromDate
          ? new Date(new Date(config.syncFromDate).getTime() - 24 * 60 * 60 * 1000)
          : undefined;
        const searchQuery = sinceDate ? { seen: false, since: sinceDate } : { seen: false };

        const uids = await client.search(searchQuery, { uid: true });
        const minUid = typeof config.lastSyncedUid === 'number' ? config.lastSyncedUid : 0;
        const uidList = (uids ? Array.from(uids) : []).filter((uid) => uid > minUid);

        console.log(`[IMAP Sync] ${config.email}: found ${uidList.length} new unread email(s) after UID ${minUid}`);

        if (uidList.length > 0) {
          const fetchedMessages = [];
          for await (const msg of client.fetch(uidList, { source: true, uid: true }, { uid: true })) {
            if (msg?.source) {
              fetchedMessages.push({ uid: msg.uid, source: msg.source });
            }
          }

          for (const item of fetchedMessages) {
            if (item.uid > highestUid) highestUid = item.uid;
            const parsed = await simpleParser(item.source);
            const outcome = await processInboundEmail(prisma, parsed, config);
            console.log(`[IMAP Sync] ${config.email} UID ${item.uid}:`, outcome);

            // Leave historical/older-than-cutoff emails untouched (unread) in Gmail; mark processed ones Read
            if (outcome?.skipped !== 'older-than-cutoff') {
              try {
                await client.messageFlagsAdd([item.uid], ['\\Seen'], { uid: true });
              } catch (flagErr) {
                console.error(`[IMAP Flag Error] ${config.email} UID ${item.uid}:`, formatMailError(flagErr));
              }
            }

            processedCount++;
            if (outcome?.action === 'ticket_created') createdCount++;
            else if (outcome?.action === 'comment_added') replyCount++;
            else if (outcome?.skipped) skippedReasons.push(outcome.skipped);
          }
        }
      }
    } finally {
      lock.release();
    }
    await client.logout();

    await prisma.emailConfig.update({
      where: { id: config.id },
      data: {
        lastSyncedUid: highestUid,
        lastSyncAt: new Date(),
        lastError: null,
      },
    });

    return {
      synced: processedCount,
      created: createdCount,
      replies: replyCount,
      skipped: skippedReasons,
    };
  } catch (err) {
    const detailedErr = formatMailError(err);
    console.error(`[IMAP Sync Error] ${config.email}:`, detailedErr);
    await prisma.emailConfig.update({
      where: { id: config.id },
      data: { lastError: detailedErr.slice(0, 250) },
    });
    try { await client.close(); } catch (_) {}
    return { error: detailedErr };
  } finally {
    syncingIds.delete(config.id);
  }
}

async function pollAllMailboxes(prisma) {
  try {
    const configs = await prisma.emailConfig.findMany({
      where: { isActive: true, type: 'IMAP' },
      include: { property: true },
    });
    for (const conf of configs) {
      await syncMailbox(prisma, conf);
    }
  } catch (err) {
    console.error('[Email Poller] Cycle error:', err.message);
  }
}

function startEmailPolling(prisma) {
  if (pollTimer) clearInterval(pollTimer);
  setTimeout(() => pollAllMailboxes(prisma), 10000);
  pollTimer = setInterval(() => pollAllMailboxes(prisma), POLL_INTERVAL_MS);
  console.log('[Email Engine] Multi-hotel IMAP poller started (60s interval)');
}

// ==========================================
// TEST CONNECTION (IMAP + SMTP)
// ==========================================

async function testEmailConfig(prisma, configId, testRecipientEmail) {
  const config = await prisma.emailConfig.findUnique({ where: { id: configId }, include: { property: true } });
  if (!config) throw new Error('Email configuration not found');

  const results = { imap: 'Skipped (Webhook mode)', smtp: 'Not tested' };

  try {
    if (config.type === 'IMAP') {
      const password = getCleanPassword(config.imapPassword);
      if (!password) {
        throw new Error('Unable to decrypt IMAP password. Edit this mailbox and re-enter the App Password.');
      }

      const client = new ImapFlow({
        host: config.imapHost,
        port: Number(config.imapPort) || 993,
        secure: Boolean(config.imapTls),
        auth: { user: config.imapUser || config.email, pass: password },
        logger: false,
      });
      await client.connect();
      const lock = await client.getMailboxLock('INBOX');
      lock.release();
      await client.logout();
      results.imap = 'Connected successfully';
    }

    const transporter = buildTransporter(config);
    await transporter.verify();
    if (testRecipientEmail) {
      await transporter.sendMail({
        from: `"${config.displayName}" <${config.email}>`,
        to: testRecipientEmail,
        subject: `[Test] Mailbox Verified — ${config.property?.name || 'Corporate HQ'}`,
        html: `<p>Your incoming and outgoing mailbox (<strong>${config.email}</strong>) is connected and ready to create and reply to IT tickets.</p>`,
      });
    }
    results.smtp = `Verified & test mail sent to ${testRecipientEmail}`;

    await prisma.emailConfig.update({
      where: { id: config.id },
      data: { lastError: null, lastSyncAt: new Date() },
    });

    return results;
  } catch (err) {
    const detailedErr = formatMailError(err);
    await prisma.emailConfig.update({
      where: { id: config.id },
      data: { lastError: detailedErr.slice(0, 250) },
    });
    throw new Error(detailedErr);
  }
}

module.exports = {
  startEmailPolling,
  initializeMailboxBaseline,
  syncMailbox,
  processInboundEmail,
  sendTicketCreatedEmail,
  sendTicketReplyEmail,
  sendTicketStatusEmail,
  testEmailConfig,
};