const nodemailer = require('nodemailer');

let transport;

// Gmail, using an app password rather than the account's own
async function sendMail({ to, subject, text }) {
    const { SMTP_USER: user, SMTP_PASS: pass } = process.env;
    if (!user || !pass) {
        // The text can hold a working reset link, so it is never logged in production
        console.log(`Email is not set up (SMTP_USER, SMTP_PASS). Not sent: ${subject}`);
        if (process.env.NODE_ENV !== 'production') console.log(text);
        return;
    }
    transport ??= nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass } });
    await transport.sendMail({ from: `SyncSpace <${user}>`, to, subject, text });
}

module.exports = { sendMail };
