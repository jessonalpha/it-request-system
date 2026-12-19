const crypto = require('crypto');

const SECRET = process.env.EMAIL_ENCRYPTION_KEY || process.env.ENCRYPTION_KEY || 'easemytasks-default-secret-change-me';
const KEY = crypto.scryptSync(SECRET, 'easemytasks-email-salt', 32);

function encrypt(plainText) {
  if (!plainText) return null;
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', KEY, iv);
  const encrypted = Buffer.concat([cipher.update(String(plainText), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decrypt(payload) {
  if (!payload) return null;
  try {
    const parts = payload.split(':');
    if (parts.length !== 3) return payload; // Fallback if unencrypted legacy value
    const [ivHex, tagHex, dataHex] = parts;
    const decipher = crypto.createDecipheriv('aes-256-gcm', KEY, Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
    return decrypted.toString('utf8');
  } catch (err) {
    console.error('[Encryption] Failed to decrypt credential:', err.message);
    return null;
  }
}

module.exports = { encrypt, decrypt };