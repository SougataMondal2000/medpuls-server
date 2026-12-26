# MedPuls API

Base URL (local): `http://localhost:5000`

**Auth:** "Yes" means send `Authorization: Bearer <token>` (from `POST /login`, valid 1 hour).
Missing token returns 401; invalid or expired returns 403. Bodies are JSON unless noted.

## Auth
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| POST | /signup | No | multipart or JSON: `doctorName`*, `email`*, `phoneNo`*, `password`*, `clinicName`, `clinicAddress{addressLine1, addressLine2, pincode, city, state}`, file `signature` (jpg/png) | 201 message |
| POST | /login | No | `email`*, `password`* | 200 `token`, `profile{id, doctorName, email, phoneNo}` |

## Doctors
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /doctors | Yes | | 200 all doctors with patients and prescriptions |
| GET | /doctor/:id | Yes | | 200 doctor |
| PUT | /doctor/:id | Yes | `doctorName`, `email`, `phoneNo`, `password` | 200 `updatedDoctor` |
| DELETE | /doctor/:id | Yes | | 200 message |
| PUT | /add-patient/:doctorId | Yes | `patientId`* | 200 `doctor` |
| PUT | /add-patient/:patientId/:doctorId | Yes | | Broken: saves, then returns 500 |

## Patients
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /patients | Yes | | 200 all patients |
| GET | /patients/:id | Yes | | 200 patient |
| POST | /patients | Yes | `name`*, `age`*, `sex`*, `phone`*, `parentId`* (doctor id), `address{pincode*, addressLine1, addressLine2, city, state}`, `mail`, `guardianName`, `height`, `weight`, `pulse`, `bp`, `medicalHistory[]` | 201 patient |
| PUT | /patients/:id | Yes | any patient fields | 200 patient |
| DELETE | /patients/:id | Yes | | 200 message |

## Prescriptions
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /get-prescriptions | Yes | | 200 all prescriptions |
| GET | /get-all-prescriptions/:doctorId | Yes | | 200 one doctor's prescriptions |
| GET | /prescriptions/:id | Yes | | 200 prescription with patient and doctor |
| POST | /prescriptions | Yes | `patientDetails`* (id), `doctorDetails`* (id), `medicines[{drug, dose, frequency, day, remarks}]` (all required per item), `tests[]`, `description[]` | 201 prescription |
| PUT | /prescriptions/:id | Yes | any prescription fields | 200 prescription |
| DELETE | /prescriptions/:id | Yes | | 200 message |
| GET | /prescriptions/download/:id | Yes | | 200 PDF file |
| PUT | /add-prescription/:patientId/:doctorId | Yes | `prescriptionId`* | 200 `patient`, `doctor` |

## Misc (dropdown data)
`type` is one of `drug`, `dose`, `frequency`, `day`, `remarks`, `test`.

| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /misc?type= | Yes | `type` optional | 200 list |
| GET | /misc/:id | Yes | | 200 item |
| GET | /misc-combined-data | **No** | | 200 `miscData` grouped by type |
| POST | /misc | Yes | `name`*, `type`* | 201 item |
| POST | /bulk-add-misc | Yes | array of `{name, type}` | 201 items |
| POST | /bulk-add-misc-excel | Yes | multipart file `file` with columns `name`, `type` | 201 message |
| PUT | /misc/:id | Yes | `name`, `type` | 200 item |
| DELETE | /misc/:id | Yes | | 200 message |

`*` = required
