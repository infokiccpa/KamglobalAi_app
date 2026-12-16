const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const TYPES = { '.pdf': 'application/pdf', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };

// Single-file upload into a private folder under a name nobody can guess.
const privateUpload = (dir, prefix) => multer({
    storage: multer.diskStorage({
        destination: (_req, _file, cb) => cb(null, dir),
        filename: (_req, file, cb) => cb(null, `${prefix}-${Date.now()}-${crypto.randomBytes(12).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_req, file, cb) => {
        const ok = TYPES[path.extname(file.originalname).toLowerCase()] === file.mimetype;
        cb(ok ? null : new Error('Only PDF, JPG and PNG files are allowed'), ok);
    },
});

module.exports = { privateUpload };
