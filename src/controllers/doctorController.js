const Doctor = require("../models/doctorModel");
const mongoose = require("mongoose");

// Doctors may only change their own account
const isSelf = (req, doctorId) => String(doctorId).toLowerCase() === req.user.id;
const forbidden = (res) =>
  res.status(403).json({ message: "You can only modify your own account" });

exports.getDoctors = async (req, res) => {
  try {
    const doctors = await Doctor.find()
      .populate("patients")
      .populate("previousPrescriptions");
    res.status(200).json(doctors);
  } catch (error) {
    res.status(500).json({ message: "Error fetching doctors", error });
  }
};

exports.getDoctorById = async (req, res) => {
  try {
    const { id } = req.params;

    const doctor = await Doctor.findById(id)
      .populate("patients")
      .populate("previousPrescriptions");

    if (!doctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    res.status(200).json(doctor);
  } catch (error) {
    res.status(500).json({ message: "Error fetching doctor", error });
  }
};

exports.updateDoctor = async (req, res) => {
  try {
    const { doctorId } = req.params;
    if (!isSelf(req, doctorId)) return forbidden(res);

    // Only allow these fields to be updated.
    // Email, phoneNo and password are intentionally excluded.
    const {
      doctorName,
      doctorType,
      clinicName,
      clinicAddress,
      education,
      awards,
      certificates,
    } = req.body;

    const updateData = {};

    if (doctorName !== undefined) updateData.doctorName = doctorName;
    if (doctorType !== undefined) updateData.doctorType = doctorType;
    if (clinicName !== undefined) updateData.clinicName = clinicName;
    if (clinicAddress !== undefined) updateData.clinicAddress = clinicAddress;
    if (education !== undefined) updateData.education = education;
    if (awards !== undefined) updateData.awards = awards;
    if (certificates !== undefined) updateData.certificates = certificates;

    if (Object.keys(updateData).length === 0) {
      return res.status(400).json({
        message: "No valid profile fields provided for update",
      });
    }

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { $set: updateData },
      {
        returnDocument: "after",
        runValidators: true,
      },
    ).select("-password");

    if (!updatedDoctor) {
      return res.status(404).json({
        message: "Doctor not found",
      });
    }

    return res.status(200).json({
      message: "Doctor profile updated successfully",
      updatedDoctor,
    });
  } catch (error) {
    console.error("Update doctor error:", error);

    return res.status(500).json({
      message: "Error updating doctor",
      error: error.message,
    });
  }
};

exports.addPatientByParams = async (req, res) => {
  const { patientId } = req.params;
  const { doctorId } = req.params;
  if (!isSelf(req, doctorId)) return forbidden(res);

  try {
    if (
      !mongoose.Types.ObjectId.isValid(patientId) ||
      !mongoose.Types.ObjectId.isValid(doctorId)
    ) {
      return res.status(400).json({
        message: "Invalid patientId or prescriptionId or doctorId!",
      });
    }

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { $addToSet: { patients: patientId } },
      { returnDocument: "after" },
    );

    if (!updatedDoctor) {
      return res.status(404).json({ message: "Patient not found" });
    }

    res.status(200).json({
      message: "Patient added successfully",
      doctor: updatedDoctor,
    });
  } catch (error) {
    console.error("Error adding prescription:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.addPatient = async (req, res) => {
  const { doctorId } = req.params;
  const { patientId } = req.body;
  if (!isSelf(req, doctorId)) return forbidden(res);

  try {
    if (
      !mongoose.Types.ObjectId.isValid(doctorId) ||
      !mongoose.Types.ObjectId.isValid(patientId)
    ) {
      return res.status(400).json({ message: "Invalid doctorId or patientId" });
    }

    const updatedDoctor = await Doctor.findByIdAndUpdate(
      doctorId,
      { $addToSet: { patients: patientId } },
      { returnDocument: "after" },
    );

    if (!updatedDoctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    res.status(200).json({
      message: "Patient added successfully",
      doctor: updatedDoctor,
    });
  } catch (error) {
    console.error("Error adding patient:", error);
    res.status(500).json({ message: "Server error", error: error.message });
  }
};

exports.deleteDoctor = async (req, res) => {
  try {
    const { id } = req.params;
    if (!isSelf(req, id)) return forbidden(res);

    const deletedDoctor = await Doctor.findByIdAndDelete(id);

    if (!deletedDoctor) {
      return res.status(404).json({ message: "Doctor not found" });
    }

    res.status(200).json({ message: "Doctor deleted successfully" });
  } catch (error) {
    res.status(500).json({ message: "Error deleting doctor", error });
  }
};
