require("dotenv").config();

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is not set");

// Comma-separated: one OAuth client ID per platform (web, Android, iOS)
const GOOGLE_CLIENT_IDS = (process.env.GOOGLE_CLIENT_ID || "")
  .split(",")
  .map((id) => id.trim())
  .filter(Boolean);

module.exports = {
  PORT,
  JWT_SECRET,
  GOOGLE_CLIENT_IDS,
  MONGODB_URI: process.env.MONGODB_URI,
};
