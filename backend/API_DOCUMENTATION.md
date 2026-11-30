# Backend API Documentation

Base URL:

```text
http://localhost:5000
```

All JSON responses use this general format:

```json
{
  "message": "Human-readable result",
  "errors": ["Optional validation or error details"]
}
```

## Postman Setup

Create an environment named `single-profile-solution` with these variables:

| Variable       | Initial value           | Purpose                        |
| -------------- | ----------------------- | ------------------------------ |
| `baseUrl`      | `http://localhost:5000` | Server base URL                |
| `accessToken`  | empty                   | JWT returned by login          |
| `testEmail`    | `user@example.com`      | Email used in test requests    |
| `testPassword` | `Password123`           | Password used in test requests |

Set the Bearer token in protected requests:

- Authorization type: `Bearer Token`
- Token: `{{accessToken}}`

Or set the header manually:

```http
Authorization: Bearer {{accessToken}}
```

After the login request, store the token with a Postman test script:

```javascript
const body = pm.response.json();
if (body.token) {
  pm.environment.set("accessToken", body.token);
}
```

## 1. Health Check

### GET `/health`

Checks whether the server is running.

Authentication: Not required

Response `200 OK`:

```json
{
  "status": "ok"
}
```

Postman example:

```http
GET {{baseUrl}}/health
```

## 2. Registration

### POST `/auth/register`

Creates an unverified user and sends an email-verification OTP.

Authentication: Not required

Request body:

```json
{
  "name": "Test User",
  "email": "user@example.com",
  "password": "Password123"
}
```

Validation:

- `name` must contain 2 to 50 characters.
- `email` must be a valid email address.
- `password` must have at least 8 characters.
- `password` must contain a letter.
- `password` must contain a number.

Response `201 Created`:

```json
{
  "message": "registration successful; verify your email with the OTP",
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "user@example.com",
    "isVerified": false,
    "createdAt": "timestamp",
    "updatedAt": "timestamp"
  }
}
```

Errors:

- `400` - Validation failure.
- `409` - Email already exists.
- `429` - Too many registration OTP requests.

## 3. Verify Email

### POST `/auth/verify-email`

Verifies a newly registered account using the 6-digit OTP.

Authentication: Not required

Request body:

```json
{
  "email": "{{testEmail}}",
  "otp": "123456"
}
```

Response `200 OK`:

```json
{
  "message": "email verified successfully",
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "user@example.com",
    "isVerified": true,
    "createdAt": "timestamp",
    "updatedAt": "timestamp"
  }
}
```

Errors:

- `400` - Invalid or expired OTP.
- `409` - Email is already verified.
- `423` - Too many invalid OTP attempts.
- `429` - Too many OTP requests.

## 4. Resend Email Verification OTP

### POST `/auth/resend-verification`

Generates a new verification OTP for an unverified account.

Authentication: Not required

Request body:

```json
{
  "email": "{{testEmail}}"
}
```

Response `200 OK`:

```json
{
  "message": "verification OTP sent"
}
```

Errors:

- `409` - Email is already verified.
- `429` - Resend cooldown or OTP rate limit reached.

For security, unknown emails are not disclosed by verification and password-reset flows.

## 5. Login

### POST `/auth/login`

Authenticates a verified user and returns a JWT access token.

Authentication: Not required

Request body:

```json
{
  "email": "{{testEmail}}",
  "password": "{{testPassword}}"
}
```

Response `200 OK`:

```json
{
  "message": "login successful",
  "token": "jwt-access-token",
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "user@example.com",
    "isVerified": true,
    "createdAt": "timestamp",
    "updatedAt": "timestamp"
  }
}
```

Errors:

- `400` - Invalid email or missing password.
- `401` - Invalid credentials.
- `403` - Email is not verified.
- `429` - Too many login attempts.

## 6. Forgot Password

### POST `/auth/forgot-password`

Requests a password-reset OTP. The response intentionally does not reveal whether the email is registered.

Authentication: Not required

Request body:

```json
{
  "email": "{{testEmail}}"
}
```

Response `200 OK`:

```json
{
  "message": "If an account exists for this email, a password reset OTP was sent"
}
```

Errors:

- `400` - Invalid email address.
- `429` - Too many OTP requests.

## 7. Reset Password

### POST `/auth/reset-password`

Resets the password with a valid password-reset OTP.

Authentication: Not required

Request body:

```json
{
  "email": "{{testEmail}}",
  "otp": "123456",
  "password": "NewPassword123",
  "confirmPassword": "NewPassword123"
}
```

Validation:

- OTP must contain exactly 6 digits.
- New password must have at least 8 characters.
- New password must contain a letter and a number.
- Confirmation must match the password.

Response `200 OK`:

```json
{
  "message": "password reset successfully"
}
```

Errors:

- `400` - Invalid or expired OTP or invalid password.
- `423` - Too many invalid OTP attempts.
- `429` - Too many OTP requests.

A successful reset increments the user's token version, invalidating existing JWT access tokens.

## 8. Get Current User

### GET `/users/me`

Returns the authenticated user's profile.

Authentication: Required

Headers:

```http
Authorization: Bearer {{accessToken}}
```

Response `200 OK`:

```json
{
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "user@example.com",
    "isVerified": true,
    "createdAt": "timestamp",
    "updatedAt": "timestamp"
  }
}
```

Errors:

- `401` - Missing, invalid, expired, or revoked token.
- `403` - Email is not verified.
- `404` - User no longer exists.

## 9. Update Profile

### PUT `/users/me`

Updates the authenticated user's basic details and/or Naukri-style job profile. A submitted `email` starts an email-change verification flow instead of changing the email immediately.

Authentication: Required

Headers:

```http
Authorization: Bearer {{accessToken}}
```

Request body examples:

Update name only:

```json
{
  "name": "Updated Name"
}
```

Update email only:

```json
{
  "email": "new-email@example.com"
}
```

Update name and email:

```json
{
  "name": "Updated Name",
  "email": "new-email@example.com"
}
```

Update basic job-profile details:

```json
{
  "mobile": "+91-9876543210",
  "isMobileVerified": true,
  "currentDesignation": "Senior Software Engineer",
  "currentCompany": "Example Technologies",
  "currentCity": "Bengaluru",
  "currentCountry": "India",
  "totalExperienceYears": 6,
  "totalExperienceMonths": 8,
  "currentSalary": 1800000,
  "salaryCurrency": "INR",
  "noticePeriod": "30 days",
  "headline": "Backend engineer building distributed applications",
  "profileSummary": "Experienced backend engineer with API and cloud architecture expertise.",
  "profileVisibility": "Public",
  "recruiterVisibility": true
}
```

Update resume metadata for demo/testing use:

```json
{
  "resume": {
    "fileUrl": "https://example.com/demo-resume.pdf",
    "originalFileName": "demo-resume.pdf",
    "format": "pdf",
    "fileSize": 245760,
    "storageKey": "demo/resume/demo-resume.pdf",
    "uploadedAt": "2026-11-22T09:30:00.000Z",
    "isPrimary": true
  }
}
```

For this testing phase, resume files are metadata-only. No multipart upload or storage-provider integration is required.

Update key skills:

```json
{
  "keySkills": [
    { "skillName": "JavaScript", "displayOrder": 1 },
    { "skillName": "Node.js", "displayOrder": 2 },
    { "skillName": "MongoDB", "displayOrder": 3 }
  ]
}
```

Update employment history:

```json
{
  "employment": [
    {
      "designation": "Senior Software Engineer",
      "companyName": "Example Technologies",
      "employmentType": "Full-time",
      "workMode": "Hybrid",
      "startDate": "2023-01-01T00:00:00.000Z",
      "currentlyWorking": true,
      "noticePeriod": "30 days",
      "description": "Build and maintain backend services.",
      "topSkills": ["Node.js", "MongoDB", "AWS"],
      "displayOrder": 1
    }
  ]
}
```

Update education:

```json
{
  "education": [
    {
      "level": "Bachelor's",
      "degree": "B.Tech",
      "specialization": "Computer Science",
      "institutionName": "Example Institute",
      "universityOrBoard": "Example University",
      "startYear": 2016,
      "endYear": 2020,
      "gradingSystem": "CGPA",
      "grade": "8.5",
      "courseType": "Full-time",
      "displayOrder": 1
    }
  ]
}
```

Update IT skills:

```json
{
  "itSkills": [
    {
      "skillName": "Node.js",
      "version": "20",
      "lastUsedYear": 2026,
      "experienceYears": 4,
      "experienceMonths": 6,
      "displayOrder": 1
    }
  ]
}
```

Update projects:

```json
{
  "projects": [
    {
      "title": "Single Profile Solution",
      "clientOrOrg": "Personal",
      "location": "Kolkata",
      "workMode": "Remote",
      "startDate": "2026-01-01T00:00:00.000Z",
      "currentlyWorking": true,
      "engagementType": "Full-time",
      "description": "Job-profile simulation platform.",
      "technologiesUsed": ["React", "TypeScript", "Node.js", "MongoDB"],
      "projectUrl": "https://example.com/project",
      "displayOrder": 1
    }
  ]
}
```

Update career profile:

```json
{
  "careerProfile": {
    "currentIndustry": "Software / IT",
    "department": "Engineering",
    "roleCategory": "Software Development",
    "jobRole": "Backend Developer",
    "desiredJobType": "Permanent",
    "desiredEmploymentType": "Full-time",
    "preferredJobRoles": ["Backend Developer", "Software Engineer"],
    "preferredLocations": ["Bengaluru", "Kolkata", "Remote"],
    "preferredSalary": 2200000,
    "currency": "INR",
    "preferredShift": "Flexible"
  }
}
```

Update personal details:

```json
{
  "personalDetails": {
    "gender": "Other",
    "maritalStatus": "Single / Unmarried",
    "dateOfBirth": "1998-06-15T00:00:00.000Z",
    "category": "General",
    "workPermit": ["India"],
    "nationality": "Indian",
    "address": {
      "country": "India",
      "state": "West Bengal",
      "city": "Kolkata",
      "area": "Salt Lake",
      "postalCode": "700091",
      "fullAddress": "Salt Lake, Kolkata"
    },
    "languages": [
      {
        "language": "English",
        "read": "Expert",
        "write": "Expert",
        "speak": "Proficient"
      }
    ],
    "disabilityStatus": "Do not have disability",
    "additionalDiversity": "",
    "hasMilitaryExperience": false,
    "militaryExperienceDetails": "",
    "hasCareerBreak": false,
    "careerBreakStart": null,
    "careerBreakEnd": null,
    "careerBreakReason": ""
  }
}
```

Update accomplishments:

```json
{
  "accomplishments": {
    "onlineProfiles": [
      {
        "platform": "GitHub",
        "url": "https://github.com/example",
        "description": "Open-source repositories"
      }
    ],
    "workSamples": [],
    "researchPublications": [],
    "presentations": [],
    "patents": [],
    "certifications": [
      {
        "name": "AWS Certified Developer",
        "issuingOrganization": "Amazon Web Services",
        "issueDate": "2025-03-01T00:00:00.000Z",
        "expiryDate": "2028-03-01T00:00:00.000Z",
        "credentialId": "CERT-123456",
        "credentialUrl": "https://example.com/certificate"
      }
    ],
    "academicAchievements": [],
    "others": []
  }
}
```

Validation:

- Name must be a non-empty string.
- Email must be valid.
- The email must not belong to another account.
- Array fields must be arrays when supplied.
- Nested enum fields must use the values defined by the User model.
- Date fields must be valid ISO date strings or `null`.
- Numeric experience, salary, and year fields must be valid numbers.
- Sensitive auth fields must not be accepted as profile updates.

Response `200 OK`:

Name update:

```json
{
  "message": "profile updated",
  "user": {
    "_id": "mongo-user-id",
    "name": "Updated Name",
    "email": "user@example.com",
    "isVerified": true
  }
}
```

Email change:

```json
{
  "message": "profile updated; verify the pending email address",
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "user@example.com",
    "isVerified": true
  }
}
```

The current email remains active until the pending email OTP is verified.

## 10. Verify Pending Email Change

### POST `/users/me/email/verify`

Verifies a pending email-address change.

Authentication: Required

Headers:

```http
Authorization: Bearer {{accessToken}}
```

Request body:

```json
{
  "otp": "123456"
}
```

Response `200 OK`:

```json
{
  "message": "email changed successfully",
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "new-email@example.com",
    "isVerified": true
  }
}
```

Errors:

- `400` - No pending email change, invalid OTP, or expired OTP.
- `409` - Pending email is now used by another account.
- `423` - Too many invalid OTP attempts.

## 11. Resend Email Change OTP

### POST `/users/me/email/resend`

Resends the OTP for the user's pending email-address change.

Authentication: Required

Headers:

```http
Authorization: Bearer {{accessToken}}
```

Request body: No body.

Response `200 OK`:

```json
{
  "message": "email change OTP sent"
}
```

Errors:

- `400` - No pending email change.
- `429` - OTP resend cooldown reached.

## 12. Change Password

### PUT `/users/me/password`

Changes the password of the authenticated user and invalidates existing JWTs.

Authentication: Required

Headers:

```http
Authorization: Bearer {{accessToken}}
```

Request body:

```json
{
  "currentPassword": "Password123",
  "password": "NewPassword123",
  "confirmPassword": "NewPassword123"
}
```

Validation:

- Current password is required.
- New password must have at least 8 characters.
- New password must contain a letter and a number.
- Confirmation must match the new password.

Response `200 OK`:

```json
{
  "message": "password changed successfully; existing sessions were invalidated",
  "user": {
    "_id": "mongo-user-id",
    "name": "Test User",
    "email": "user@example.com",
    "isVerified": true
  }
}
```

Errors:

- `400` - Validation failure or incorrect current password.
- `401` - Missing, invalid, expired, or revoked token.
- `404` - User no longer exists.

After a successful password change, use the login endpoint again to obtain a new access token.

## Company Registry

`GET /companies/available` requires a verified user's bearer token and returns only enabled company names and domains for the Job Finder selector. Company registry management and Actor endpoints require a verified user's bearer token and an email listed in `ADMIN_EMAILS`.

| Method   | Endpoint                      | Purpose                                                             |
| -------- | ----------------------------- | ------------------------------------------------------------------- |
| `GET`    | `/companies/available`        | List enabled company names and domains for authenticated users     |
| `GET`    | `/companies`                  | List company sources                                                |
| `POST`   | `/companies`                  | Add a company source                                                |
| `PATCH`  | `/companies/:id`              | Update a company or its enabled state                               |
| `DELETE` | `/companies/:id`              | Remove a company source                                             |
| `POST`   | `/companies/detect-ats`       | Detect an ATS from a domain and create or refresh the source        |
| `POST`   | `/companies/actor-inputs/run` | Run one ATS search and save matching jobs to the signed-in profile's Job Finder results |
| `GET`    | `/companies/actor-inputs`     | Read the 25 most recent ATS scraper runs and raw dataset records    |

Company `categories` must use the shared taxonomy: `software`, `fintech`, `ecommerce`, `ai-ml`, `semiconductor`, `saas`, `startup`, `enterprise`, `product`, or `consulting`. Profile preferences are stored at `careerProfile.preferredCompanyCategories`; company selection returns enabled sources matching any selected category.

The detection request accepts `{ "domain": "razorpay.com", "companyName": "Razorpay", "categories": ["fintech"] }`. `companyName` and `categories` are optional; if omitted, a display name is derived from the domain and categories start empty. Detection runs the configured `ats-finder` actor synchronously, then upserts the result into `jobfinder_company_sources`. Requests are limited to 10 per 15 minutes. The actor accepts a `companies` array and currently detects Greenhouse, Lever, Ashby, Workable, Recruitee, and Rippling. Workday, Oracle, iCIMS, ADP, and Teamtailor are not detectable through this actor; Recruitee is detected but not yet part of this application's supported ATS taxonomy.

Set `ADMIN_EMAILS` to a comma-separated list of verified administrator emails. Set `APIFY_API_TOKEN` to enable ATS detection and scraper runs. Run `npm run seed:companies -- razorpay.com` to test one company before running `npm run seed:companies` for all 25 India seed candidates. The seed command reports detections that fail or are unsupported.

The Admin page's **Run ATS scraper test** action calls Apify only after an administrator selects one enabled, supported company and confirms the action. Each run is capped at five records, and the API is limited to three run requests per 15 minutes. Apify usage charges may apply. Raw dataset items are stored in `jobfinder_actor_runs`; records scoring at least 5 are also normalized, matched against the signed-in user's profile, and linked to a completed Job Finder session. The response includes that `sessionId`, the matched/rejected counts, and the minimum match score. The Admin UI links to the resulting user-facing jobs. An active Job Finder session prevents a second run for the same profile. Opening the Admin page does not start an Actor.

For a manual API run, first obtain a bearer token by logging in as an administrator. Replace `COMPANY_ID` with the MongoDB `_id` from `GET /companies`:

```http
POST {{baseUrl}}/companies/actor-inputs/run
Authorization: Bearer {{accessToken}}
Content-Type: application/json

{
  "companyId": "COMPANY_ID",
  "profileSnapshot": {
    "preferredRoles": ["Software Engineer"],
    "preferredLocations": ["Remote", "Bengaluru"],
    "remoteOnly": false
  }
}
```

The response contains the actual `input` submitted to Apify, `itemCount`, and `rawItems` exactly as returned by the Actor dataset, alongside the linked Job Finder `sessionId` and match counts.

## Job Finder (Authenticated User)

The user-facing Job Finder is available at `/job-finder`. It uses the signed-in
user's saved profile; clients must not supply a `profileId`.

| Method | Endpoint                                   | Purpose                                                                       |
| ------ | ------------------------------------------ | ----------------------------------------------------------------------------- |
| `POST` | `/api/job-finder/search`                   | Queue a profile-based search or return that profile's existing active session |
| `GET`  | `/api/job-finder/sessions/current`         | Get the latest active or completed session                                    |
| `GET`  | `/api/job-finder/sessions/:sessionId`      | Get an owned session's status                                                 |
| `GET`  | `/api/job-finder/sessions/:sessionId/jobs` | Get an owned session and its matching jobs                                    |

`POST /api/job-finder/search` returns `202 Accepted` immediately:

```json
{
  "sessionId": "mongo-search-session-id",
  "status": "QUEUED",
  "reused": false
}
```

The worker loads the saved user profile, freezes roles, locations, categories,
and skills, selects enabled companies matching the user's preferred company
domains or categories, and queues them for the currently supported ATS
scraper, up to `JOB_SEARCH_MAX_COMPANIES` (default 50) and the ATS actor's
company limit. Matching company platforms not supported by the current worker
are reported as session warnings. The current supported company ATS platforms
are Greenhouse, Lever, Workday, iCIMS, ADP, Workable, and Ashby.

The queue is persisted in MongoDB search-session documents and uses a MongoDB
lease so only one worker processes a search at a time across server instances.
It accepts at most 20 waiting, active, delayed, paused, or dependency-waiting
search jobs by default; `JOB_FINDER_MAX_QUEUE_SIZE` can lower that limit.
It starts the Apify actor asynchronously, saves run and dataset IDs immediately
after start, polls for completion, reads dataset pages, normalizes/deduplicates
jobs, and saves profile matches. The worker's wait timeout is at least 15
minutes and is extended to exceed the configured Apify actor timeout. An
ambiguous crash between Apify accepting a start and the run ID being persisted
is reported and not automatically retried, to avoid duplicate paid runs.

Apify usage charges may apply. The UI requires confirmation before queueing.
Repeated requests while a session is active return the same session rather than
queueing a duplicate. Search sessions expire after 30 days; job results expire
after 15 days. MongoDB TTL cleanup is asynchronous.

## Job Search Storage Models

`src/models/search-session.model.js` defines `jobfinder_search_sessions` with a
30-day TTL index on `expiresAt` and an active-profile uniqueness index.
`src/models/job-result.model.js` defines `jobfinder_jobs` with a 15-day TTL
index and a profile/source/external-ID deduplication index. The database
connection initializes both model indexes at startup.

## Status Code Summary

| Status | Meaning                                                    |
| ------ | ---------------------------------------------------------- |
| `200`  | Successful request                                         |
| `201`  | Registration or company creation succeeded                 |
| `400`  | Invalid input or OTP                                       |
| `401`  | Missing or invalid authentication                          |
| `403`  | Authenticated but forbidden                                |
| `404`  | Route, user, or company not found                          |
| `409`  | Duplicate email/domain or state conflict                   |
| `423`  | OTP attempt limit reached                                  |
| `429`  | Login, OTP, ATS detection, or actor-run rate limit reached |
| `502`  | Apify or ATS finder returned an invalid response           |
| `503`  | Apify is not configured or the ATS finder is disabled      |
| `504`  | Apify actor request timed out                              |
| `500`  | Unexpected server error                                    |

## Sensitive Fields

The API does not return:

- Password hashes
- Verification OTP hashes
- Password-reset OTP hashes
- Email-change OTP hashes
- OTP expiration and resend timestamps
- OTP attempt counters
- Pending email addresses
- JWT token versions
- Password-change timestamps

## Required Environment Variables

| Variable                | Required                                    | Description                                                       |
| ----------------------- | ------------------------------------------- | ----------------------------------------------------------------- |
| `PORT`                  | No                                          | Server port; default `5000`                                       |
| `NODE_ENV`              | No                                          | `development` or `production`                                     |
| `MONGODB_URI`           | Production                                  | MongoDB connection string                                         |
| `JWT_SECRET`            | Production                                  | JWT signing secret; at least 32 characters                        |
| `JWT_EXPIRES_IN`        | No                                          | JWT lifetime; default `1h`                                        |
| `OTP_PEPPER`            | Recommended                                 | HMAC key used for OTP hashing                                     |
| `OTP_EXPIRES_MINUTES`   | No                                          | OTP lifetime; default `10`                                        |
| `OTP_RESEND_SECONDS`    | No                                          | OTP resend cooldown; default `60`                                 |
| `OTP_MAX_ATTEMPTS`      | No                                          | Invalid OTP limit; default `5`                                    |
| `CORS_ORIGINS`          | Production                                  | Comma-separated allowed browser origins                           |
| `SMTP_HOST`             | Production                                  | SMTP server hostname                                              |
| `SMTP_PORT`             | No                                          | SMTP port; default `587`                                          |
| `SMTP_SECURE`           | No                                          | Use SMTP TLS; default `false`                                     |
| `SMTP_USER`             | No                                          | SMTP username                                                     |
| `SMTP_PASS`             | No                                          | SMTP password                                                     |
| `EMAIL_FROM`            | No                                          | Sender address                                                    |
| `ADMIN_EMAILS`          | No                                          | Comma-separated verified emails allowed to manage company sources |
| `APIFY_API_TOKEN`       | Required for ATS detection and scraper runs | Apify API token                                                   |
| `APIFY_TIMEOUT_SECONDS` | No                                          | Apify actor timeout in seconds; default `120`                     |
