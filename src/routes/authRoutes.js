const express = require("express");
const controller = require("../controllers/authController");
const upload = require("../config/cloudinary");
const { authLimiter, emailLimiter } = require("../middlewares/rateLimit");

const router = express.Router();

// Signup and email verification
router.post("/signup", emailLimiter, upload.single("signature"), controller.signup);

router.post("/verify-signup-otp", authLimiter, controller.verifySignupOTP);

router.post("/resend-signup-otp", emailLimiter, controller.resendSignupOTP);

// Password login
router.post("/login", authLimiter, controller.login);

// OTP login
router.post("/request-login-otp", emailLimiter, controller.requestLoginOTP);

router.post("/login-with-otp", authLimiter, controller.loginWithOTP);

// Google sign-in
router.post("/auth/google", authLimiter, controller.googleLogin);

module.exports = router;
