import nodemailer from 'nodemailer';

const TYPE_LABELS = {
  jewelry_order: 'Beställning (smycke)',
  custom_request: 'Unik beställning',
  art_inquiry: 'Konstförfrågan',
  contact: 'Allmän kontakt',
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function isMailerConfigured() {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

export function getMailerStatus() {
  const host = (process.env.SMTP_HOST || '').trim();
  const user = (process.env.SMTP_USER || '').trim();
  const from = (process.env.SMTP_FROM || user).trim();
  return {
    configured: isMailerConfigured(),
    host: host || null,
    from: from || null,
  };
}

function createTransporter() {
  const port = Number(process.env.SMTP_PORT || 587);
  const secure =
    process.env.SMTP_SECURE !== undefined
      ? process.env.SMTP_SECURE === 'true'
      : port === 465;

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST.trim(),
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER.trim(),
      pass: process.env.SMTP_PASS.trim(),
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
  });
}

function getFromAddress() {
  return (process.env.SMTP_FROM || `Anna-Lea <${process.env.SMTP_USER}>`).trim();
}

function getAdminUrl() {
  const base = (process.env.FRONTEND_URL || 'https://anna-lea.minaloggar.se').replace(/\/$/, '');
  return `${base}/admin`;
}

export async function sendInquiryNotification(inquiry, recipients = []) {
  const cleanRecipients = Array.isArray(recipients)
    ? recipients.map((e) => String(e).trim()).filter(Boolean)
    : [];

  if (!cleanRecipients.length || !isMailerConfigured()) {
    return { sent: false, reason: !cleanRecipients.length ? 'no_recipients' : 'not_configured' };
  }

  const typeLabel = TYPE_LABELS[inquiry.inquiry_type] || 'Ny förfrågan';
  const subjectItem = inquiry.item_title ? ` – ${inquiry.item_title}` : '';
  const subject = `[Anna-Lea] ${typeLabel}${subjectItem}`;
  const adminUrl = getAdminUrl();

  const textLines = [
    `Ny inkommen förfrågan på anna-lea.com`,
    ``,
    `Typ: ${typeLabel}`,
    inquiry.item_title ? `Objekt: ${inquiry.item_title}` : null,
    inquiry.variant_choice ? `Utförande: ${inquiry.variant_choice}` : null,
    `Namn: ${inquiry.customer_name}`,
    `E-post: ${inquiry.customer_email}`,
    inquiry.customer_phone ? `Telefon: ${inquiry.customer_phone}` : null,
    ``,
    `Meddelande:`,
    inquiry.message || '(Inget meddelande angivet)',
    ``,
    `Hantera ärendet i admin: ${adminUrl}`,
  ].filter((line) => line !== null);

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #2f2e2e; max-width: 580px; margin: 0 auto; padding: 24px; background: #faf9f7; border: 1px solid #e7e5e4;">
      <p style="font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #78716c; margin: 0 0 8px;">Anna-Lea · Notifiering</p>
      <h2 style="font-weight: 400; margin: 0 0 20px; font-size: 20px; color: #1c1917;">${escapeHtml(typeLabel)}${inquiry.item_title ? ` – ${escapeHtml(inquiry.item_title)}` : ''}</h2>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px; background: #ffffff; border: 1px solid #e7e5e4;">
        <tr><td style="padding: 10px 14px; color: #78716c; width: 130px; border-bottom: 1px solid #f5f5f4;">Namn</td><td style="padding: 10px 14px; border-bottom: 1px solid #f5f5f4;"><strong>${escapeHtml(inquiry.customer_name)}</strong></td></tr>
        <tr><td style="padding: 10px 14px; color: #78716c; border-bottom: 1px solid #f5f5f4;">E-post</td><td style="padding: 10px 14px; border-bottom: 1px solid #f5f5f4;"><a href="mailto:${escapeHtml(inquiry.customer_email)}" style="color: #2f2e2e;">${escapeHtml(inquiry.customer_email)}</a></td></tr>
        ${inquiry.customer_phone ? `<tr><td style="padding: 10px 14px; color: #78716c; border-bottom: 1px solid #f5f5f4;">Telefon</td><td style="padding: 10px 14px; border-bottom: 1px solid #f5f5f4;">${escapeHtml(inquiry.customer_phone)}</td></tr>` : ''}
        ${inquiry.item_title ? `<tr><td style="padding: 10px 14px; color: #78716c; border-bottom: 1px solid #f5f5f4;">Objekt</td><td style="padding: 10px 14px; border-bottom: 1px solid #f5f5f4;">${escapeHtml(inquiry.item_title)}</td></tr>` : ''}
        ${inquiry.variant_choice ? `<tr><td style="padding: 10px 14px; color: #78716c; border-bottom: 1px solid #f5f5f4;">Utförande</td><td style="padding: 10px 14px; border-bottom: 1px solid #f5f5f4;">${escapeHtml(inquiry.variant_choice)}</td></tr>` : ''}
      </table>
      <div style="margin-top: 16px; padding: 14px; background: #ffffff; border: 1px solid #e7e5e4; font-size: 14px; line-height: 1.6; white-space: pre-line;">
        ${escapeHtml(inquiry.message || '(Inget meddelande angivet)')}
      </div>
      <p style="margin-top: 20px; font-size: 13px; color: #57534e;">
        Du kan svara direkt på detta mail för att nå kunden, eller öppna inkorgen i admin:
        <br />
        <a href="${escapeHtml(adminUrl)}" style="color: #1c1917;">${escapeHtml(adminUrl)}</a>
      </p>
    </div>
  `;

  const transporter = createTransporter();
  await transporter.sendMail({
    from: getFromAddress(),
    to: cleanRecipients.join(', '),
    replyTo: inquiry.customer_email,
    subject,
    text: textLines.join('\n'),
    html,
  });

  return { sent: true, count: cleanRecipients.length };
}

export async function sendTestNotification(recipients = []) {
  const cleanRecipients = Array.isArray(recipients)
    ? recipients.map((e) => String(e).trim()).filter(Boolean)
    : [];

  if (!isMailerConfigured()) {
    throw new Error('E-post (SMTP) är inte konfigurerat på servern ännu. Kontrollera SMTP_HOST, SMTP_USER och SMTP_PASS.');
  }
  if (!cleanRecipients.length) {
    throw new Error('Lägg till minst en mottagaradress innan du skickar ett testmail.');
  }

  const adminUrl = getAdminUrl();
  const transporter = createTransporter();

  await transporter.sendMail({
    from: getFromAddress(),
    to: cleanRecipients.join(', '),
    subject: '[Anna-Lea] Test av e-postnotifiering',
    text: `Hej!\n\nDetta är ett testmail från anna-lea.com.\nE-postnotifieringar för nya beställningar och frågor fungerar nu!\n\nAdmin: ${adminUrl}`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #2f2e2e; max-width: 520px; margin: 0 auto; padding: 24px; background: #faf9f7; border: 1px solid #e7e5e4;">
        <p style="font-size: 11px; letter-spacing: 0.2em; text-transform: uppercase; color: #78716c; margin: 0 0 8px;">Anna-Lea · Testmail</p>
        <h2 style="font-weight: 400; margin: 0 0 12px; font-size: 18px; color: #1c1917;">E-postnotifieringar fungerar!</h2>
        <p style="font-size: 14px; line-height: 1.6; color: #57534e; margin: 0 0 16px;">
          När en besökare skickar en beställning eller fråga på hemsidan kommer ett mail att skickas hit automatiskt.
        </p>
        <a href="${escapeHtml(adminUrl)}" style="display: inline-block; padding: 10px 18px; background: #1c1917; color: #ffffff; text-decoration: none; font-size: 12px; letter-spacing: 0.14em; text-transform: uppercase;">Öppna Admin</a>
      </div>
    `,
  });

  return { sent: true, count: cleanRecipients.length };
}
