const Doctor = require("../models/doctorModel");
const OTP = require("../models/otpModel");

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const { OAuth2Client } = require("google-auth-library");

const { JWT_SECRET, GOOGLE_CLIENT_IDS } = require("../config/env");
const { sendOTPEmail } = require("../config/mailer");

const OTP_EXPIRY = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;

const googleClient = new OAuth2Client();

// Generate and send OTP
const generateAndSendOTP = async (doctor, purpose) => {
  const otp = crypto.randomInt(100000, 1000000).toString();

  const hashedOTP = await bcrypt.hash(otp, 10);

  await OTP.findOneAndUpdate(
    { doctor: doctor._id, purpose },
    {
      otp: hashedOTP,
      expiresAt: new Date(Date.now() + OTP_EXPIRY),
      attempts: 0,
    },
    { upsert: true, returnDocument: "after" },
  );

  try {
    await sendOTPEmail(doctor.email, otp, purpose);
  } catch (error) {
    await OTP.deleteOne({
      doctor: doctor._id,
      purpose,
    });
    throw error;
  }
};

// Generate JWT
const generateToken = (doctor) => {
  return jwt.sign({ id: doctor._id }, JWT_SECRET, { expiresIn: "1h" });
};

// Counts the attempt in the same operation that reads the OTP, so parallel
// requests cannot get past the attempt limit
const claimOTPAttempt = async (doctorId, purpose) => {
  const live = { doctor: doctorId, purpose, expiresAt: { $gt: new Date() } };

  const record = await OTP.findOneAndUpdate(
    { ...live, attempts: { $lt: MAX_OTP_ATTEMPTS } },
    { $inc: { attempts: 1 } },
    { returnDocument: "after" },
  );
  if (record) return { record };

  return (await OTP.exists(live))
    ? {
        status: 429,
        message: "Maximum OTP attempts exceeded. Please request a new OTP.",
      }
    : { status: 400, message: "OTP expired. Please request a new OTP." };
};

// Doctor profile
const getProfile = (doctor) => ({
  id: doctor._id,
  doctorName: doctor.doctorName,
  email: doctor.email,
  phoneNo: doctor.phoneNo,
  clinicName: doctor.clinicName,
  isVerified: doctor.isVerified,
});

// ========================================
// 1. DOCTOR SIGNUP
// ========================================

exports.signup = async (req, res) => {
  try {
    const {
      doctorName,
      email,
      phoneNo,
      password,
      clinicName,
      clinicAddress,
      doctorType,
    } = req.body;

    if (!doctorName || !email || !phoneNo || !password) {
      return res.status(400).json({
        message: "Please provide all required fields",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingDoctor = await Doctor.findOne({
      email: normalizedEmail,
    });

    if (existingDoctor?.isVerified) {
      return res.status(409).json({
        message: "Doctor already exists",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const details = {
      doctorName,
      email: normalizedEmail,
      phoneNo,
      password: hashedPassword,
      clinicName,
      clinicAddress,
      doctorType: doctorType || "Other",
      signature: req.file ? req.file.path : "",
      isVerified: false,
    };

    // An unverified record proves nothing about who owns the email, so a new
    // signup replaces it. Validate first so bad input removes nothing.
    await new Doctor(details).validate();

    if (existingDoctor) {
      await OTP.deleteMany({ doctor: existingDoctor._id });
      await Doctor.deleteOne({ _id: existingDoctor._id, isVerified: false });
    }

    const newDoctor = await Doctor.create(details);

    await generateAndSendOTP(newDoctor, "signup");

    return res.status(201).json({
      message:
        "Registration successful. Please verify your email using the OTP sent to you.",
      email: normalizedEmail,
      requiresVerification: true,
    });
  } catch (error) {
    console.error("Signup error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        message: "Doctor already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({ message: "Invalid profile details" });
    }

    return res.status(500).json({
      message: "Error registering doctor",
    });
  }
};

// ========================================
// 2. VERIFY SIGNUP OTP
// ========================================

exports.verifySignupOTP = async (req, res) => {
  try {
    const { email, otp, password } = req.body;

    if (!email || !otp || !password) {
      return res.status(400).json({
        message: "Email, OTP and password are required",
      });
    }

    const doctor = await Doctor.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    if (doctor.isVerified) {
      return res.status(400).json({
        message: "Account is already verified",
      });
    }

    const attempt = await claimOTPAttempt(doctor._id, "signup");

    if (!attempt.record) {
      return res.status(attempt.status).json({ message: attempt.message });
    }

    const otpRecord = attempt.record;
    // The OTP proves the inbox and the password proves who signed up. Both are
    // needed, so nobody can activate an account with someone else's password.
    const isValid =
      (await bcrypt.compare(String(otp), otpRecord.otp)) &&
      (await bcrypt.compare(String(password), doctor.password));

    if (!isValid) {
      return res.status(400).json({
        message:
          "Invalid OTP or password. If you did not set this password, sign up again.",
      });
    }

    doctor.isVerified = true;
    await doctor.save();

    await OTP.deleteOne({ _id: otpRecord._id });

    const token = generateToken(doctor);

    return res.status(200).json({
      message: "Email verified successfully",
      token,
      profile: getProfile(doctor),
    });
  } catch (error) {
    console.error("Signup OTP verification error:", error);

    return res.status(500).json({
      message: "Error verifying OTP",
    });
  }
};

// ========================================
// 3. RESEND SIGNUP OTP
// ========================================

exports.resendSignupOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const doctor = await Doctor.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!doctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    if (doctor.isVerified) {
      return res.status(400).json({
        message: "Account is already verified",
      });
    }

    await generateAndSendOTP(doctor, "signup");

    return res.status(200).json({
      message: "A new verification OTP has been sent",
    });
  } catch (error) {
    console.error("Resend OTP error:", error);

    return res.status(500).json({
      message: "Unable to send OTP",
    });
  }
};

// ========================================
// 4. LOGIN USING PASSWORD
// ========================================

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: "Email and password are required",
      });
    }

    const doctor = await Doctor.findOne({
      email: email.trim().toLowerCase(),
    });

    // Google-only accounts have no password
    const isPasswordValid = Boolean(
      doctor?.password &&
        (await bcrypt.compare(String(password), doctor.password)),
    );

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password",
      });
    }

    if (!doctor.isVerified) {
      return res.status(403).json({
        message: "Please verify your email before logging in",
        requiresVerification: true,
      });
    }

    const token = generateToken(doctor);

    return res.status(200).json({
      message: "Login successful",
      token,
      profile: getProfile(doctor),
    });
  } catch (error) {
    console.error("Password login error:", error);

    return res.status(500).json({
      message: "Error logging in",
    });
  }
};

// ========================================
// 5. REQUEST LOGIN OTP
// ========================================

exports.requestLoginOTP = async (req, res) => {
  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({
        message: "Email is required",
      });
    }

    const doctor = await Doctor.findOne({
      email: email.trim().toLowerCase(),
    });

    // Generic response avoids exposing registered email addresses.
    if (!doctor || !doctor.isVerified) {
      return res.status(200).json({
        message: "If an eligible account exists, a login OTP will be sent.",
      });
    }

    await generateAndSendOTP(doctor, "login");

    return res.status(200).json({
      message: "If an eligible account exists, a login OTP will be sent.",
    });
  } catch (error) {
    console.error("Login OTP request error:", error);

    return res.status(500).json({
      message: "Unable to process OTP request",
    });
  }
};

// ========================================
// 6. LOGIN USING OTP
// ========================================

exports.loginWithOTP = async (req, res) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        message: "Email and OTP are required",
      });
    }

    const doctor = await Doctor.findOne({
      email: email.trim().toLowerCase(),
    });

    if (!doctor || !doctor.isVerified) {
      return res.status(401).json({
        message: "Invalid or expired OTP",
      });
    }

    const attempt = await claimOTPAttempt(doctor._id, "login");

    if (!attempt.record) {
      return res.status(attempt.status).json({ message: attempt.message });
    }

    const otpRecord = attempt.record;
    const isValid = await bcrypt.compare(String(otp), otpRecord.otp);

    if (!isValid) {
      return res.status(400).json({
        message: "Invalid OTP",
      });
    }

    await OTP.deleteOne({ _id: otpRecord._id });

    const token = generateToken(doctor);

    return res.status(200).json({
      message: "Login successful",
      token,
      profile: getProfile(doctor),
    });
  } catch (error) {
    console.error("OTP login error:", error);

    return res.status(500).json({
      message: "Error logging in",
    });
  }
};

// ========================================
// 7. LOGIN USING GOOGLE
// ========================================
// The client signs in with Google and sends the ID token it receives.
// If no account exists yet, also send phoneNo to create one.

exports.googleLogin = async (req, res) => {
  try {
    if (GOOGLE_CLIENT_IDS.length === 0) {
      return res.status(503).json({
        message: "Google sign-in is not configured",
      });
    }

    const { idToken, phoneNo, doctorType, clinicName, clinicAddress } =
      req.body || {};

    if (!idToken || typeof idToken !== "string") {
      return res.status(400).json({ message: "idToken is required" });
    }

    let payload;
    try {
      // Checks signature, expiry, issuer and that the token was made for us
      const ticket = await googleClient.verifyIdToken({
        idToken,
        audience: GOOGLE_CLIENT_IDS,
      });
      payload = ticket.getPayload();
    } catch (error) {
      return res.status(401).json({ message: "Invalid Google token" });
    }

    if (!payload?.sub || !payload.email || payload.email_verified !== true) {
      return res.status(401).json({ message: "Google email is not verified" });
    }

    let doctor = await Doctor.findOne({ googleId: payload.sub });

    if (!doctor) {
      const email = payload.email.trim().toLowerCase();

      // Google is only authoritative for Gmail and Workspace addresses, so
      // other addresses must not be linked or registered this way
      if (!email.endsWith("@gmail.com") && !payload.hd) {
        return res.status(403).json({
          message:
            "Google sign-in supports Gmail and Google Workspace addresses. Please use email sign-up or OTP login.",
        });
      }

      const existing = await Doctor.findOne({ email });

      if (existing?.isVerified) {
        if (existing.googleId) {
          return res.status(403).json({
            message: "This email is linked to a different Google account",
          });
        }
        await Doctor.updateOne(
          { _id: existing._id },
          { $set: { googleId: payload.sub } },
        );
        doctor = existing;
      } else {
        if (!phoneNo) {
          return res.status(404).json({
            message: "No account found. Send phoneNo to create one.",
            requiresProfile: true,
            email,
            doctorName: payload.name,
          });
        }

        // An unverified record may have been created by someone who does not
        // own this email, so none of it (password included) is kept
        if (existing) {
          await OTP.deleteMany({ doctor: existing._id });
          await Doctor.deleteOne({ _id: existing._id, isVerified: false });
        }

        doctor = await Doctor.create({
          doctorName: payload.name || email.split("@")[0],
          email,
          phoneNo,
          googleId: payload.sub,
          doctorType: doctorType || "Other",
          clinicName,
          clinicAddress,
          isVerified: true,
        });
      }
    }

    return res.status(200).json({
      message: "Login successful",
      token: generateToken(doctor),
      profile: getProfile(doctor),
    });
  } catch (error) {
    console.error("Google login error:", error);

    if (error.code === 11000) {
      return res.status(409).json({ message: "Doctor already exists" });
    }
    if (error.name === "ValidationError") {
      return res.status(400).json({ message: "Invalid profile details" });
    }

    return res.status(500).json({ message: "Error logging in with Google" });
  }
};
