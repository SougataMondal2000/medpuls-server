require("dotenv").config();

const PORT = process.env.PORT || 5000;
const JWT_SECRET =
  process.env.JWT_SECRET || "23+40FldreX+xJbozW+tYN8Ku/U9v0C14Y9oUSdkw48=";

module.exports = { PORT, JWT_SECRET, MONGODB_URI: process.env.MONGODB_URI };
