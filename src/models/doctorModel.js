const mongoose = require("mongoose");

const educationSchema = new mongoose.Schema(
  {
    degree: {
      type: String,

      trim: true,
    },
    institution: {
      type: String,
      trim: true,
    },
    specialization: {
      type: String,
      trim: true,
    },
    passingYear: {
      type: Number,
    },
  },
  { _id: true },
);

const awardSchema = new mongoose.Schema(
  {
    title: {
      type: String,

      trim: true,
    },
    organization: {
      type: String,
      trim: true,
    },
    year: {
      type: Number,
    },
    description: {
      type: String,
      trim: true,
    },
  },
  { _id: true },
);

const certificateSchema = new mongoose.Schema(
  {
    certificateName: {
      type: String,

      trim: true,
    },
    issuingOrganization: {
      type: String,
      trim: true,
    },
    issueDate: {
      type: Date,
    },
    expiryDate: {
      type: Date,
    },
    certificateUrl: {
      type: String,
      trim: true,
    },
  },
  { _id: true },
);

const doctorSchema = new mongoose.Schema(
  {
    doctorName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    phoneNo: {
      type: String,
      required: true,
    },

    password: {
      type: String,
      // Accounts created through Google sign-in have no password
      required: function () {
        return !this.googleId;
      },
    },

    // Google account identifier (the "sub" claim of the ID token)
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },

    // Doctor verification
    isVerified: {
      type: Boolean,
      default: false,
    },

    // Professional classification
    doctorType: {
      type: String,
      required: true,
      enum: [
        "General Physician",
        "Cardiologist",
        "Dermatologist",
        "Dentist",
        "Pediatrician",
        "Gynecologist",
        "Orthopedic Surgeon",
        "Neurologist",
        "Psychiatrist",
        "Ophthalmologist",
        "ENT Specialist",
        "Urologist",
        "Oncologist",
        "Gastroenterologist",
        "Endocrinologist",
        "Pulmonologist",
        "Nephrologist",
        "Radiologist",
        "Pathologist",
        "Surgeon",
        "Other",
      ],
    },

    // Education and qualifications
    education: {
      type: [educationSchema],
      default: [],
    },

    // Awards and achievements
    awards: {
      type: [awardSchema],
      default: [],
    },

    // Professional certificates
    certificates: {
      type: [certificateSchema],
      default: [],
    },

    // Patient relationships
    patients: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Patient",
      default: [],
    },

    previousPrescriptions: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Prescription",
      default: [],
    },

    // Clinic information
    clinicName: {
      type: String,
      trim: true,
    },

    clinicAddress: {
      addressLine1: { type: String },
      addressLine2: { type: String },
      pincode: { type: String },
      city: { type: String },
      state: { type: String },
    },

    signature: {
      type: String,
    },
  },
  {
    timestamps: true,
    toJSON: {
      // Never send credentials to clients, including when populated
      transform: (doc, ret) => {
        delete ret.password;
        delete ret.googleId;
        return ret;
      },
    },
  },
);

module.exports = mongoose.model("Doctor", doctorSchema);
