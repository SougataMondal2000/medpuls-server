const PDFDocument = require("pdfkit");
const https = require("https");

const streamPrescriptionPdf = async (prescription, res) => {
  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 38, bottom: 62, left: 38, right: 38 },
    bufferPages: true,
    autoFirstPage: true,
  });

  const PAGE_WIDTH = doc.page.width;
  const PAGE_HEIGHT = doc.page.height;
  const MARGIN = 38;
  const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
  const FOOTER_HEIGHT = 46;
  const BOTTOM_LIMIT = PAGE_HEIGHT - FOOTER_HEIGHT - 18;

  const C = {
    primary: "#047857",
    dark: "#064E3B",
    emerald: "#059669",
    light: "#ECFDF5",
    pale: "#F0FDF4",
    text: "#1E293B",
    muted: "#64748B",
    border: "#DCE7E2",
    background: "#F8FAFC",
    white: "#FFFFFF",
    alternate: "#F7FAF8",
    warning: "#B45309",
  };

  const FONT = {
    regular: "Helvetica",
    bold: "Helvetica-Bold",
  };

  const clinic = prescription?.doctorDetails || {};
  const patient = prescription?.patientDetails || {};
  const medicines = Array.isArray(prescription?.medicines)
    ? prescription.medicines
    : [];
  const tests = Array.isArray(prescription?.tests) ? prescription.tests : [];
  const description = Array.isArray(prescription?.description)
    ? prescription.description
    : prescription?.description
      ? [prescription.description]
      : [];

  const safe = (value, fallback = "-") => {
    if (value === null || value === undefined || value === "") {
      return fallback;
    }
    return String(value);
  };

  const safeFileName = (value) =>
    String(value || "patient")
      .trim()
      .replace(/[^a-z0-9]+/gi, "_")
      .replace(/^_+|_+$/g, "")
      .toLowerCase() || "patient";

  const downloadImage = (url) =>
    new Promise((resolve) => {
      if (!url || typeof url !== "string" || !url.startsWith("https://")) {
        return resolve(null);
      }

      const request = https.get(url, (response) => {
        if (response.statusCode !== 200) {
          response.resume();
          return resolve(null);
        }

        const chunks = [];

        response.on("data", (chunk) => chunks.push(chunk));
        response.on("end", () => resolve(Buffer.concat(chunks)));
        response.on("error", () => resolve(null));
      });

      request.setTimeout(5000, () => {
        request.destroy();
        resolve(null);
      });

      request.on("error", () => resolve(null));
    });

  let signatureBuffer = null;

  if (clinic.signature) {
    signatureBuffer = await downloadImage(clinic.signature);
  }

  const sanitizedName = safeFileName(patient.name);

  res.setHeader(
    "Content-Disposition",
    `attachment; filename="${sanitizedName}_prescription.pdf"`,
  );
  res.setHeader("Content-Type", "application/pdf");

  doc.pipe(res);

  // --------------------------------------------------
  // CORE HELPERS
  // --------------------------------------------------

  const line = (x1, y1, x2, y2, color = C.border, width = 0.7) => {
    doc
      .save()
      .moveTo(x1, y1)
      .lineTo(x2, y2)
      .lineWidth(width)
      .strokeColor(color)
      .stroke()
      .restore();
  };

  const roundedBox = (
    x,
    y,
    width,
    height,
    fill = C.white,
    border = C.border,
    radius = 7,
  ) => {
    doc
      .save()
      .roundedRect(x, y, width, height, radius)
      .fillAndStroke(fill, border)
      .restore();
  };

  const ensureSpace = (height) => {
    if (doc.y + height > BOTTOM_LIMIT) {
      doc.addPage();
      drawPageTop();
      doc.y = MARGIN + 12;
    }
  };

  const drawPageTop = () => {
    doc.rect(0, 0, PAGE_WIDTH, 5).fill(C.primary);
  };

  const sectionHeading = (title, subtitle) => {
    const height = subtitle ? 35 : 22;
    ensureSpace(height);

    const y = doc.y;

    doc
      .font(FONT.bold)
      .fontSize(10)
      .fillColor(C.dark)
      .text(title.toUpperCase(), MARGIN, y, {
        width: CONTENT_WIDTH,
      });

    if (subtitle) {
      doc
        .font(FONT.regular)
        .fontSize(7.5)
        .fillColor(C.muted)
        .text(subtitle, MARGIN, y + 14, {
          width: CONTENT_WIDTH,
        });
    }

    doc.y = y + height;
  };

  const labelValue = (label, value, x, y, width, labelWidth = 65) => {
    doc.font(FONT.bold).fontSize(8).fillColor(C.muted).text(`${label}:`, x, y, {
      width: labelWidth,
    });

    doc
      .font(FONT.regular)
      .fontSize(8.5)
      .fillColor(C.text)
      .text(safe(value), x + labelWidth, y, {
        width: width - labelWidth,
        lineGap: 1,
      });
  };

  const getAddress = (address = {}) =>
    [
      address.addressLine1,
      address.addressLine2,
      address.city,
      address.state,
      address.pincode,
    ]
      .filter(Boolean)
      .join(", ") || "-";

  const patientAddress = getAddress(patient.address);

  const clinicAddress = getAddress(clinic.clinicAddress);

  const getBMI = () => {
    const height = Number(patient.height) / 100;
    const weight = Number(patient.weight);

    if (
      !Number.isFinite(height) ||
      !Number.isFinite(weight) ||
      height <= 0 ||
      weight <= 0
    ) {
      return "-";
    }

    return (weight / (height * height)).toFixed(1);
  };

  // --------------------------------------------------
  // HEADER: DOCTOR (LEFT) AND CLINIC (RIGHT)
  // --------------------------------------------------

  // --------------------------------------------------
  // HEADER: DOCTOR (LEFT) AND CLINIC (RIGHT)
  // --------------------------------------------------

  drawPageTop();

  const headerTop = 26;
  const headerGap = 30;
  const columnSize = (CONTENT_WIDTH - headerGap) / 2;
  const clinicX = PAGE_WIDTH - MARGIN - columnSize;

  // Height of one block of header text, including the gap below it
  const blockHeight = ([text, font, size]) =>
    doc.font(font).fontSize(size).heightOfString(text, { width: columnSize }) +
    3;

  const columnHeight = (blocks) =>
    blocks.reduce((total, block) => total + blockHeight(block), 0);

  const drawColumn = (blocks, x, y, align) => {
    blocks.forEach((block) => {
      const [text, font, size, color] = block;
      const height = blockHeight(block);
      doc.fillColor(color).text(text, x, y, { width: columnSize, align });
      y += height;
    });
  };

  // Left column: doctor details
  const rawName = String(clinic.doctorName || "").trim();
  const doctorName = rawName
    ? `Dr. ${rawName.replace(/^dr(\.\s*|\s+)/i, "")}`
    : "-";

  const education = Array.isArray(clinic.education) ? clinic.education : [];

  const degrees = [
    ...new Set(education.map((item) => item?.degree?.trim()).filter(Boolean)),
  ];

  const institutions = [
    ...new Set(
      education.map((item) => item?.institution?.trim()).filter(Boolean),
    ),
  ];

  const specialty = clinic.doctorType || clinic.specialty;

  // Registration number: rename to match your field
  const regNo = clinic.registrationNo;

  // Each block is [text, font, size, color]
  const doctorBlocks = [
    [doctorName, FONT.bold, 15, C.dark],
    degrees.length > 0 && [degrees.join(", "), FONT.bold, 8.5, C.text],
    specialty && [specialty, FONT.bold, 8.5, C.primary],
    institutions.length > 0 && [
      institutions.join("\n"),
      FONT.regular,
      7.5,
      C.muted,
    ],
    regNo && [`Reg. No: ${regNo}`, FONT.regular, 7.5, C.muted],
  ].filter(Boolean);

  // Right column: clinic details
  // Cursive font for the clinic name (npm i @expo-google-fonts/dancing-script).
  // Falls back to the built-in Times italic if the font can't be loaded.
  let titleFont = "Times-BoldItalic";
  const clinicTitle = safe(clinic.clinicName, "MEDPULS CLINIC");

  // The cursive file covers Latin characters only
  if (/^[\x20-\x7E]*$/.test(clinicTitle)) {
    try {
      doc.registerFont(
        "ClinicTitle",
        require.resolve("@expo-google-fonts/dancing-script/700Bold/DancingScript_700Bold.ttf"),
      );
      doc.font("ClinicTitle");
      titleFont = "ClinicTitle";
    } catch (error) {
      console.error("Clinic title font not loaded:", error.message);
    }
  }

  // Shrink long names; very long ones wrap at the smallest size
  let titleSize = 22;
  doc.font(titleFont).fontSize(titleSize);

  while (titleSize > 14 && doc.widthOfString(clinicTitle) > columnSize) {
    doc.fontSize(--titleSize);
  }

  const clinicBlocks = [
    [clinicTitle, titleFont, titleSize, C.dark],
    [clinicAddress, FONT.regular, 8, C.muted],
    clinic.phoneNo && [`Phone: ${clinic.phoneNo}`, FONT.regular, 8, C.text],
    clinic.email && [`Email: ${clinic.email}`, FONT.regular, 8, C.text],
  ].filter(Boolean);

  drawColumn(doctorBlocks, MARGIN, headerTop, "left");
  drawColumn(clinicBlocks, clinicX, headerTop - 8, "right");

  const headerBottom =
    Math.max(
      headerTop + columnHeight(doctorBlocks),
      headerTop - 8 + columnHeight(clinicBlocks),
    ) + 7;

  // Double rule under the letterhead
  line(MARGIN, headerBottom, PAGE_WIDTH - MARGIN, headerBottom, C.primary, 1.8);
  line(
    MARGIN,
    headerBottom + 3.5,
    PAGE_WIDTH - MARGIN,
    headerBottom + 3.5,
    C.primary,
    0.5,
  );

  // Date strip
  const issuedOn = new Date(prescription?.createdAt || Date.now());

  doc
    .font(FONT.bold)
    .fontSize(8.5)
    .fillColor(C.text)
    .text(
      `Date: ${issuedOn.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Kolkata",
      })}`,
      MARGIN,
      headerBottom + 10,
      { width: CONTENT_WIDTH, align: "right" },
    );

  doc.y = headerBottom + 28;

  // --------------------------------------------------
  // PATIENT INFORMATION
  // --------------------------------------------------

  sectionHeading("Patient Information");

  const patientY = doc.y;
  const innerX = MARGIN + 12;
  const innerWidth = CONTENT_WIDTH - 24;
  const leftWidth = innerWidth * 0.55;
  const rightWidth = innerWidth - leftWidth - 15;

  const nameHeight = doc
    .font(FONT.regular)
    .fontSize(8.5)
    .heightOfString(safe(patient.name), {
      width: leftWidth - 65,
    });

  const addressHeight = doc.heightOfString(patientAddress, {
    width: innerWidth - 65,
  });

  const patientHeight =
    38 +
    Math.max(14, nameHeight) +
    9 +
    14 +
    9 +
    Math.max(14, addressHeight) +
    12;

  roundedBox(
    MARGIN,
    patientY,
    CONTENT_WIDTH,
    patientHeight,
    C.background,
    C.border,
  );

  doc
    .font(FONT.bold)
    .fontSize(8)
    .fillColor(C.primary)
    .text("PATIENT DETAILS", innerX, patientY + 10);

  line(innerX, patientY + 25, PAGE_WIDTH - MARGIN - 12, patientY + 25);

  const row1 = patientY + 34;
  const row2 = row1 + Math.max(14, nameHeight) + 8;
  const row3 = row2 + 23;

  labelValue("Full Name", patient.name, innerX, row1, leftWidth, 65);
  labelValue(
    "Age",
    patient.age ? `${patient.age} years` : "-",
    innerX + leftWidth + 12,
    row1,
    rightWidth,
    30,
  );

  labelValue("Sex", patient.sex, innerX, row2, leftWidth, 65);

  labelValue(
    "Phone",
    patient.phone,
    innerX + leftWidth + 12,
    row2,
    rightWidth,
    42,
  );

  labelValue("Address", patientAddress, innerX, row3, innerWidth, 65);

  doc.y = patientY + patientHeight + 14;

  // --------------------------------------------------
  // VITALS
  // --------------------------------------------------

  sectionHeading("Vitals & Measurements");

  const bmi = getBMI();

  const vitals = [
    ["HEIGHT", patient.height ? `${patient.height} cm` : "-"],
    ["WEIGHT", patient.weight ? `${patient.weight} kg` : "-"],
    ["BMI", bmi === "-" ? "-" : `${bmi} kg/m²`],
    ["BLOOD PRESSURE", safe(patient.bp)],
    ["PULSE", patient.pulse ? `${patient.pulse} bpm` : "-"],
  ];

  const vitalsY = doc.y;
  const vitalsHeight = 56;
  const columnWidth = CONTENT_WIDTH / vitals.length;

  roundedBox(MARGIN, vitalsY, CONTENT_WIDTH, vitalsHeight, C.light, C.light);

  vitals.forEach(([label, value], index) => {
    const x = MARGIN + index * columnWidth;

    if (index > 0) {
      line(x, vitalsY + 10, x, vitalsY + vitalsHeight - 10, "#CDE9DC");
    }

    doc
      .font(FONT.bold)
      .fontSize(6.5)
      .fillColor(C.muted)
      .text(label, x + 3, vitalsY + 12, {
        width: columnWidth - 6,
        align: "center",
      });

    doc
      .font(FONT.bold)
      .fontSize(8.5)
      .fillColor(C.dark)
      .text(value, x + 3, vitalsY + 30, {
        width: columnWidth - 6,
        align: "center",
      });
  });

  doc.y = vitalsY + vitalsHeight + 15;

  // --------------------------------------------------
  // DIAGNOSIS & OBSERVATIONS
  // --------------------------------------------------

  const descriptionText = description
    .map((item) => String(item || "").trim())
    .filter(Boolean)
    .join("\n");

  const diagnosisText = descriptionText || "No observations added.";

  const diagnosisWidth = CONTENT_WIDTH - 24;
  const diagnosisPadding = 10;

  // Wrap the text into lines ourselves, so we know where each page ends
  const wrapText = (text, width) => {
    const lines = [];

    text.split(/\r?\n/).forEach((paragraph) => {
      let current = "";

      paragraph.split(/\s+/).forEach((word) => {
        const candidate = current ? `${current} ${word}` : word;

        if (doc.widthOfString(candidate) <= width) {
          current = candidate;
          return;
        }

        if (current) lines.push(current);
        current = "";

        // Break words that are wider than a whole line
        for (const char of word) {
          if (doc.widthOfString(current + char) > width) {
            lines.push(current);
            current = "";
          }
          current += char;
        }
      });

      lines.push(current);
    });

    return lines;
  };

  doc.font(FONT.regular).fontSize(8.5);
  const diagnosisLines = wrapText(diagnosisText, diagnosisWidth);
  const lineStep = doc.currentLineHeight(true) + 2;

  // Keep the heading together with at least the start of the box
  ensureSpace(22 + 38);
  sectionHeading("Diagnosis & Observations");

  let lineIndex = 0;

  while (lineIndex < diagnosisLines.length) {
    const fits = Math.floor(
      (BOTTOM_LIMIT - doc.y - diagnosisPadding * 2) / lineStep,
    );
    const chunk = diagnosisLines.slice(lineIndex, lineIndex + fits);
    const boxHeight = Math.max(
      38,
      chunk.length * lineStep + diagnosisPadding * 2,
    );
    const boxY = doc.y;

    roundedBox(MARGIN, boxY, CONTENT_WIDTH, boxHeight, C.white, C.border);

    doc
      .font(FONT.regular)
      .fontSize(8.5)
      .fillColor(descriptionText ? C.text : C.muted);

    chunk.forEach((textLine, i) => {
      doc.text(textLine, MARGIN + 12, boxY + diagnosisPadding + i * lineStep, {
        lineBreak: false,
      });
    });

    lineIndex += chunk.length;
    doc.y = boxY + boxHeight;

    if (lineIndex < diagnosisLines.length) {
      doc.addPage();
      drawPageTop();
      doc.y = MARGIN + 12;
    }
  }

  doc.y += 14;

  // --------------------------------------------------
  // MEDICINE TABLE
  // --------------------------------------------------

  sectionHeading("Prescription", "Medication and dosage instructions");

  const columns = [
    { label: "No.", width: 27 },
    { label: "Medicine", width: 135 },
    { label: "Dosage", width: 67 },
    { label: "Frequency", width: 80 },
    { label: "Duration", width: 65 },
    {
      label: "Remarks",
      width: CONTENT_WIDTH - 374,
    },
  ];

  const cellPadding = 5;
  const tableHeaderHeight = 25;

  const drawMedicineHeader = () => {
    const y = doc.y;

    doc
      .roundedRect(MARGIN, y, CONTENT_WIDTH, tableHeaderHeight, 4)
      .fill(C.primary);

    let x = MARGIN;

    columns.forEach((column) => {
      doc
        .font(FONT.bold)
        .fontSize(7)
        .fillColor(C.white)
        .text(column.label, x + cellPadding, y + 8, {
          width: column.width - cellPadding * 2,
          ellipsis: true,
        });

      x += column.width;
    });

    doc.y = y + tableHeaderHeight;
  };

  if (medicines.length === 0) {
    ensureSpace(45);

    roundedBox(MARGIN, doc.y, CONTENT_WIDTH, 38, C.background, C.border);

    doc
      .font(FONT.regular)
      .fontSize(8.5)
      .fillColor(C.muted)
      .text("No medicines have been added.", MARGIN + 12, doc.y + 13);

    doc.y += 48;
  } else {
    ensureSpace(tableHeaderHeight + 30);
    drawMedicineHeader();

    medicines.forEach((med, index) => {
      const values = [
        `${index + 1}.`,
        safe(med.drug),
        safe(med.dose),
        safe(med.frequency),
        med.day ? `${med.day} days` : "-",
        safe(med.remarks),
      ];

      doc.font(FONT.regular).fontSize(7.5);

      const rowHeight = Math.max(
        29,
        ...values.map(
          (value, i) =>
            doc.heightOfString(value, {
              width: columns[i].width - cellPadding * 2,
              lineGap: 1,
            }) + 12,
        ),
      );

      if (doc.y + rowHeight > BOTTOM_LIMIT) {
        doc.addPage();
        drawPageTop();
        doc.y = MARGIN + 12;
        drawMedicineHeader();
      }

      const y = doc.y;

      doc
        .rect(MARGIN, y, CONTENT_WIDTH, rowHeight)
        .fill(index % 2 === 0 ? C.white : C.alternate);

      line(MARGIN, y + rowHeight, PAGE_WIDTH - MARGIN, y + rowHeight);

      let x = MARGIN;

      values.forEach((value, i) => {
        doc
          .font(FONT.regular)
          .fontSize(7.5)
          .fillColor(C.text)
          .text(value, x + cellPadding, y + 7, {
            width: columns[i].width - cellPadding * 2,
            lineGap: 1,
          });

        x += columns[i].width;
      });

      doc.y = y + rowHeight;
    });

    doc.y += 12;
  }

  // --------------------------------------------------
  // RECOMMENDED TESTS
  // --------------------------------------------------

  if (tests.length > 0) {
    const checkboxSize = 10;
    const checkboxX = PAGE_WIDTH - MARGIN - 12 - checkboxSize;
    const testX = MARGIN + 12;
    const testWidth = checkboxX - testX - 16;

    const getRowHeight = (text) =>
      Math.max(
        checkboxSize,
        doc
          .font(FONT.regular)
          .fontSize(8.5)
          .heightOfString(text, { width: testWidth, lineGap: 2 }),
      ) + 10;

    // Keep the heading together with the first test
    ensureSpace(35 + getRowHeight(`1.  ${safe(tests[0])}`));
    sectionHeading("Recommended Tests", "Investigations advised by the doctor");

    tests.forEach((test, index) => {
      const testText = `${index + 1}.  ${safe(test)}`;
      const rowHeight = getRowHeight(testText);

      ensureSpace(rowHeight);

      const y = doc.y;

      // Test name on the left
      doc
        .font(FONT.regular)
        .fontSize(8.5)
        .fillColor(C.text)
        .text(testText, testX, y + 5, { width: testWidth, lineGap: 2 });

      // Empty checkbox on the right
      doc
        .save()
        .roundedRect(checkboxX, y + 4, checkboxSize, checkboxSize, 2)
        .lineWidth(0.9)
        .strokeColor(C.primary)
        .stroke()
        .restore();

      line(MARGIN, y + rowHeight, PAGE_WIDTH - MARGIN, y + rowHeight);

      doc.y = y + rowHeight;
    });
  }

  // --------------------------------------------------
  // SIGNATURE - FINAL PAGE
  // --------------------------------------------------

  const signatureWidth = 180;
  const signatureHeight = 78; // includes room for the warning
  const signatureX = PAGE_WIDTH - MARGIN - signatureWidth;
  const signatureY = BOTTOM_LIMIT - signatureHeight;

  if (doc.y + 12 > signatureY) {
    doc.addPage();
    drawPageTop();
  }

  let isSigned = false;

  if (signatureBuffer) {
    try {
      doc.image(signatureBuffer, signatureX, signatureY, {
        fit: [signatureWidth, 35],
        align: "center",
        valign: "center",
      });

      isSigned = true;
    } catch (error) {
      console.error("Signature rendering failed:", error.message);
    }
  }

  line(
    signatureX,
    signatureY + 38,
    signatureX + signatureWidth,
    signatureY + 38,
    C.border,
    0.9,
  );

  doc
    .font(FONT.bold)
    .fontSize(8)
    .fillColor(C.text)
    .text("Doctor's Signature", signatureX, signatureY + 42, {
      width: signatureWidth,
      align: "center",
    });

  doc
    .font(FONT.regular)
    .fontSize(6.5)
    .fillColor(C.muted)
    .text(
      isSigned
        ? "Digitally signed prescription"
        : "Digitally generated prescription",
      signatureX,
      signatureY + 54,
      {
        width: signatureWidth,
        align: "center",
      },
    );

  // Stamp notice, right below the signature text
  doc
    .font(FONT.bold)
    .fontSize(8.5)
    .fillColor(C.warning)
    .text(
      "Do not provide medicine without stamp.",
      signatureX,
      signatureY + 65,
      {
        width: signatureWidth,
        align: "center",
      },
    );

  // --------------------------------------------------
  // FOOTER ON EVERY PAGE
  // --------------------------------------------------

  const pageRange = doc.bufferedPageRange();
  const footerY = PAGE_HEIGHT - FOOTER_HEIGHT;
  const footerTextY = footerY + 19;
  const footerColumn = CONTENT_WIDTH / 3;

  for (let i = pageRange.start; i < pageRange.start + pageRange.count; i++) {
    doc.switchToPage(i);

    // The footer sits inside the bottom margin. Without this, PDFKit
    // adds a new blank page for every piece of text written there.
    const bottomMargin = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    // Diagonal watermark, faint so the content stays readable
    doc.save();
    doc.rotate(-45, { origin: [PAGE_WIDTH / 2, PAGE_HEIGHT / 2] });
    doc
      .font(FONT.bold)
      .fontSize(110)
      .fillColor(C.primary)
      .fillOpacity(0.07)
      .text("MedPuls", 0, PAGE_HEIGHT / 2 - 55, {
        width: PAGE_WIDTH,
        align: "center",
        lineBreak: false,
      });
    doc.restore();

    doc.save();

    doc.rect(0, footerY, PAGE_WIDTH, FOOTER_HEIGHT).fill(C.light);

    doc.rect(0, footerY, PAGE_WIDTH, 1.5).fill(C.primary);

    // Left: clinic name
    doc
      .font(FONT.bold)
      .fontSize(7.5)
      .fillColor(C.dark)
      .text(safe(clinic.clinicName, "MedPuls"), MARGIN, footerTextY, {
        width: footerColumn - 8,
        height: 10,
        ellipsis: true,
      });

    // Middle: generated by
    doc
      .font(FONT.regular)
      .fontSize(7)
      .fillColor(C.muted)
      .text(
        "This was generated by MedPuls",
        MARGIN + footerColumn,
        footerTextY,
        {
          width: footerColumn,
          align: "center",
          lineBreak: false,
        },
      );

    // Right: page number
    doc.text(
      `Page ${i - pageRange.start + 1} of ${pageRange.count}`,
      MARGIN + footerColumn * 2,
      footerTextY,
      {
        width: footerColumn,
        align: "right",
        lineBreak: false,
      },
    );

    doc.restore();

    doc.page.margins.bottom = bottomMargin;
  }

  doc.end();
};

module.exports = streamPrescriptionPdf;
