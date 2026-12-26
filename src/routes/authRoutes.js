const express = require("express");
const controller = require("../controllers/authController");
const upload = require("../config/cloudinary");

const router = express.Router();

// Signup and email verification
router.post("/signup", upload.single("signature"), controller.signup);

router.post("/verify-signup-otp", controller.verifySignupOTP);

router.post("/resend-signup-otp", controller.resendSignupOTP);

// Password login
router.post("/login", controller.login);

// OTP login
router.post("/request-login-otp", controller.requestLoginOTP);

router.post("/login-with-otp", controller.loginWithOTP);

module.exports = router;
