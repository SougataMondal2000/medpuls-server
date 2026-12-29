# MedPuls API

Base URL (local): `http://localhost:5000`

**Auth:** "Yes" means send `Authorization: Bearer <token>` (from `POST /login` or `POST /auth/google`, valid 1 hour, rejected once the account is deleted).
Missing token returns 401; invalid or expired returns 403. Bodies are JSON unless noted.

## Auth
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| POST | /signup | No | multipart or JSON: `doctorName`*, `email`*, `phoneNo`*, `password`*, `doctorType`, `clinicName`, `clinicAddress{addressLine1, addressLine2, pincode, city, state}`, file `signature` (jpg/png) | 201 message |
| POST | /verify-signup-otp | No | `email`*, `otp`*, `password`* (the one used at signup) | 200 `token`, `profile` |
| POST | /login | No | `email`*, `password`* | 200 `token`, `profile{id, doctorName, email, phoneNo}` |
| POST | /auth/google | No | `idToken`* (Google ID token); to create an account also `phoneNo`, optional `doctorType`, `clinicName`, `clinicAddress` | 200 `token`, `profile`. 404 `requiresProfile` if no account and no `phoneNo` |

Google sign-in needs `GOOGLE_CLIENT_ID` in `.env` (comma-separated for several platforms); without it the endpoint returns 503. Only Gmail and Google Workspace addresses are accepted.

Auth endpoints are rate limited per IP per 15 minutes (20 sign-in attempts, 5 email-sending requests) and return 429 beyond that. Behind a reverse proxy set `TRUST_PROXY` (usually `1`).

Signing up again with an email that was never verified replaces the earlier signup.

**Requirements:** Node 20.19 or newer, MongoDB server 6 or newer.

**Ownership:** any signed-in doctor can read everything. Writes are restricted: a patient can be deleted only by the parent doctor, a prescription edited or deleted only by its author, and a doctor account changed only by its owner. Violations return 403.

## Doctors
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /doctors | Yes | | 200 all doctors with patients and prescriptions |
| GET | /doctor/:id | Yes | | 200 doctor |
| PATCH | /update-doctor/:id | Yes | `doctorName`, `doctorType`, `clinicName`, `clinicAddress`, `education`, `awards`, `certificates` | 200 `updatedDoctor` |
| DELETE | /doctor/:id | Yes | | 200 message |
| PUT | /add-patient/:doctorId | Yes | `patientId`* | 200 `doctor` |
| PUT | /add-patient/:patientId/:doctorId | Yes | | 200 `doctor` |

## Patients
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /patients | Yes | | 200 all patients |
| GET | /patients/:id | Yes | | 200 patient |
| POST | /patients | Yes | `name`*, `age`*, `sex`*, `phone`*, `address{pincode*, addressLine1, addressLine2, city, state}`, `mail`, `guardianName`, `height`, `weight`, `pulse`, `bp`, `medicalHistory[]` | 201 patient (`parentId` is the signed-in doctor) |
| PUT | /patients/:id | Yes | patient fields (`parentId`, `previousPrescriptions` ignored) | 200 patient |
| DELETE | /patients/:id | Yes | | 200 message |

## Prescriptions
| Method | Path | Auth | Request | Success |
|---|---|---|---|---|
| GET | /get-prescriptions | Yes | | 200 all prescriptions |
| GET | /get-all-prescriptions/:doctorId | Yes | | 200 one doctor's prescriptions |
| GET | /prescriptions/:id | Yes | | 200 prescription with patient and doctor |
| POST | /prescriptions | Yes | `patientDetails`* (id), `medicines[{drug, dose, frequency, day, remarks}]` (all required per item), `tests[]`, `description[]` | 201 prescription |
| PUT | /prescriptions/:id | Yes | `patientDetails`, `medicines`, `tests`, `description` | 200 prescription |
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
| POST | /bulk-add-misc-excel | Yes | multipart `.xlsx` file `file` with columns `name`, `type` | 201 message |
| PUT | /misc/:id | Yes | `name`, `type` | 200 item |
| DELETE | /misc/:id | Yes | | 200 message |

`*` = required
