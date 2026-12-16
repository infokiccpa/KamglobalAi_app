/*
 * Encryption for bank and identity numbers. The key comes from DATA_KEY. It must be kept with the
 * database backups: without it the stored numbers cannot be read again.
 */
const crypto = require('crypto');

const key = () => {
    const secret = process.env.DATA_KEY || '';
    return secret.length >= 32 ? crypto.createHash('sha256').update(secret).digest() : null;
};

const ready = () => Boolean(key());

const encrypt = (plain) => {
    if (!plain) return '';
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key(), iv);
    const data = Buffer.concat([cipher.update(String(plain), 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64')).join('.');
};

const decrypt = (stored) => {
    if (!stored || !key()) return '';
    try {
        const [iv, tag, data] = String(stored).split('.').map((p) => Buffer.from(p, 'base64'));
        const decipher = crypto.createDecipheriv('aes-256-gcm', key(), iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(data), decipher.final()]).toString('utf8');
    } catch {
        return ''; // written with a different key
    }
};

module.exports = { ready, encrypt, decrypt };
