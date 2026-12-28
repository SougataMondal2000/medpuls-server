const express = require("express");
const controller = require("../controllers/prescriptionController");
const verifyJWT = require("../middlewares/verifyJWT");

const router = express.Router();

router.put(
  "/add-prescription/:patientId/:doctorId",
  verifyJWT,
  controller.addPrescription,
);
router.get(
  "/get-all-prescriptions/:doctorId",
  verifyJWT,
  controller.getPrescriptionsByDoctor,
);
router.get("/get-prescriptions", verifyJWT, controller.getPrescriptions);
router.get("/prescriptions/:id", verifyJWT, controller.getPrescriptionById);
router.post("/prescriptions", verifyJWT, controller.createPrescription);
router.put("/prescriptions/:id", verifyJWT, controller.updatePrescription);
router.delete("/prescriptions/:id", verifyJWT, controller.deletePrescription);
router.get(
  "/prescriptions/download/:id",
  verifyJWT,
  controller.downloadPrescription,
);
router.post(
  "/prescriptions/:id/summarize",
  verifyJWT,
  controller.summarizePrescription,
);
module.exports = router;
