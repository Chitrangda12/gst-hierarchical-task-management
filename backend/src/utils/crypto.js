const crypto = require('crypto');
const randomToken = (bytes = 32) => crypto.randomBytes(bytes).toString('hex');
const sha256 = (v) => crypto.createHash('sha256').update(v).digest('hex');
module.exports = { randomToken, sha256 };
