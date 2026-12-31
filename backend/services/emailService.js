import { BrevoClient } from '@getbrevo/brevo';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const TEMPLATES_DIR = path.resolve(__dirname, '../templates');

// In-memory record of email dispatch attempts for auditing & diagnostics (bounded at 500 entries)
const sentEmailsLog = [];

let brevoClient = null;
let cachedApiKey = null;

function resolveApiKey() {
  return String(process.env.BREVO_API_KEY || process.env.brevo_key || '').trim();
}

function getBrevoClient() {
  const apiKey = resolveApiKey();
  if (!apiKey) {
    return null;
  }
  if (!brevoClient || cachedApiKey !== apiKey) {
    brevoClient = new BrevoClient({ apiKey });
    cachedApiKey = apiKey;
  }
  return brevoClient;
}

function recordEmailAttempt(entry) {
  if (sentEmailsLog.length >= 500) {
    sentEmailsLog.shift();
  }
  sentEmailsLog.push(entry);
}

function delayMs(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractBrevoErrorInfo(err) {
  const statusCode =
    err?.statusCode ||
    err?.status ||
    err?.response?.statusCode ||
    err?.response?.status ||
    null;
  const rawBody =
    typeof err?.body === 'string'
      ? err.body
      : err?.body
      ? JSON.stringify(err.body)
      : err?.message || 'Unknown Brevo error';
  const ipUnauthorized =
    statusCode === 401 &&
    /unrecognised ip|authorised_ips|authorized_ips|unauthorized/i.test(rawBody);

  const isTransient =
    statusCode === 429 ||
    (Number(statusCode) >= 500 && Number(statusCode) < 600) ||
    /ECONNRESET|ETIMEDOUT|ENOTFOUND|network|fetch failed/i.test(rawBody);

  return { statusCode, rawBody, ipUnauthorized, isTransient };
}

/**
 * Escapes special HTML characters to prevent XSS / injection in email templates
 */
export function escapeHtml(val) {
  if (val === null || val === undefined) return '';
  return String(val)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Validates email format strictly
 */
export function isValidEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  return emailRegex.test(email.trim());
}

/**
 * Reads and renders an HTML template with variable replacement & HTML escaping
 */
export function renderTemplate(templateName, data = {}) {
  const layoutPath = path.join(TEMPLATES_DIR, 'baseLayout.html');
  const templatePath = path.join(TEMPLATES_DIR, templateName);

  let layoutHtml = '';
  let bodyHtml = '';

  try {
    layoutHtml = fs.readFileSync(layoutPath, 'utf8');
  } catch {
    layoutHtml = '<html><body>{{{bodyContent}}}</body></html>';
  }

  try {
    bodyHtml = fs.readFileSync(templatePath, 'utf8');
  } catch {
    bodyHtml = `<p>${escapeHtml(data.message || '')}</p>`;
  }

  for (const [key, value] of Object.entries(data)) {
    const sectionRegex = new RegExp(`{{#${key}}}([\\s\\S]*?){{/${key}}}`, 'g');
    if (value) {
      bodyHtml = bodyHtml.replace(sectionRegex, '$1');
    } else {
      bodyHtml = bodyHtml.replace(sectionRegex, '');
    }
  }
  bodyHtml = bodyHtml.replace(/{{#[a-zA-Z0-9_]+}}[\s\S]*?{{\/[a-zA-Z0-9_]+}}/g, '');

  for (const [key, value] of Object.entries(data)) {
    const varRegex = new RegExp(`{{${key}}}`, 'g');
    bodyHtml = bodyHtml.replace(varRegex, value !== undefined && value !== null ? escapeHtml(value) : '');
  }

  let finalHtml = layoutHtml.replace('{{{bodyContent}}}', bodyHtml);
  finalHtml = finalHtml.replace(/{{title}}/g, escapeHtml(data.title || 'AgriRent Notification'));

  return finalHtml;
}

/**
 * Safe live diagnostics for Brevo API authentication & verified senders.
 * Never exposes API keys.
 */
export async function verifyBrevoConnection() {
  const apiKey = resolveApiKey();
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'support@agrirent.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'AgriRent';

  if (!apiKey) {
    return {
      configured: false,
      apiAuthenticated: false,
      ipBlocked: false,
      senderEmail,
      senderName,
      verifiedSenders: [],
      error: 'BREVO_API_KEY is not configured'
    };
  }

  try {
    const accRes = await fetch('https://api.brevo.com/v3/account', {
      headers: { 'api-key': apiKey, accept: 'application/json' }
    });
    const accText = await accRes.text();
    let accJson = {};
    try {
      accJson = JSON.parse(accText);
    } catch {
      accJson = { message: accText };
    }

    if (!accRes.ok) {
      const ipBlocked =
        accRes.status === 401 &&
        /unrecognised ip|authorised_ips|authorized_ips|unauthorized/i.test(accText);
      return {
        configured: true,
        apiAuthenticated: false,
        statusCode: accRes.status,
        ipBlocked,
        senderEmail,
        senderName,
        verifiedSenders: [],
        error: accJson.message || `Brevo HTTP ${accRes.status}`
      };
    }

    let verifiedSenders = [];
    try {
      const sndRes = await fetch('https://api.brevo.com/v3/senders', {
        headers: { 'api-key': apiKey, accept: 'application/json' }
      });
      if (sndRes.ok) {
        const sndJson = await sndRes.json();
        verifiedSenders = (sndJson?.senders || [])
          .filter((s) => s.active)
          .map((s) => s.email);
      }
    } catch {
      // ignore sender list failure if account authenticated
    }

    return {
      configured: true,
      apiAuthenticated: true,
      statusCode: 200,
      ipBlocked: false,
      senderEmail,
      senderName,
      senderVerified: verifiedSenders.includes(senderEmail.toLowerCase()),
      verifiedSenders
    };
  } catch (err) {
    return {
      configured: true,
      apiAuthenticated: false,
      ipBlocked: false,
      senderEmail,
      senderName,
      verifiedSenders: [],
      error: err.message
    };
  }
}

/**
 * Primary dispatch function for Brevo Transactional Email
 * - Non-blocking: never crashes business workflows on email failure
 * - Retries transient network / 429 / 5xx errors with short backoff
 * - Never marks failed deliveries as sent
 */
export async function sendEmail({
  to,
  toName = 'User',
  subject,
  template,
  templateData = {},
  htmlContent,
  textContent
}) {
  if (!to || !isValidEmail(to)) {
    console.warn(`[Brevo Email Warning] Invalid recipient email address: "${to}". Skipping dispatch.`);
    return { success: false, status: 'SKIPPED_INVALID', reason: 'INVALID_EMAIL' };
  }

  let finalHtml = htmlContent;
  if (!finalHtml && template) {
    try {
      finalHtml = renderTemplate(template, { recipientName: toName, ...templateData });
    } catch (tplErr) {
      console.error(`[Brevo Email Warning] Template rendering failed for ${template}:`, tplErr.message);
      finalHtml = `<p>${escapeHtml(templateData.message || subject)}</p>`;
    }
  }

  const normalizedTo = to.trim().toLowerCase();
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'support@agrirent.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'AgriRent';

  const client = getBrevoClient();
  if (!client) {
    recordEmailAttempt({
      to: normalizedTo,
      toName,
      subject,
      template,
      status: 'MOCKED',
      timestamp: new Date().toISOString()
    });
    console.log(`[Brevo Email DevLog] BREVO_API_KEY not set. Logged email preview: "${subject}" -> ${normalizedTo}`);
    return { success: true, mock: true, status: 'MOCKED', recipient: normalizedTo, subject };
  }

  const maxAttempts = 3;
  let lastInfo = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await client.transactionalEmails.sendTransacEmail({
        sender: { email: senderEmail, name: senderName },
        to: [{ email: normalizedTo, name: toName || 'AgriRent User' }],
        subject,
        htmlContent: finalHtml,
        ...(textContent ? { textContent } : {})
      });

      const messageId = response?.messageId || 'accepted';
      recordEmailAttempt({
        to: normalizedTo,
        toName,
        subject,
        template,
        status: 'SENT',
        messageId,
        attempts: attempt,
        timestamp: new Date().toISOString()
      });

      return {
        success: true,
        status: 'SENT',
        messageId,
        recipient: normalizedTo,
        attempts: attempt
      };
    } catch (err) {
      lastInfo = extractBrevoErrorInfo(err);
      if (!lastInfo.isTransient || attempt === maxAttempts) {
        break;
      }
      await delayMs(400 * attempt);
    }
  }

  if (lastInfo?.ipUnauthorized) {
    console.error(
      `[Brevo Email Error 401] Server outbound IP is not authorized in Brevo (Security -> Authorised IPs). Failed "${subject}" -> ${normalizedTo}`
    );
  } else {
    console.error(
      `[Brevo Email Error] Failed sending "${subject}" to ${normalizedTo}: HTTP ${lastInfo?.statusCode || 'ERR'} - ${lastInfo?.rawBody || 'Unknown error'}`
    );
  }

  recordEmailAttempt({
    to: normalizedTo,
    toName,
    subject,
    template,
    status: 'FAILED',
    statusCode: lastInfo?.statusCode || null,
    ipUnauthorized: Boolean(lastInfo?.ipUnauthorized),
    error: lastInfo?.rawBody || 'Delivery failed',
    timestamp: new Date().toISOString()
  });

  return {
    success: false,
    status: 'FAILED',
    statusCode: lastInfo?.statusCode || null,
    ipUnauthorized: Boolean(lastInfo?.ipUnauthorized),
    error: lastInfo?.rawBody || 'Delivery failed',
    recipient: normalizedTo
  };
}

export function getSentEmails() {
  return [...sentEmailsLog];
}

export function clearSentEmails() {
  sentEmailsLog.length = 0;
}

export function getLastEmailFor(email) {
  if (!email) return null;
  const normalized = email.trim().toLowerCase();
  for (let i = sentEmailsLog.length - 1; i >= 0; i -= 1) {
    if (sentEmailsLog[i].to === normalized) {
      return sentEmailsLog[i];
    }
  }
  return null;
}

export default {
  sendEmail,
  renderTemplate,
  isValidEmail,
  escapeHtml,
  verifyBrevoConnection,
  getSentEmails,
  clearSentEmails,
  getLastEmailFor
};
