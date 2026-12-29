const Patient = require("../models/patientModel");
const mongoose = require("mongoose");

// parentId (the owning doctor) and previousPrescriptions are left out on
// purpose: clients must not be able to change them here
const EDITABLE_FIELDS = [
  "name",
  "address",
  "age",
  "sex",
  "phone",
  "mail",
  "guardianName",
  "height",
  "weight",
  "pulse",
  "bp",
  "medicalHistory",
];

exports.getPatients = async (req, res) => {
  try {
    const patients = await Patient.find().populate("previousPrescriptions");
    res.status(200).json(patients);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getPatientById = async (req, res) => {
  try {
    const { id } = req.params;
    const patient = await Patient.findById(id).populate(
      "previousPrescriptions",
    );
    if (!patient) {
      return res.status(404).json({ message: "Patient not found" });
    }
    res.status(200).json(patient);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.createPatient = async (req, res) => {
  try {
    const {
      name,
      age,
      sex,
      phone,
      medicalHistory,
      mail,
      address,
      guardianName,
      height,
      weight,
      pulse,
      bp,
    } = req.body;

    const requiredFields = ["name", "age", "sex", "phone"];

    const missingFields = requiredFields.filter((field) => !req.body[field]);

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required fields: ${missingFields.join(", ")}`,
      });
    }

    const requiredAddressFields = ["pincode"];
    const missingAddressFields = requiredAddressFields.filter(
      (field) => !address || !address[field],
    );

    if (missingAddressFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Missing required address fields: ${missingAddressFields.join(
          ", ",
        )}`,
      });
    }

    const newPatient = new Patient({
      name,
      address: {
        addressLine1: address.addressLine1,
        addressLine2: address.addressLine2 || "",
        pincode: address.pincode,
        city: address.city,
        state: address.state,
      },
      age,
      sex,
      phone,
      mail,
      guardianName,
      height,
      weight,
      pulse,
      bp,
      medicalHistory: medicalHistory || [],
      parentId: req.user.id, // the signed-in doctor owns the patient
    });
    await newPatient.save();
    res.status(201).json(newPatient);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.updatePatient = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    for (const field of EDITABLE_FIELDS) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    const updatedPatient = await Patient.findByIdAndUpdate(id, { $set: updates }, {
      returnDocument: "after",
      runValidators: true,
    }).populate("previousPrescriptions");
    if (!updatedPatient) {
      return res.status(404).json({ message: "Patient not found" });
    }
    res.status(200).json(updatedPatient);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.deletePatient = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid patient ID" });
    }
    const deletedPatient = await Patient.findOneAndDelete({
      _id: id,
      parentId: req.user.id,
    });
    if (!deletedPatient) {
      if (await Patient.exists({ _id: id })) {
        return res
          .status(403)
          .json({ message: "Only the parent doctor can delete this patient" });
      }
      return res.status(404).json({ message: "Patient not found" });
    }
    res.status(200).json({ message: "Patient deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
