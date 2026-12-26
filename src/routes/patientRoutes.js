const express = require("express");
const controller = require("../controllers/patientController");
const verifyJWT = require("../middlewares/verifyJWT");

const router = express.Router();

router.get("/patients", verifyJWT, controller.getPatients);
router.get("/patients/:id", verifyJWT, controller.getPatientById);
router.post("/patients", verifyJWT, controller.createPatient);
router.put("/patients/:id", verifyJWT, controller.updatePatient);
router.delete("/patients/:id", verifyJWT, controller.deletePatient);

module.exports = router;
