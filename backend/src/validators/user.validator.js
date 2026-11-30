import { COMPANY_CATEGORIES } from "../constants/company.constants.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateCreateUser(req, res, next) {
  const { name, email, password } = req.body;
  const errors = [];

  if (!name || typeof name !== "string" || !name.trim()) {
    errors.push("name is required");
  }
  if (!email || !EMAIL_RE.test(email)) {
    errors.push("a valid email is required");
  }
  if (!password || typeof password !== "string" || password.length < 6) {
    errors.push("password must be at least 6 characters");
  }

  if (errors.length) {
    return res.status(400).json({ errors });
  }
  next();
}

export function validateUpdateUser(req, res, next) {
  const { name, email } = req.body;
  const errors = [];

  if (name !== undefined && (typeof name !== "string" || !name.trim())) {
    errors.push("name must be a non-empty string");
  }
  if (email !== undefined && !EMAIL_RE.test(email)) {
    errors.push("email must be valid");
  }
  if (req.body.mobile !== undefined && typeof req.body.mobile !== "string") {
    errors.push("mobile must be a string");
  }
  if (req.body.isMobileVerified !== undefined && typeof req.body.isMobileVerified !== "boolean") {
    errors.push("isMobileVerified must be a boolean");
  }
  if (req.body.profileVisibility !== undefined &&
      !["Public", "Private", "Recruiter Only"].includes(req.body.profileVisibility)) {
    errors.push("profileVisibility is invalid");
  }
  if (req.body.recruiterVisibility !== undefined && typeof req.body.recruiterVisibility !== "boolean") {
    errors.push("recruiterVisibility must be a boolean");
  }

  const stringFields = [
    "currentDesignation", "currentCompany", "currentCity", "currentCountry",
    "noticePeriod", "headline", "profileSummary", "salaryCurrency",
  ];
  stringFields.forEach((field) => {
    if (req.body[field] !== undefined && typeof req.body[field] !== "string") {
      errors.push(`${field} must be a string`);
    }
  });

  const numberFields = [
    "totalExperienceYears", "totalExperienceMonths", "currentSalary",
  ];
  numberFields.forEach((field) => {
    if (req.body[field] !== undefined &&
        (typeof req.body[field] !== "number" || !Number.isFinite(req.body[field]) || req.body[field] < 0)) {
      errors.push(`${field} must be a non-negative number`);
    }
  });

  const arrayFields = ["keySkills", "employment", "education", "itSkills", "projects"];
  arrayFields.forEach((field) => {
    if (req.body[field] !== undefined && !Array.isArray(req.body[field])) {
      errors.push(`${field} must be an array`);
    }
  });
  if (req.body.resume !== undefined && (typeof req.body.resume !== "object" || Array.isArray(req.body.resume))) {
    errors.push("resume must be an object");
  }
  if (req.body.resume?.format !== undefined &&
      !["pdf", "doc", "docx", "rtf"].includes(req.body.resume.format)) {
    errors.push("resume format is invalid");
  }
  if (req.body.accomplishments !== undefined &&
      (typeof req.body.accomplishments !== "object" || Array.isArray(req.body.accomplishments))) {
    errors.push("accomplishments must be an object");
  }
  if (req.body.careerProfile !== undefined &&
      (typeof req.body.careerProfile !== "object" || Array.isArray(req.body.careerProfile))) {
    errors.push("careerProfile must be an object");
  }
  if (req.body.personalDetails !== undefined &&
      (typeof req.body.personalDetails !== "object" || Array.isArray(req.body.personalDetails))) {
    errors.push("personalDetails must be an object");
  }
  if (req.body.careerProfile?.preferredJobRoles !== undefined &&
      !Array.isArray(req.body.careerProfile.preferredJobRoles)) {
    errors.push("careerProfile.preferredJobRoles must be an array");
  }
  if (req.body.careerProfile?.preferredLocations !== undefined &&
      !Array.isArray(req.body.careerProfile.preferredLocations)) {
    errors.push("careerProfile.preferredLocations must be an array");
  }
  if (req.body.careerProfile?.preferredCompanyCategories !== undefined) {
    const categories = req.body.careerProfile.preferredCompanyCategories;
    if (!Array.isArray(categories)) {
      errors.push("careerProfile.preferredCompanyCategories must be an array");
    } else if (categories.some((category) => !COMPANY_CATEGORIES.includes(category))) {
      errors.push("careerProfile.preferredCompanyCategories contains an unsupported category");
    }
  }
  if (req.body.careerProfile?.preferredCompanyDomains !== undefined) {
    const domains = req.body.careerProfile.preferredCompanyDomains;
    if (!Array.isArray(domains)) {
      errors.push("careerProfile.preferredCompanyDomains must be an array");
    } else if (
      domains.length > 20 ||
      domains.some(
        (domain) =>
          typeof domain !== "string" ||
          !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/i.test(
            domain.trim()
          )
      )
    ) {
      errors.push(
        "careerProfile.preferredCompanyDomains must contain up to 20 valid hostnames"
      );
    }
  }

  if (errors.length) {
    return res.status(400).json({ errors });
  }
  if (name !== undefined) req.body.name = name.trim();
  if (email !== undefined) req.body.email = email.trim().toLowerCase();
  next();
}

export function validateChangePassword(req, res, next) {
  const { currentPassword, password, confirmPassword } = req.body;
  const errors = [];
  if (typeof currentPassword !== "string" || !currentPassword) {
    errors.push("currentPassword is required");
  }
  if (typeof password !== "string" || password.length < 8) {
    errors.push("password must be at least 8 characters");
  } else {
    if (!/[A-Za-z]/.test(password)) errors.push("password must contain a letter");
    if (!/\d/.test(password)) errors.push("password must contain a number");
  }
  if (password !== confirmPassword) errors.push("password confirmation does not match");
  if (errors.length) return res.status(400).json({ message: "validation failed", errors });
  next();
}

export function validateOtp(req, res, next) {
  if (typeof req.body.otp !== "string" || !/^\d{6}$/.test(req.body.otp)) {
    return res.status(400).json({ message: "validation failed", errors: ["otp must be 6 digits"] });
  }
  next();
}
