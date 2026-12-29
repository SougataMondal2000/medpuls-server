require("./config/env");
const express = require("express");
const cors = require("cors");
const bodyParser = require("body-parser");
const routes = require("./routes");

const app = express();
// Set TRUST_PROXY to the number of reverse proxies in front of the app,
// otherwise rate limiting sees every client as the proxy's address
if (process.env.TRUST_PROXY) {
  app.set("trust proxy", Number(process.env.TRUST_PROXY));
}

app.use(cors());
app.use(bodyParser.json());
app.use(routes);

// Keep stack traces and internal details out of error responses
app.use((error, req, res, next) => {
  console.error("Request error:", error);
  if (res.headersSent) return next(error);
  const status =
    error.name === "MulterError" ? 400 : error.status || error.statusCode || 500;
  res.status(status).json({
    message: status < 500 ? "Invalid request" : "Server error",
  });
});

module.exports = app;
