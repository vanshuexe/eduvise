'use strict';

const nodemailer = require('nodemailer');
const config = require('./config');
const { typeLabel, fieldsFor } = require('./enquiry-types');

const configured = Boolean(config.smtp.host);
let transporter = null;
let warned = false;

function getTransporter() {
  if (!configured) {
    if (!warned) {
      console.info('[mail] SMTP is not configured; enquiries will be stored but not emailed.');
      warned = true;
    }
    return null;
  }
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.secure,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    });
  }
  return transporter;
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function detailsRows(enquiry) {
  return fieldsFor(enquiry.type)
    .map(([key, label]) => {
      const value = enquiry.payload[key];
      if (!value) return '';
      return `<tr>
        <td style="padding:8px 12px;border-bottom:1px solid #e7ecf3;color:#5d6b7e;font-size:13px;white-space:nowrap;vertical-align:top">${escapeHtml(label)}</td>
        <td style="padding:8px 12px;border-bottom:1px solid #e7ecf3;color:#14263f;font-size:14px">${escapeHtml(value).replace(/\n/g, '<br/>')}</td>
      </tr>`;
    })
    .join('');
}

function whenReceived(enquiry) {
  return new Date(enquiry.created_at || Date.now()).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

async function sendEnquiryNotification(enquiry) {
  const mailer = getTransporter();
  if (!mailer || !config.smtp.notifyTo) return false;

  const dashboardUrl = `${config.siteUrl}/admin/enquiries/${enquiry.id}`;
  const html = `
    <div style="font-family:Arial,sans-serif;background:#f3f6fb;padding:24px">
      <div style="max-width:640px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
        <div style="background:#081b3b;color:#fff;padding:22px 26px">
          <div style="color:#e7b65c;font-size:11px;letter-spacing:2px;font-weight:700">EDUVISE GLOBAL</div>
          <h1 style="margin:8px 0 0;font-size:22px">New ${escapeHtml(typeLabel(enquiry.type).toLowerCase())}</h1>
        </div>
        <div style="padding:22px 26px">
          <p style="margin:0 0 14px;color:#5d6b7e;font-size:13px">Received ${escapeHtml(whenReceived(enquiry))} IST · Reference #${enquiry.id}</p>
          <table style="width:100%;border-collapse:collapse">${detailsRows(enquiry)}</table>
          <p style="margin:22px 0 0">
            <a href="${dashboardUrl}" style="background:#e7b65c;color:#13243a;text-decoration:none;padding:12px 18px;border-radius:9px;font-weight:700;font-size:14px;display:inline-block">Open in dashboard</a>
          </p>
        </div>
      </div>
    </div>`;

  const text = [
    `New ${typeLabel(enquiry.type)} (#${enquiry.id})`,
    `Received: ${whenReceived(enquiry)} IST`,
    '',
    ...fieldsFor(enquiry.type)
      .filter(([key]) => enquiry.payload[key])
      .map(([key, label]) => `${label}: ${enquiry.payload[key]}`),
    '',
    `Dashboard: ${dashboardUrl}`,
  ].join('\n');

  await mailer.sendMail({
    from: config.smtp.from,
    to: config.smtp.notifyTo,
    replyTo: enquiry.email,
    subject: `[Eduvise enquiry #${enquiry.id}] ${enquiry.subject}`,
    text,
    html,
  });
  return true;
}

async function sendAcknowledgement(enquiry, whatsappUrl) {
  const mailer = getTransporter();
  if (!mailer || !config.smtp.autoReply) return false;

  const html = `
    <div style="font-family:Arial,sans-serif;background:#f3f6fb;padding:24px">
      <div style="max-width:600px;margin:auto;background:#fff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0">
        <div style="background:#081b3b;color:#fff;padding:24px 28px">
          <div style="color:#e7b65c;font-size:11px;letter-spacing:2px;font-weight:700">EDUVISE GLOBAL</div>
          <h1 style="margin:8px 0 0;font-size:23px">We have received your enquiry</h1>
        </div>
        <div style="padding:24px 28px;color:#33445c;line-height:1.7;font-size:14px">
          <p>Dear ${escapeHtml(enquiry.name)},</p>
          <p>Thank you for contacting Eduvise Global. Our team has received your ${escapeHtml(
            typeLabel(enquiry.type).toLowerCase(),
          )} and will get back to you on the contact details you provided.</p>
          <p style="color:#5d6b7e;font-size:13px">Reference: #${enquiry.id} · ${escapeHtml(whenReceived(enquiry))} IST</p>
          ${
            whatsappUrl
              ? `<p><a href="${whatsappUrl}" style="background:#20bf66;color:#fff;text-decoration:none;padding:11px 17px;border-radius:9px;font-weight:700;display:inline-block">Continue on WhatsApp</a></p>`
              : ''
          }
          <p>If you did not send this request, you can ignore this email.</p>
          <p style="margin-bottom:0">Eduvise Global · College &amp; Career Experts<br/>Jorhat, Assam · +91 9707612678 / +91 9394448338</p>
        </div>
      </div>
    </div>`;

  await mailer.sendMail({
    from: config.smtp.from,
    to: enquiry.email,
    replyTo: config.smtp.notifyTo,
    subject: `Eduvise Global — we received your enquiry (#${enquiry.id})`,
    text: `Dear ${enquiry.name},\n\nThank you for contacting Eduvise Global. We have received your ${typeLabel(
      enquiry.type,
    ).toLowerCase()} and will get back to you soon.\n\nReference: #${enquiry.id}\n\nEduvise Global, Jorhat, Assam\n+91 9707612678 / +91 9394448338`,
    html,
  });
  return true;
}

module.exports = { sendEnquiryNotification, sendAcknowledgement, configured };
