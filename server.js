require('dotenv').config();
const express = require('express');
const nodemailer = require('nodemailer');
const cors = require('cors');
const crypto = require('crypto');

const app = express();
app.use(cors());
app.use(express.json());

// In-memory OTP store (use Redis in production)
// Structure: { email: { otp, expiresAt, attempts, requestCount, rateLimitUntil } }
const otpStore = new Map();

// Gmail SMTP transporter
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,     // your Gmail address
    pass: process.env.GMAIL_APP_PASSWORD  // Gmail App Password (not regular password)
  }
});

// Generate secure 6-digit OTP
function generateOTP() {
  return crypto.randomInt(100000, 999999).toString();
}

// ─── ROUTE 1: Send OTP ───
app.post('/api/send-otp', async (req, res) => {
  const { email, role } = req.body;

  // Basic email validation on backend too
  const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
  if (!email || !emailRegex.test(email)) {
    return res.status(400).json({ success: false, message: 'Invalid email address' });
  }

  // Rate limit: max 3 OTP requests per email per 10 minutes
  const existing = otpStore.get(email);
  if (existing && existing.requestCount >= 3 && Date.now() < existing.rateLimitUntil) {
    const waitMins = Math.ceil((existing.rateLimitUntil - Date.now()) / 60000);
    return res.status(429).json({
      success: false,
      message: `Too many OTP requests. Try again in ${waitMins} minute(s).`
    });
  }

  const otp = generateOTP();
  const expiresAt = Date.now() + 60 * 1000; // OTP valid for 1 minute only
  const requestCount = (existing?.requestCount || 0) + 1;

  // Store OTP
  otpStore.set(email, {
    otp,
    expiresAt,
    attempts: 0,
    requestCount,
    rateLimitUntil: requestCount >= 3 ? Date.now() + 10 * 60 * 1000 : null
  });

  // Auto-delete OTP after 2 minutes
  setTimeout(() => otpStore.delete(email), 2 * 60 * 1000);

  // Email content
  const dashboardName = role === 'worker' ? 'Worker Dashboard' : 'Customer Dashboard';
  const mailOptions = {
    from: `"WorkerApp Security" <${process.env.GMAIL_USER}>`,
    to: email,
    subject: `Your OTP for ${dashboardName} Login`,
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; padding: 32px; background: #ffffff; border-radius: 12px; border: 1px solid #e5e7eb;">
        
        <div style="text-align: center; margin-bottom: 24px;">
          <div style="width: 60px; height: 60px; background: #FFF7ED; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 28px;">🔐</div>
        </div>

        <h2 style="text-align: center; color: #111827; margin: 0 0 8px;">Your Login OTP</h2>
        <p style="text-align: center; color: #6b7280; margin: 0 0 32px; font-size: 14px;">
          Use this OTP to sign in to your <strong>${dashboardName}</strong>
        </p>

        <div style="background: #FFF7ED; border: 2px dashed #F97316; border-radius: 12px; padding: 24px; text-align: center; margin-bottom: 24px;">
          <p style="margin: 0 0 8px; font-size: 13px; color: #9ca3af; text-transform: uppercase; letter-spacing: 1px;">Your OTP Code</p>
          <h1 style="margin: 0; font-size: 48px; font-weight: 800; color: #F97316; letter-spacing: 12px;">${otp}</h1>
        </div>

        <div style="background: #FEF2F2; border-radius: 8px; padding: 14px; margin-bottom: 24px;">
          <p style="margin: 0; font-size: 13px; color: #DC2626;">
            ⏱ This OTP expires in <strong>1 minute</strong>.<br/>
            ❌ Do NOT share this OTP with anyone.<br/>
            🔒 Our team will never ask for your OTP.
          </p>
        </div>

        <p style="text-align: center; font-size: 12px; color: #9ca3af; margin: 0;">
          If you did not request this OTP, please ignore this email.<br/>
          This is an automated message from WorkerApp.
        </p>

      </div>
    `
  };

  // Print OTP to terminal for easy local testing & debugging
  console.log(`[DEVELOPER INFO] Generated OTP for ${email}: ${otp}`);

  try {
    await transporter.sendMail(mailOptions);
    console.log(`[EMAIL SENT] OTP successfully sent to ${email}`);
    res.json({ success: true, message: `OTP sent to ${email}` });
  } catch (error) {
    console.error('Email send error:', error.message);
    
    // In local dev/fallback mode, let the user know we printed the OTP to terminal
    if (process.env.GMAIL_APP_PASSWORD === 'xxxx xxxx xxxx xxxx' || process.env.GMAIL_USER === 'workforceai.verify@gmail.com') {
      console.log(`[DEV FALLBACK] Gmail credentials are placeholders. Automatically allowing OTP verification bypass using OTP: ${otp}`);
      return res.json({ 
        success: true, 
        message: `[DEV FALLBACK] OTP generated. Since email SMTP is unconfigured, we printed the OTP to your terminal: ${otp}` 
      });
    }
    
    res.status(500).json({ success: false, message: 'Failed to send OTP. Check email configuration or check server terminal console for OTP.' });
  }
});

// ─── ROUTE 2: Verify OTP ───
app.post('/api/verify-otp', (req, res) => {
  const { email, otp } = req.body;

  if (!email || !otp) {
    return res.status(400).json({ success: false, message: 'Email and OTP are required' });
  }

  const record = otpStore.get(email);

  // OTP not found or already used
  if (!record) {
    return res.status(400).json({ success: false, message: 'OTP expired or not found. Please request a new one.' });
  }

  // OTP expired
  if (Date.now() > record.expiresAt) {
    otpStore.delete(email);
    return res.status(400).json({ success: false, message: 'OTP has expired. Please request a new one.' });
  }

  // Too many wrong attempts
  if (record.attempts >= 3) {
    otpStore.delete(email);
    return res.status(429).json({ success: false, message: 'Too many wrong attempts. Please request a new OTP.' });
  }

  // Wrong OTP
  if (record.otp !== otp.toString()) {
    record.attempts += 1;
    const remaining = 3 - record.attempts;
    return res.status(400).json({
      success: false,
      message: `Incorrect OTP. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      attemptsRemaining: remaining
    });
  }

  // CORRECT OTP
  otpStore.delete(email); // delete after successful use (one-time use)
  res.json({ success: true, message: 'OTP verified successfully. Login successful.' });
});

// ─── ROUTE 3: Health check ───
app.get('/api/health', (req, res) => {
  res.json({ status: 'Server running', time: new Date().toISOString() });
});

// ─── ROUTE 4: Get OTP (Dev-only helper) ───
app.get('/api/get-otp', (req, res) => {
  const { email } = req.query;
  const record = otpStore.get(email);
  if (record) {
    res.json({ success: true, otp: record.otp });
  } else {
    res.status(404).json({ success: false, otp: null });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
