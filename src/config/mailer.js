const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const sendOTPEmail = async (email, otp, purpose) => {
  const isSignup = purpose === "signup";

  const subject = isSignup
    ? "Verify your MedPuls account"
    : "Your MedPuls login verification code";

  const heading = isSignup
    ? "Welcome to MedPuls!"
    : "Secure sign-in to MedPuls";

  const description = isSignup
    ? "You're just one step away from getting started. Use the verification code below to verify your email address and activate your account."
    : "We received a request to sign in to your MedPuls account. Use the verification code below to securely continue.";

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <title>${subject}</title>
  </head>

  <body style="
    margin: 0;
    padding: 0;
    background-color: #f3f8f5;
    font-family: Arial, Helvetica, sans-serif;
    color: #1f2937;
  ">

    <table width="100%" cellpadding="0" cellspacing="0" border="0"
      style="background-color: #f3f8f5; padding: 40px 12px;">
      <tr>
        <td align="center">

          <table width="100%" cellpadding="0" cellspacing="0" border="0"
            style="
              max-width: 560px;
              background-color: #ffffff;
              border-radius: 16px;
              overflow: hidden;
              border: 1px solid #e5eee8;
            ">

            <!-- Brand Header -->
            <tr>
              <td align="center" style="
                background-color: #087f5b;
                padding: 30px 24px;
              ">
                <div style="
                  font-size: 30px;
                  font-weight: 800;
                  letter-spacing: -1px;
                  color: #ffffff;
                ">
                  Med<span style="color: #b7f7d8;">Puls</span>
                </div>

                <p style="
                  margin: 8px 0 0;
                  color: #d1fae5;
                  font-size: 12px;
                  letter-spacing: 1.5px;
                  text-transform: uppercase;
                ">
                  Smarter Healthcare Management
                </p>
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding: 38px 32px 24px;">

                <h1 style="
                  margin: 0 0 14px;
                  color: #123b2d;
                  font-size: 25px;
                  line-height: 1.3;
                  font-weight: 700;
                ">
                  ${heading}
                </h1>

                <p style="
                  margin: 0 0 28px;
                  color: #64748b;
                  font-size: 15px;
                  line-height: 1.8;
                ">
                  ${description}
                </p>

                <!-- OTP Card -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0"
                  style="
                    background-color: #f0fdf4;
                    border: 1px solid #d1fae5;
                    border-radius: 12px;
                  ">
                  <tr>
                    <td align="center" style="padding: 25px 16px;">

                      <p style="
                        margin: 0 0 14px;
                        color: #15803d;
                        font-size: 12px;
                        font-weight: 700;
                        letter-spacing: 1.5px;
                        text-transform: uppercase;
                      ">
                        Your Verification Code
                      </p>

                      <div style="
                        color: #065f46;
                        font-size: 34px;
                        font-weight: 800;
                        letter-spacing: 9px;
                        padding-left: 9px;
                      ">
                        ${otp}
                      </div>

                      <p style="
                        margin: 16px 0 0;
                        color: #64748b;
                        font-size: 12px;
                      ">
                        This code expires in <strong>5 minutes</strong>.
                      </p>

                    </td>
                  </tr>
                </table>

                <!-- Security Notice -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0"
                  style="margin-top: 26px;">
                  <tr>
                    <td valign="top" width="28" style="padding-top: 2px;">
                      <div style="
                        width: 22px;
                        height: 22px;
                        border-radius: 50%;
                        background-color: #dcfce7;
                        color: #15803d;
                        text-align: center;
                        line-height: 22px;
                        font-weight: bold;
                        font-size: 13px;
                      ">
                        !
                      </div>
                    </td>

                    <td>
                      <p style="
                        margin: 0;
                        color: #475569;
                        font-size: 13px;
                        line-height: 1.7;
                      ">
                        <strong style="color: #166534;">
                          Keep your account secure.
                        </strong>
                        Never share this code with anyone. MedPuls will never
                        ask you to disclose your OTP over a call or message.
                      </p>
                    </td>
                  </tr>
                </table>

                <p style="
                  margin: 28px 0 0;
                  color: #64748b;
                  font-size: 14px;
                  line-height: 1.7;
                ">
                  If you didn't request this code, you can safely ignore
                  this email. Your account remains protected.
                </p>

              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td align="center" style="
                background-color: #f8faf9;
                border-top: 1px solid #e5eee8;
                padding: 24px 20px;
              ">
                <p style="
                  margin: 0 0 7px;
                  color: #166534;
                  font-size: 14px;
                  font-weight: 700;
                ">
                  Healthcare, made simpler.
                </p>

                <p style="
                  margin: 0;
                  color: #94a3b8;
                  font-size: 11px;
                  line-height: 1.7;
                ">
                  This is an automated message from MedPuls.<br />
                  Please do not reply to this email.
                </p>

                <p style="
                  margin: 14px 0 0;
                  color: #cbd5e1;
                  font-size: 10px;
                ">
                  © ${new Date().getFullYear()} MedPuls. All rights reserved.
                </p>
              </td>
            </tr>

          </table>

        </td>
      </tr>
    </table>

  </body>
  </html>
  `;

  const text = `
${heading}

${description}

Your MedPuls verification code: ${otp}

This code expires in 5 minutes.

Never share this code with anyone. MedPuls will never ask you to disclose your OTP over a call or message.

If you didn't request this code, you can safely ignore this email.

MedPuls - Healthcare, made simpler.
  `;

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: email,
    subject,
    html,
    text,
  });
};

module.exports = { sendOTPEmail };
