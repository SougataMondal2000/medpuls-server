const Patient = require("../models/patientModel");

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
      parentId,
      mail,
      address,
      guardianName,
      height,
      weight,
      pulse,
      bp,
    } = req.body;

    const requiredFields = ["name", "age", "sex", "phone", "parentId"];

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
      parentId: parentId,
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
    const updates = req.body;
    const updatedPatient = await Patient.findByIdAndUpdate(id, updates, {
      new: true,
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
    const deletedPatient = await Patient.findByIdAndDelete(id);
    if (!deletedPatient) {
      return res.status(404).json({ message: "Patient not found" });
    }
    res.status(200).json({ message: "Patient deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
