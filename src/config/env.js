require("dotenv").config();

const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) throw new Error("JWT_SECRET is not set");

module.exports = { PORT, JWT_SECRET, MONGODB_URI: process.env.MONGODB_URI };
