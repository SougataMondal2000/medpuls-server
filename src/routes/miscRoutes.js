const express = require("express");
const controller = require("../controllers/miscController");
const verifyJWT = require("../middlewares/verifyJWT");
const uploadXLSX = require("../middlewares/uploadXLSX");

const router = express.Router();

router.get("/misc", verifyJWT, controller.getMisc);
router.get("/misc/:id", verifyJWT, controller.getMiscById);
router.get("/misc-combined-data", controller.getCombinedData);
router.post("/misc", verifyJWT, controller.createMisc);
router.post("/bulk-add-misc", verifyJWT, controller.bulkAddMisc);
router.post(
  "/bulk-add-misc-excel",
  uploadXLSX.single("file"),
  verifyJWT,
  controller.bulkAddMiscExcel,
);
router.put("/misc/:id", verifyJWT, controller.updateMisc);
router.delete("/misc/:id", verifyJWT, controller.deleteMisc);

module.exports = router;
