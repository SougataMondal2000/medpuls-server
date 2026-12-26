const Doctor = require("../models/doctorModel");
const OTP = require("../models/otpModel");

const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const { JWT_SECRET } = require("../config/env");
const { sendOTPEmail } = require("../config/mailer");

const OTP_EXPIRY = 5 * 60 * 1000;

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
    { upsert: true, new: true },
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
    const { doctorName, email, phoneNo, password, clinicName, clinicAddress } =
      req.body;

    if (!doctorName || !email || !phoneNo || !password) {
      return res.status(400).json({
        message: "Please provide all required fields",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingDoctor = await Doctor.findOne({
      email: normalizedEmail,
    });

    if (existingDoctor) {
      return res.status(409).json({
        message: existingDoctor.isVerified
          ? "Doctor already exists"
          : "Account already registered but not verified. Please request a new OTP.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const newDoctor = await Doctor.create({
      doctorName,
      email: normalizedEmail,
      phoneNo,
      password: hashedPassword,
      clinicName,
      clinicAddress,
      signature: req.file ? req.file.path : "",
      isVerified: false,
    });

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
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({
        message: "Email and OTP are required",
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

    const otpRecord = await OTP.findOne({
      doctor: doctor._id,
      purpose: "signup",
    });

    if (!otpRecord || otpRecord.expiresAt <= new Date()) {
      return res.status(400).json({
        message: "OTP expired. Please request a new OTP.",
      });
    }

    if (otpRecord.attempts >= 5) {
      return res.status(429).json({
        message: "Maximum OTP attempts exceeded. Please request a new OTP.",
      });
    }

    const isValid = await bcrypt.compare(String(otp), otpRecord.otp);

    if (!isValid) {
      await OTP.updateOne({ _id: otpRecord._id }, { $inc: { attempts: 1 } });

      return res.status(400).json({
        message: "Invalid OTP",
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

    if (!doctor) {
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

    const isPasswordValid = await bcrypt.compare(password, doctor.password);

    if (!isPasswordValid) {
      return res.status(401).json({
        message: "Invalid email or password",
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

    const otpRecord = await OTP.findOne({
      doctor: doctor._id,
      purpose: "login",
    });

    if (!otpRecord || otpRecord.expiresAt <= new Date()) {
      return res.status(400).json({
        message: "OTP expired. Please request a new OTP.",
      });
    }

    if (otpRecord.attempts >= 5) {
      return res.status(429).json({
        message: "Maximum OTP attempts exceeded. Request a new OTP.",
      });
    }

    const isValid = await bcrypt.compare(String(otp), otpRecord.otp);

    if (!isValid) {
      await OTP.updateOne({ _id: otpRecord._id }, { $inc: { attempts: 1 } });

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
