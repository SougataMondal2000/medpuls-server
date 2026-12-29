const jwt = require("jsonwebtoken");
const { JWT_SECRET } = require("../config/env");
const Doctor = require("../models/doctorModel");

const verifyJWT = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    return res.status(401).json({ message: "Authorization header is missing" });
  }

  const token = authHeader.split(" ")[1];

  if (!token) {
    return res.status(401).json({ message: "Token is missing" });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, JWT_SECRET, { algorithms: ["HS256"] });
  } catch (error) {
    return res.status(403).json({ message: "Invalid or expired token" });
  }

  try {
    // A valid signature is not enough: the account must still exist
    if (!(await Doctor.exists({ _id: decoded.id, isVerified: true }))) {
      return res.status(403).json({ message: "Invalid or expired token" });
    }
  } catch (error) {
    return next(error);
  }

  req.user = decoded;
  next();
};

module.exports = verifyJWT;
