const nodemailer = require('nodemailer');

function getTransportConfig() {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!host || !user || !pass) return null;
  const port = Number(process.env.SMTP_PORT || 587);
  return {
    host,
    port,
    secure: process.env.SMTP_SECURE ? process.env.SMTP_SECURE === 'true' : port === 465,
    auth: { user, pass },
  };
}

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

exports.isConfigured = () => Boolean(getTransportConfig() && process.env.SMTP_FROM);

exports.sendStaffInvite = async ({ to, name, inviteUrl }) => {
  const config = getTransportConfig();
  if (!config || !process.env.SMTP_FROM) throw new Error('Staff invitation email is not configured');
  const transporter = nodemailer.createTransport(config);
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(inviteUrl);
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: 'Invitation to become an AGACIRO stock manager',
    text: `Hello ${name},\n\nThe AGACIRO super admin invited you to become a stock manager. To accept, verify your current account password and set a new password using this one-time link (expires in 24 hours):\n\n${inviteUrl}\n\nIf you were not expecting this invitation, ignore this message.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a"><h2>Stock manager invitation</h2><p>Hello ${safeName},</p><p>The AGACIRO super admin invited you to become a stock manager.</p><p>Accept the invitation by verifying your current account password and choosing a new password. This one-time link expires in 24 hours.</p><p><a href="${safeUrl}" style="display:inline-block;background:#047857;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Accept invitation</a></p><p style="font-size:13px;color:#64748b">If you were not expecting this invitation, ignore this message.</p></div>`,
  });
};

exports.sendPasswordReset = async ({ to, name, resetUrl }) => {
  const config = getTransportConfig();
  if (!config || !process.env.SMTP_FROM) throw new Error('Password reset email is not configured');
  const transporter = nodemailer.createTransport(config);
  const safeName = escapeHtml(name);
  const safeUrl = escapeHtml(resetUrl);
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: 'Reset your AGACIRO account password',
    text: `Hello ${name},\n\nWe received a request to reset your AGACIRO account password. Use this one-time link within 30 minutes:\n\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#0f172a"><h2>Reset your password</h2><p>Hello ${safeName},</p><p>We received a request to reset your AGACIRO account password.</p><p><a href="${safeUrl}" style="display:inline-block;background:#047857;color:white;padding:12px 18px;border-radius:8px;text-decoration:none;font-weight:bold">Choose a new password</a></p><p>This one-time link expires in 30 minutes. If you did not request this, ignore this email.</p></div>`,
  });
};

exports.sendOrderSubmitted = async ({ to, name, order }) => {
  const config = getTransportConfig();
  if (!config || !process.env.SMTP_FROM) throw new Error('Order email is not configured');
  const transporter = nodemailer.createTransport(config);
  const orderNumber = String(order._id).slice(-8).toUpperCase();
  const safeName = escapeHtml(name);
  const safeItems = order.orderItems.map(item => `<li style="padding:8px 0;border-bottom:1px solid #e2e8f0">${escapeHtml(item.name)} × ${item.quantity} <span style="float:right">${new Intl.NumberFormat('en-RW').format(item.price * item.quantity)} RWF</span></li>`).join('');
  const itemText = order.orderItems.map(item => `- ${item.name} x ${item.quantity}: ${new Intl.NumberFormat('en-RW').format(item.price * item.quantity)} RWF`).join('\n');
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: `AGACIRO order received · #${orderNumber}`,
    text: `Hello ${name},\n\nWe received your order #${orderNumber}. It is waiting for approval by the shop team. Stock will be checked when the order is approved.\n\n${itemText}\n\nTotal: ${new Intl.NumberFormat('en-RW').format(order.totalPrice)} RWF\n\nThank you,\nAGACIRO Ventures`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><div style="background:#065f46;padding:22px 26px;color:white;border-radius:14px 14px 0 0"><p style="margin:0;font-size:12px;letter-spacing:2px">AGACIRO VENTURES</p><h1 style="margin:10px 0 0;font-size:23px">Order received</h1></div><div style="padding:24px;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 14px 14px"><p>Hello ${safeName},</p><p>We received order <strong>#${orderNumber}</strong>. It is waiting for approval by the shop team. Stock will be checked when the order is approved.</p><ul style="list-style:none;padding:0;margin:20px 0">${safeItems}</ul><p style="padding-top:12px;border-top:1px solid #e2e8f0;font-size:18px"><strong>Total: ${new Intl.NumberFormat('en-RW').format(order.totalPrice)} RWF</strong></p><p style="color:#64748b;font-size:13px">Thank you for shopping with AGACIRO Ventures.</p></div></div>`,
  });
};

exports.sendOrderApproved = async ({ to, name, order }) => {
  const config = getTransportConfig();
  if (!config || !process.env.SMTP_FROM) throw new Error('Order email is not configured');
  const transporter = nodemailer.createTransport(config);
  const orderNumber = String(order._id).slice(-8).toUpperCase();
  const safeName = escapeHtml(name);
  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: `AGACIRO order approved · #${orderNumber}`,
    text: `Hello ${name},\n\nYour order #${orderNumber} has been approved by the shop and is now being prepared.\n\nTotal: ${new Intl.NumberFormat('en-RW').format(order.totalPrice)} RWF\nDelivery address: ${order.address}\n\nThe shop will contact you about delivery and payment.\n\nAGACIRO Ventures`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><div style="background:#065f46;padding:22px 26px;color:white;border-radius:14px 14px 0 0"><p style="margin:0;font-size:12px;letter-spacing:2px">AGACIRO VENTURES</p><h1 style="margin:10px 0 0;font-size:23px">Your order is approved</h1></div><div style="padding:24px;border:1px solid #e2e8f0;border-top:0;border-radius:0 0 14px 14px"><p>Hello ${safeName},</p><p>Your order <strong>#${orderNumber}</strong> has been approved by the shop and is now being prepared.</p><p style="font-size:18px"><strong>Total: ${new Intl.NumberFormat('en-RW').format(order.totalPrice)} RWF</strong></p><p><strong>Delivery address</strong><br>${escapeHtml(order.address)}</p><p style="color:#64748b;font-size:13px">The shop will contact you about delivery and payment.</p></div></div>`,
  });
};
