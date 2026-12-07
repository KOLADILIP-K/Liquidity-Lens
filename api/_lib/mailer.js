const DEFAULT_FROM = "LiquidityLens <onboarding@resend.dev>";

function escapeHtml(text) {
  return String(text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function buildEmailLayout({ title, subtitle, badge, bodyHtml }) {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:0;background:#06080C;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#e2e8f0;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;background:#06080C;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#0B1018;border:1px solid rgba(255,255,255,0.1);border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px;border-bottom:1px solid rgba(255,255,255,0.08);">
                <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#f59e0b;font-weight:700;">
                  ${escapeHtml(badge)}
                </div>
                <h1 style="margin:8px 0 4px;font-size:20px;color:#ffffff;font-weight:700;">
                  ${escapeHtml(title)}
                </h1>
                <p style="margin:0;font-size:13px;color:#94a3b8;">
                  ${escapeHtml(subtitle)}
                </p>
              </td>
            </tr>
            <tr>
              <td style="padding:24px 28px;">
                ${bodyHtml}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;border-top:1px solid rgba(255,255,255,0.06);font-size:11px;color:#64748b;">
                LiquidityLens · Institutional Liquidity &amp; Quantitative Terminal
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

async function sendResendEmail({ to, subject, html, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || DEFAULT_FROM;
  if (!apiKey) {
    return {
      sent: false,
      configured: false,
      error: "RESEND_API_KEY is not configured in Vercel environment variables.",
    };
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from, to: [to], subject, html, text }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      return {
        sent: false,
        configured: true,
        status: response.status,
        error: data?.message || data?.error || `Resend returned HTTP ${response.status}`,
      };
    }

    return {
      sent: true,
      configured: true,
      id: data?.id || null,
      from,
      to,
    };
  } catch (err) {
    return {
      sent: false,
      configured: true,
      error: err.message || "Failed to reach Resend API",
    };
  }
}

async function sendVerificationOtpEmail({ to, name, code, purpose = "signup" }) {
  const isLogin = purpose === "login";
  const subject = isLogin
    ? `Your LiquidityLens Sign-In Code: ${code}`
    : `Verify your LiquidityLens account (${code})`;

  const html = buildEmailLayout({
    badge: isLogin ? "One-Time Sign-In Code" : "Verify Your Email",
    title: isLogin ? "Sign in to LiquidityLens" : "Confirm your email address",
    subtitle: `Hello ${name || "Trader"}, use the 6-digit verification code below.`,
    bodyHtml: `
      <div style="margin:8px 0 20px;padding:18px;text-align:center;background:#06080C;border:1px solid rgba(245,158,11,0.35);border-radius:12px;">
        <div style="font-family:monospace;font-size:32px;letter-spacing:8px;font-weight:700;color:#fbbf24;">
          ${escapeHtml(code)}
        </div>
      </div>
      <p style="margin:0 0 12px;font-size:13px;line-height:1.6;color:#cbd5e1;">
        This code expires in <strong>15 minutes</strong>. If you did not request this email, you can safely ignore it.
      </p>
    `,
  });

  const text = `Hello ${name || "Trader"}, your LiquidityLens code is ${code}. It expires in 15 minutes.`;
  return sendResendEmail({ to, subject, html, text });
}

async function sendWelcomeEmail({ to, name, loginCount = 1 }) {
  const displayName = escapeHtml(name || "Trader");
  const greeting =
    loginCount <= 1
      ? "Thank you for logging in to LiquidityLens — we're thrilled to have you here!"
      : `Welcome back to LiquidityLens — thank you for logging in (session #${loginCount})!`;

  const html = buildEmailLayout({
    badge: "Warm Welcome",
    title: `Thanks for logging in, ${name || "Trader"}!`,
    subtitle: greeting,
    bodyHtml: `
      <div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#34d399;font-weight:700;margin-bottom:10px;">
        Features to Explore
      </div>
      <ul style="margin:0 0 20px;padding-left:18px;font-size:13.5px;line-height:1.75;color:#cbd5e1;">
        <li><strong style="color:#fbbf24;">5-Year Multi-Market Charts:</strong> Inspect NIFTY 50, Gold (XAU/USD), Silver (XAG/USD), BTC/USD, and ETH/USD across 1m to 1D timeframes.</li>
        <li><strong style="color:#fbbf24;">Liquidity Pools &amp; Sweep Detection:</strong> Spot Buy-Side (BSL) and Sell-Side (SSL) clusters, stop-hunt sweeps, and ICT Killzones.</li>
        <li><strong style="color:#fbbf24;">Synchronized Oscillators &amp; Tools:</strong> Align RSI (14), Williams %R, MACD, EMAs/SMAs, VWAP, Bollinger Bands, BRC Bars, Bar Replay, and drawing tools.</li>
        <li><strong style="color:#fbbf24;">AI Stop-Hunt Intelligence &amp; Fullscreen Dashboard:</strong> Review probability readouts and expand the entire dashboard edge-to-edge.</li>
      </ul>
      <a href="https://koladilip-k.github.io/Liquidity-Lens/#/liquidity-zones" style="display:inline-block;padding:11px 20px;background:#f59e0b;color:#06080C;font-weight:700;font-size:13px;text-decoration:none;border-radius:10px;">
        Open Liquidity Zones Terminal &rarr;
      </a>
    `,
  });

  return sendResendEmail({
    to,
    subject: `Thanks for logging in to LiquidityLens, ${name || "Trader"}!`,
    html,
    text: `Thanks for logging in, ${name || "Trader"}! ${greeting} Explore 5-year charts, BSL/SSL pools, synchronized RSI & Williams %R, AI Stop-Hunt Intelligence, and Fullscreen Dashboard at https://koladilip-k.github.io/Liquidity-Lens/#/liquidity-zones`,
  });
}

module.exports = {
  sendResendEmail,
  sendVerificationOtpEmail,
  sendWelcomeEmail,
};
