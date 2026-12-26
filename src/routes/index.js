const express = require("express");

const router = express.Router();

router.use(require("./authRoutes"));
router.use(require("./doctorRoutes"));
router.use(require("./patientRoutes"));
router.use(require("./prescriptionRoutes"));
router.use(require("./miscRoutes"));

module.exports = router;
