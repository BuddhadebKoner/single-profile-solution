const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function passwordErrors(password) {
  const errors = [];
  if (typeof password !== "string" || password.length < 8) {
    errors.push("password must be at least 8 characters");
  }
  if (typeof password === "string" && !/[A-Za-z]/.test(password)) {
    errors.push("password must contain a letter");
  }
  if (typeof password === "string" && !/\d/.test(password)) {
    errors.push("password must contain a number");
  }
  return errors;
}

function validateBody(res, errors) {
  if (errors.length) {
    return res.status(400).json({ message: "validation failed", errors });
  }
  return null;
}

export function validateRegister(req, res, next) {
  const { name, email, password } = req.body;
  const errors = [];
  if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 50) {
    errors.push("name must be between 2 and 50 characters");
  }
  if (typeof email !== "string" || !EMAIL_RE.test(email)) {
    errors.push("email must be valid");
  }
  errors.push(...passwordErrors(password));
  const invalid = validateBody(res, errors);
  if (invalid) return invalid;
  req.body = { name: name.trim(), email: email.trim().toLowerCase(), password };
  next();
}

export function validateLogin(req, res, next) {
  const { email, password } = req.body;
  const errors = [];
  if (typeof email !== "string" || !EMAIL_RE.test(email)) errors.push("email must be valid");
  if (typeof password !== "string" || !password) errors.push("password is required");
  const invalid = validateBody(res, errors);
  if (invalid) return invalid;
  req.body = { email: email.trim().toLowerCase(), password };
  next();
}

export function validateEmail(req, res, next) {
  const { email } = req.body;
  if (typeof email !== "string" || !EMAIL_RE.test(email)) {
    return res.status(400).json({
      message: "validation failed",
      errors: ["email must be valid"],
    });
  }
  req.body.email = email.trim().toLowerCase();
  next();
}

export function validateOtp(req, res, next) {
  const { email, otp } = req.body;
  const errors = [];
  if (typeof email !== "string" || !EMAIL_RE.test(email)) errors.push("email must be valid");
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) errors.push("otp must be 6 digits");
  const invalid = validateBody(res, errors);
  if (invalid) return invalid;
  req.body = { email: email.trim().toLowerCase(), otp };
  next();
}

export function validateResetPassword(req, res, next) {
  const { email, otp, password, confirmPassword } = req.body;
  const errors = [];
  if (typeof email !== "string" || !EMAIL_RE.test(email)) errors.push("email must be valid");
  if (typeof otp !== "string" || !/^\d{6}$/.test(otp)) errors.push("otp must be 6 digits");
  errors.push(...passwordErrors(password));
  if (password !== confirmPassword) errors.push("password confirmation does not match");
  const invalid = validateBody(res, errors);
  if (invalid) return invalid;
  req.body = { email: email.trim().toLowerCase(), otp, password };
  next();
}
