// Time-based one-time codes (RFC 6238), as used by Google Authenticator and similar apps.
const crypto = require('crypto');

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const STEP_SECONDS = 30;

const newSecret = () => Array.from(crypto.randomBytes(32), (b) => ALPHABET[b % 32]).join('');

const decode = (base32) => {
    const bits = [...base32].map((c) => ALPHABET.indexOf(c).toString(2).padStart(5, '0')).join('');
    return Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
};

const codeAt = (secret, step) => {
    const counter = Buffer.alloc(8);
    counter.writeBigUInt64BE(BigInt(step));
    const hash = crypto.createHmac('sha1', decode(secret)).update(counter).digest();
    const offset = hash[hash.length - 1] & 15;
    return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
};

// The time step a code belongs to, allowing one step of clock drift; null when it is wrong.
const match = (secret, code, now = Date.now()) => {
    if (!/^\d{6}$/.test(code)) return null;
    const current = Math.floor(now / 1000 / STEP_SECONDS);
    return [current - 1, current, current + 1].find((step) => crypto.timingSafeEqual(Buffer.from(codeAt(secret, step)), Buffer.from(code))) ?? null;
};

module.exports = { newSecret, codeAt, match, STEP_SECONDS };
