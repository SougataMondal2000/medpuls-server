const nodemailer = require("nodemailer");
const { PassThrough } = require("stream");
const streamPrescriptionPdf = require("../services/prescriptionPdf");
// Adjust this path to wherever your PDF generator lives

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: process.env.SMTP_SECURE === "true",
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// Names come from user input, so escape them before putting them in HTML
const escapeHtml = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );

// Runs the existing PDF generator and collects its output in memory
const getPrescriptionPdfBuffer = (prescription) =>
  new Promise((resolve, reject) => {
    const stream = new PassThrough();
    const chunks = [];

    // The generator expects an Express response, so give it a setHeader
    stream.setHeader = () => {};

    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);

    streamPrescriptionPdf(prescription, stream).catch(reject);
  });

const sendPrescriptionEmail = async (prescription) => {
  const patient = prescription?.patientDetails || {};
  const doctor = prescription?.doctorDetails || {};

  if (!patient.mail) {
    return { sent: false, reason: "Patient has no email address" };
  }

  const patientName = patient.name || "Patient";
  const clinicName = doctor.clinicName || "MedPuls";

  const rawName = String(doctor.doctorName || "").trim();
  const doctorName = rawName
    ? `Dr. ${rawName.replace(/^dr(\.\s*|\s+)/i, "")}`
    : "your doctor";

  const date = new Date(
    prescription.createdAt || Date.now(),
  ).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });

  const contact = [
    doctor.phoneNo && `Phone: ${doctor.phoneNo}`,
    doctor.email && `Email: ${doctor.email}`,
  ]
    .filter(Boolean)
    .join(" | ");

  const fileName =
    String(patientName)
      .trim()
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase() || "patient";

  const subject = `Your prescription from ${doctorName} - ${date}`;

  const detailRow = (label, value) => `
    <tr>
      <td style="padding: 6px 0; color: #64748b; font-size: 13px;">${label}</td>
      <td align="right" style="padding: 6px 0; color: #065f46; font-size: 14px; font-weight: 700;">
        ${escapeHtml(value)}
      </td>
    </tr>`;

  const html = `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="color-scheme" content="light" />
    <title>${escapeHtml(subject)}</title>
  </head>

  <body style="margin: 0; padding: 0; background-color: #f3f8f5; font-family: Arial, Helvetica, sans-serif; color: #1f2937;">
    <table width="100%" cellpadding="0" cellspacing="0" border="0"
      style="background-color: #f3f8f5; padding: 40px 12px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" border="0"
            style="max-width: 560px; background-color: #ffffff; border-radius: 16px; overflow: hidden; border: 1px solid #e5eee8;">

            <!-- Brand Header -->
            <tr>
              <td align="center" style="background-color: #087f5b; padding: 30px 24px;">
                <div style="font-size: 30px; font-weight: 800; letter-spacing: -1px; color: #ffffff;">
                  Med<span style="color: #b7f7d8;">Puls</span>
                </div>
                <p style="margin: 8px 0 0; color: #d1fae5; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase;">
                  Smarter Healthcare Management
                </p>
              </td>
            </tr>

            <!-- Main Content -->
            <tr>
              <td style="padding: 38px 32px 30px;">
                <h1 style="margin: 0 0 14px; color: #123b2d; font-size: 25px; line-height: 1.3;">
                  Your prescription is ready
                </h1>

                <p style="margin: 0 0 26px; color: #64748b; font-size: 15px; line-height: 1.8;">
                  Hello ${escapeHtml(patientName)}, thank you for your visit.
                  Your prescription is attached to this email as a PDF.
                </p>

                <!-- Visit Card -->
                <table width="100%" cellpadding="0" cellspacing="0" border="0"
                  style="background-color: #f0fdf4; border: 1px solid #d1fae5; border-radius: 12px;">
                  <tr>
                    <td style="padding: 16px 20px;">
                      <table width="100%" cellpadding="0" cellspacing="0" border="0">
                        ${detailRow("Doctor", doctorName)}
                        ${detailRow("Clinic", clinicName)}
                        ${detailRow("Date", date)}
                      </table>
                    </td>
                  </tr>
                </table>

                <p style="margin: 26px 0 0; color: #475569; font-size: 13px; line-height: 1.7;">
                  <strong style="color: #166534;">Please note:</strong>
                  Take medicines only as prescribed. If you have questions or
                  feel unwell after taking them, contact your doctor.
                </p>

                <p style="margin: 14px 0 0; color: #b45309; font-size: 13px; font-weight: 700;">
                  Do not provide medicine without stamp.
                </p>

                ${
                  contact
                    ? `<p style="margin: 18px 0 0; color: #64748b; font-size: 13px;">${escapeHtml(contact)}</p>`
                    : ""
                }
              </td>
            </tr>

            <!-- Footer -->
            <tr>
              <td align="center" style="background-color: #f8faf9; border-top: 1px solid #e5eee8; padding: 24px 20px;">
                <p style="margin: 0 0 7px; color: #166534; font-size: 14px; font-weight: 700;">
                  Healthcare, made simpler.
                </p>
                <p style="margin: 0; color: #94a3b8; font-size: 11px; line-height: 1.7;">
                  This is an automated message from MedPuls.<br />
                  Please do not reply to this email.
                </p>
                <p style="margin: 14px 0 0; color: #cbd5e1; font-size: 10px;">
                  &copy; ${new Date().getFullYear()} MedPuls. All rights reserved.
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
Your prescription is ready

Hello ${patientName}, thank you for your visit. Your prescription is attached to this email as a PDF.

Doctor: ${doctorName}
Clinic: ${clinicName}
Date: ${date}

Take medicines only as prescribed. If you have questions or feel unwell after taking them, contact your doctor.

Do not provide medicine without stamp.
${contact}

MedPuls - Healthcare, made simpler.
  `;

  const pdf = await getPrescriptionPdfBuffer(prescription);

  await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to: patient.mail,
    subject,
    html,
    text,
    attachments: [
      {
        filename: `${fileName}_prescription.pdf`,
        content: pdf,
        contentType: "application/pdf",
      },
    ],
  });

  return { sent: true };
};

module.exports = { sendPrescriptionEmail };
