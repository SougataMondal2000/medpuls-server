const Doctor = require("../models/doctorModel");
const Patient = require("../models/patientModel");
const Prescription = require("../models/prescriptionModel");
const mongoose = require("mongoose");
const streamPrescriptionPdf = require("../services/prescriptionPdf");
const { sendPrescriptionEmail } = require("../config/prescriptionMailer");
const summarizePrescriptionAI = require("../services/prescriptionSummary");

exports.addPrescription = async (req, res) => {
  const { patientId } = req.params;
  const { doctorId } = req.params;
  const { prescriptionId } = req.body;

  try {
    if (
      !mongoose.Types.ObjectId.isValid(patientId) ||
      !mongoose.Types.ObjectId.isValid(prescriptionId) ||
      !mongoose.Types.ObjectId.isValid(doctorId)
    ) {
      return res.status(400).json({
        message: "Invalid patientId or prescriptionId or doctorId!",
      });
    }

    if (doctorId.toLowerCase() !== req.user.id) {
      return res
        .status(403)
        .json({ message: "You can only modify your own account" });
    }

    // The prescription must be this doctor's and written for this patient
    const ownsPrescription = await Prescription.exists({
      _id: prescriptionId,
      doctorDetails: req.user.id,
      patientDetails: patientId,
    });
    if (!ownsPrescription) {
      return res
        .status(403)
        .json({ message: "Prescription does not match this doctor and patient" });
    }

    const updatedPatient = await Patient.findByIdAndUpdate(
      patientId,
      { $addToSet: { previousPrescriptions: prescriptionId } },
      { returnDocument: "after" },
    );

    if (!updatedPatient) {
      return res.status(404).json({ message: "Patient not found" });
    }

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { $addToSet: { previousPrescriptions: prescriptionId } },
      { returnDocument: "after" },
    );

    if (!updatedDoctor) {
      return res.status(404).json({ message: "Patient not found" });
    }

    res.status(200).json({
      message: "Prescription added successfully",
      patient: updatedPatient,
      doctor: updatedDoctor,
    });
  } catch (error) {
    console.error("Error adding prescription:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.getPrescriptionsByDoctor = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const matchStage = {};
    if (doctorId) {
      matchStage.doctorDetails = new mongoose.Types.ObjectId(doctorId);
    }

    const pipeline = [
      {
        $match: matchStage,
      },
      {
        $lookup: {
          from: "doctors",
          localField: "doctorDetails",
          foreignField: "_id",
          as: "doctorDetails",
        },
      },
      {
        $unwind: {
          path: "$doctorDetails",
          preserveNullAndEmptyArrays: true,
        },
      },
      // Aggregation skips the model's toJSON, so remove credentials here
      { $project: { "doctorDetails.password": 0, "doctorDetails.googleId": 0 } },
    ];

    const prescriptions = await Prescription.aggregate(pipeline);
    res.status(200).json(prescriptions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPrescriptions = async (req, res) => {
  try {
    const prescriptions = await Prescription.find();
    res.status(200).json(prescriptions);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPrescriptionById = async (req, res) => {
  try {
    const { id } = req.params;
    const prescription = await Prescription.findById(id)
      .populate("patientDetails")
      .populate("doctorDetails");
    if (!prescription) {
      return res.status(404).json({ message: "Prescription not found" });
    }
    res.status(200).json(prescription);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createPrescription = async (req, res) => {
  try {
    const { patientDetails, medicines, description, tests } = req.body;

    const newPrescription = new Prescription({
      patientDetails,
      doctorDetails: req.user.id, // never trust the author from the client
      medicines,
      description,
      tests,
    });

    await newPrescription.save();

    const populatedPrescription = await Prescription.findById(
      newPrescription._id,
    )
      .populate("patientDetails")
      .populate("doctorDetails");

    res.status(201).json(populatedPrescription);

    sendPrescriptionEmail(populatedPrescription)
      .then((result) => {
        if (!result.sent)
          console.warn("Prescription not emailed:", result.reason);
      })
      .catch((error) =>
        console.error("Prescription email failed:", error.message),
      );
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updatePrescription = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    for (const field of ["patientDetails", "medicines", "tests", "description"]) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    const updatedPrescription = await Prescription.findOneAndUpdate(
      { _id: id, doctorDetails: req.user.id },
      { $set: updates },
      { returnDocument: "after", runValidators: true },
    )
      .populate("patientDetails")
      .populate("doctorDetails");
    if (!updatedPrescription) {
      if (await Prescription.exists({ _id: id })) {
        return res.status(403).json({
          message: "Only the prescribing doctor can edit this prescription",
        });
      }
      return res.status(404).json({ message: "Prescription not found" });
    }
    res.status(200).json(updatedPrescription);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deletePrescription = async (req, res) => {
  try {
    const { id } = req.params;
    const deletedPrescription = await Prescription.findOneAndDelete({
      _id: id,
      doctorDetails: req.user.id,
    });
    if (!deletedPrescription) {
      if (await Prescription.exists({ _id: id })) {
        return res.status(403).json({
          message: "Only the prescribing doctor can delete this prescription",
        });
      }
      return res.status(404).json({ message: "Prescription not found" });
    }
    res.status(200).json({ message: "Prescription deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.downloadPrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate("patientDetails")
      .populate("doctorDetails");

    if (!prescription) {
      return res.status(404).json({ error: "Prescription not found" });
    }

    streamPrescriptionPdf(prescription, res);
  } catch (error) {
    console.error("Error generating prescription PDF:", error);
    res.status(500).json({ error: "Failed to generate PDF" });
  }
};

exports.summarizePrescription = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate prescription ID
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        error: "Invalid prescription ID",
      });
    }

    // Fetch prescription
    const prescription = await Prescription.findById(id).lean();

    if (!prescription) {
      return res.status(404).json({
        error: "Prescription not found",
      });
    }

    // Pass original field names to Gemini service
    const prescriptionData = {
      medicines: (prescription.medicines || []).map((medicine) => ({
        drug: medicine.drug || "Not documented",
        dose: medicine.dose || "Not documented",
        frequency: medicine.frequency || "Not documented",
        day: medicine.day || "Not documented",
        remarks: medicine.remarks || "Not documented",
      })),

      tests: prescription.tests || [],

      description: prescription.description || [],
    };

    // Generate AI summary
    const summary = await summarizePrescriptionAI(prescriptionData);

    return res.status(200).json({
      success: true,
      message: "Prescription summarized successfully",
      prescriptionId: id,
      summary,
      disclaimer:
        "AI-generated clinical documentation. The treating doctor must verify all information against the original prescription.",
    });
  } catch (error) {
    console.error("Prescription summarization error:", error);

    return res.status(500).json({
      success: false,
      error: "Failed to summarize prescription",
    });
  }
};
