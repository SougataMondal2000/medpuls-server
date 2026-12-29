const { rateLimit } = require("express-rate-limit");

// Counts per IP address, in memory, over a 15 minute window
const limiter = (limit) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: "draft-7",
    legacyHeaders: false,
    message: { message: "Too many requests. Please try again later." },
  });

module.exports = {
  // Password, OTP and Google sign-in attempts
  authLimiter: limiter(20),
  // Endpoints that send an email
  emailLimiter: limiter(5),
};
