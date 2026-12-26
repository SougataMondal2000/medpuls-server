const express = require("express");
const controller = require("../controllers/doctorController");
const verifyJWT = require("../middlewares/verifyJWT");

const router = express.Router();

router.get("/doctors", verifyJWT, controller.getDoctors);
router.get("/doctor/:id", verifyJWT, controller.getDoctorById);
router.patch("/update-doctor/:doctorId", verifyJWT, controller.updateDoctor);
router.put(
  "/add-patient/:patientId/:doctorId",
  verifyJWT,
  controller.addPatientByParams,
);
router.put("/add-patient/:doctorId", verifyJWT, controller.addPatient);
router.delete("/doctor/:id", verifyJWT, controller.deleteDoctor);

module.exports = router;
