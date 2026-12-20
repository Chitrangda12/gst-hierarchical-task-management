const nodemailer = require('nodemailer');
const env = require('../config/env');

let transport = null;
if (env.smtp.host) {
  transport = nodemailer.createTransport({
    host: env.smtp.host, port: env.smtp.port, secure: env.smtp.port === 465,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  });
}

/** Returns true when an email was really sent. Without SMTP the link is only logged outside production. */
async function sendMail({ to, subject, text }) {
  if (transport) {
    await transport.sendMail({ from: env.smtp.from, to, subject, text });
    return true;
  }
  if (!env.isProd && !env.isTest) console.log(`\n[mail disabled – SMTP not configured]\nTo: ${to}\nSubject: ${subject}\n${text}\n`);
  return false;
}
module.exports = { sendMail };
