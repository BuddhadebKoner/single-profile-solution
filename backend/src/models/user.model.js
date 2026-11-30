import { Schema, model } from "mongoose";
import bcrypt from "bcryptjs";
import { COMPANY_CATEGORIES } from "../constants/company.constants.js";

// ─────────────────────────────────────────────
//  Sub-schemas
// ─────────────────────────────────────────────

const resumeSchema = new Schema(
  {
    fileUrl:          { type: String },
    originalFileName: { type: String },
    format:           { type: String, enum: ["pdf", "doc", "docx", "rtf"] },
    fileSize:         { type: Number },           // bytes
    storageKey:       { type: String },
    uploadedAt:       { type: Date },
    isPrimary:        { type: Boolean, default: true },
  },
  { _id: false }
);

const employmentSchema = new Schema(
  {
    designation:     { type: String, trim: true },
    companyName:     { type: String, trim: true },
    employmentType:  { type: String, enum: ["Full-time", "Part-time", "Freelance", "Internship", "Contract"] },
    workMode:        { type: String, enum: ["Onsite", "Remote", "Hybrid"] },
    startDate:       { type: Date },
    currentlyWorking:{ type: Boolean, default: false },
    endDate:         { type: Date },
    noticePeriod:    { type: String },
    description:     { type: String },
    topSkills:       [{ type: String, trim: true }],
    displayOrder:    { type: Number, default: 0 },
  }
);

const educationSchema = new Schema(
  {
    level: {
      type: String,
      enum: ["Class X", "Class XII", "Diploma", "Bachelor's", "Master's", "Doctorate", "Other"],
    },
    degree:            { type: String, trim: true },
    specialization:    { type: String, trim: true },
    institutionName:   { type: String, trim: true },
    universityOrBoard: { type: String, trim: true },
    startYear:         { type: Number },
    endYear:           { type: Number },
    gradingSystem:     { type: String, enum: ["Percentage", "CGPA", "GPA"] },
    grade:             { type: String },
    courseType:        { type: String, enum: ["Full-time", "Part-time", "Distance"] },
    displayOrder:      { type: Number, default: 0 },
  }
);

const itSkillSchema = new Schema(
  {
    skillName:         { type: String, trim: true, required: true },
    version:           { type: String },
    lastUsedYear:      { type: Number },
    experienceYears:   { type: Number, default: 0 },
    experienceMonths:  { type: Number, default: 0 },
    displayOrder:      { type: Number, default: 0 },
  },
  { _id: false }
);

const projectSchema = new Schema(
  {
    title:              { type: String, trim: true },
    clientOrOrg:        { type: String, trim: true },
    location:           { type: String },
    workMode:           { type: String, enum: ["Onsite", "Remote", "Hybrid"] },
    startDate:          { type: Date },
    endDate:            { type: Date },
    currentlyWorking:   { type: Boolean, default: false },
    engagementType:     { type: String, enum: ["Full-time", "Part-time", "Freelance"] },
    description:        { type: String },
    technologiesUsed:   [{ type: String, trim: true }],
    projectUrl:         { type: String },
    displayOrder:       { type: Number, default: 0 },
  }
);

const accomplishmentsSchema = new Schema(
  {
    onlineProfiles: [
      {
        platform:    { type: String },
        url:         { type: String },
        description: { type: String },
        _id: false,
      },
    ],
    workSamples: [
      {
        title:       { type: String },
        url:         { type: String },
        duration:    { type: String },
        description: { type: String },
        _id: false,
      },
    ],
    researchPublications: [
      {
        title:           { type: String },
        url:             { type: String },
        publisher:       { type: String },
        publicationDate: { type: Date },
        description:     { type: String },
        _id: false,
      },
    ],
    presentations: [
      {
        title:       { type: String },
        url:         { type: String },
        description: { type: String },
        _id: false,
      },
    ],
    patents: [
      {
        title:        { type: String },
        patentNumber: { type: String },
        filingDate:   { type: Date },
        status:       { type: String },
        description:  { type: String },
        _id: false,
      },
    ],
    certifications: [
      {
        name:               { type: String },
        issuingOrganization:{ type: String },
        issueDate:          { type: Date },
        expiryDate:         { type: Date },
        credentialId:       { type: String },
        credentialUrl:      { type: String },
        _id: false,
      },
    ],
    academicAchievements: [
      {
        title:              { type: String },
        issuingInstitution: { type: String },
        achievementDate:    { type: Date },
        description:        { type: String },
        _id: false,
      },
    ],
    others: [
      {
        title:       { type: String },
        description: { type: String },
        url:         { type: String },
        _id: false,
      },
    ],
  },
  { _id: false }
);

const careerProfileSchema = new Schema(
  {
    currentIndustry:      { type: String },
    department:           { type: String },
    roleCategory:         { type: String },
    jobRole:              { type: String },
    desiredJobType:       { type: String, enum: ["Permanent", "Contractual", "Both"] },
    desiredEmploymentType:{ type: String, enum: ["Full-time", "Part-time", "Both"] },
    preferredJobRoles:    [{ type: String, trim: true }],
    preferredLocations:   [{ type: String, trim: true }],
    preferredCompanyCategories: [{ type: String, enum: COMPANY_CATEGORIES }],
    preferredCompanyDomains: [{ type: String, trim: true, lowercase: true }],
    preferredSalary:      { type: Number },
    currency:             { type: String, default: "INR" },
    preferredShift:       { type: String, enum: ["Day", "Night", "Flexible"] },
  },
  { _id: false }
);

const addressSchema = new Schema(
  {
    country:     { type: String },
    state:       { type: String },
    city:        { type: String },
    area:        { type: String },
    postalCode:  { type: String },
    fullAddress: { type: String },
  },
  { _id: false }
);

const languageSchema = new Schema(
  {
    language: { type: String },
    read:     { type: String, enum: ["Basic", "Proficient", "Expert"] },
    write:    { type: String, enum: ["Basic", "Proficient", "Expert"] },
    speak:    { type: String, enum: ["Basic", "Proficient", "Expert"] },
  },
  { _id: false }
);

const personalDetailsSchema = new Schema(
  {
    gender:         { type: String, enum: ["Male", "Female", "Other", "Prefer not to say"] },
    maritalStatus:  { type: String, enum: ["Single / Unmarried", "Married", "Divorced", "Widowed"] },
    dateOfBirth:    { type: Date },
    category:       { type: String },
    workPermit:     [{ type: String }],       // country codes / names
    nationality:    { type: String },
    address:        addressSchema,
    languages:      [languageSchema],
    disabilityStatus:    { type: String, default: "Do not have disability" },
    additionalDiversity: { type: String },
    hasMilitaryExperience:    { type: Boolean, default: false },
    militaryExperienceDetails:{ type: String },
    hasCareerBreak:  { type: Boolean, default: false },
    careerBreakStart:{ type: Date },
    careerBreakEnd:  { type: Date },
    careerBreakReason:{ type: String },
  },
  { _id: false }
);

// ─────────────────────────────────────────────
//  Root User Schema
// ─────────────────────────────────────────────

const userSchema = new Schema(
  {
    // ── Auth ────────────────────────────────────────────────────────────────
    name:       { type: String, required: true, trim: true },
    email:      { type: String, required: true, unique: true, lowercase: true, trim: true },
    password:   { type: String, required: true, select: false },
    isVerified: { type: Boolean, default: false },

    // Email OTP
    otp:            { type: String, select: false },
    otpExpiresAt:   { type: Date,   select: false },
    otpSentAt:      { type: Date,   select: false },
    otpAttempts:    { type: Number, default: 0, select: false },

    // Password-reset OTP
    resetOtp:           { type: String, select: false },
    resetOtpExpiresAt:  { type: Date,   select: false },
    resetOtpSentAt:     { type: Date,   select: false },
    resetOtpAttempts:   { type: Number, default: 0, select: false },

    // Email change
    pendingEmail:               { type: String, lowercase: true, trim: true, select: false },
    pendingEmailOtp:             { type: String, select: false },
    pendingEmailOtpExpiresAt:    { type: Date,   select: false },
    pendingEmailOtpSentAt:       { type: Date,   select: false },
    pendingEmailOtpAttempts:     { type: Number, default: 0, select: false },

    // Session
    tokenVersion:     { type: Number, default: 0, select: false },
    passwordChangedAt:{ type: Date, select: false },

    // ── Basic Profile ────────────────────────────────────────────────────────
    mobile:              { type: String, trim: true },
    isMobileVerified:    { type: Boolean, default: false },
    currentDesignation:  { type: String, trim: true },
    currentCompany:      { type: String, trim: true },
    currentCity:         { type: String, trim: true },
    currentCountry:      { type: String, trim: true, default: "India" },
    totalExperienceYears:{ type: Number, default: 0 },
    totalExperienceMonths:{ type: Number, default: 0 },
    currentSalary:       { type: Number },
    salaryCurrency:      { type: String, default: "INR" },
    noticePeriod:        { type: String },

    // ── Resume ───────────────────────────────────────────────────────────────
    resume: resumeSchema,

    // ── Headline ─────────────────────────────────────────────────────────────
    headline:          { type: String, trim: true },
    headlineUpdatedAt: { type: Date },

    // ── Key Skills ───────────────────────────────────────────────────────────
    keySkills: [
      {
        skillName:    { type: String, trim: true },
        displayOrder: { type: Number, default: 0 },
        _id: false,
      },
    ],

    // ── Employment ───────────────────────────────────────────────────────────
    employment: [employmentSchema],

    // ── Education ────────────────────────────────────────────────────────────
    education: [educationSchema],

    // ── IT Skills ────────────────────────────────────────────────────────────
    itSkills: [itSkillSchema],

    // ── Projects ─────────────────────────────────────────────────────────────
    projects: [projectSchema],

    // ── Profile Summary ──────────────────────────────────────────────────────
    profileSummary:          { type: String },
    profileSummaryUpdatedAt: { type: Date },

    // ── Accomplishments ──────────────────────────────────────────────────────
    accomplishments: accomplishmentsSchema,

    // ── Career Profile ───────────────────────────────────────────────────────
    careerProfile: careerProfileSchema,

    // ── Personal Details ─────────────────────────────────────────────────────
    personalDetails: personalDetailsSchema,

    // ── Profile Metadata ─────────────────────────────────────────────────────
    profileVisibility:    { type: String, enum: ["Public", "Private", "Recruiter Only"], default: "Public" },
    recruiterVisibility:  { type: Boolean, default: true },
    profileCompletion:    { type: Number, default: 0, min: 0, max: 100 },
    lastActiveAt:         { type: Date },
  },
  { timestamps: true }
);

// ─────────────────────────────────────────────
//  Hooks & Methods
// ─────────────────────────────────────────────

userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("password")) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

export const User = model("User", userSchema);