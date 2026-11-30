export interface User {
  _id: string;
  name: string;
  email: string;
  isVerified: boolean;
  createdAt?: string;
  updatedAt?: string;
  mobile?: string;
  isMobileVerified?: boolean;
  currentDesignation?: string;
  currentCompany?: string;
  currentCity?: string;
  currentCountry?: string;
  totalExperienceYears?: number;
  totalExperienceMonths?: number;
  currentSalary?: number;
  salaryCurrency?: string;
  noticePeriod?: string;
  resume?: ResumeProfile;
  headline?: string;
  keySkills?: KeySkill[];
  employment?: Employment[];
  education?: Education[];
  itSkills?: ItSkill[];
  projects?: Project[];
  profileSummary?: string;
  accomplishments?: Accomplishments;
  careerProfile?: CareerProfile;
  personalDetails?: PersonalDetails;
  profileVisibility?: "Public" | "Private" | "Recruiter Only";
  recruiterVisibility?: boolean;
  profileCompletion?: number;
  lastActiveAt?: string;
}

export interface ResumeProfile {
  fileUrl?: string;
  originalFileName?: string;
  format?: "pdf" | "doc" | "docx" | "rtf";
  fileSize?: number;
  storageKey?: string;
  uploadedAt?: string;
  isPrimary?: boolean;
}

export interface KeySkill {
  skillName: string;
  displayOrder?: number;
}

export interface Employment {
  _id?: string;
  designation?: string;
  companyName?: string;
  employmentType?:
    "Full-time" | "Part-time" | "Freelance" | "Internship" | "Contract";
  workMode?: "Onsite" | "Remote" | "Hybrid";
  startDate?: string;
  currentlyWorking?: boolean;
  endDate?: string;
  noticePeriod?: string;
  description?: string;
  topSkills?: string[];
  displayOrder?: number;
}

export interface Education {
  _id?: string;
  level?:
    | "Class X"
    | "Class XII"
    | "Diploma"
    | "Bachelor's"
    | "Master's"
    | "Doctorate"
    | "Other";
  degree?: string;
  specialization?: string;
  institutionName?: string;
  universityOrBoard?: string;
  startYear?: number;
  endYear?: number;
  gradingSystem?: "Percentage" | "CGPA" | "GPA";
  grade?: string;
  courseType?: "Full-time" | "Part-time" | "Distance";
  displayOrder?: number;
}

export interface ItSkill {
  skillName: string;
  version?: string;
  lastUsedYear?: number;
  experienceYears?: number;
  experienceMonths?: number;
  displayOrder?: number;
}

export interface Project {
  title?: string;
  clientOrOrg?: string;
  location?: string;
  workMode?: "Onsite" | "Remote" | "Hybrid";
  startDate?: string;
  endDate?: string;
  currentlyWorking?: boolean;
  engagementType?: "Full-time" | "Part-time" | "Freelance";
  description?: string;
  technologiesUsed?: string[];
  projectUrl?: string;
  displayOrder?: number;
}

export interface Accomplishments {
  onlineProfiles?: Array<{
    platform?: string;
    url?: string;
    description?: string;
  }>;
  workSamples?: Array<{
    title?: string;
    url?: string;
    duration?: string;
    description?: string;
  }>;
  researchPublications?: Array<{
    title?: string;
    url?: string;
    publisher?: string;
    publicationDate?: string;
    description?: string;
  }>;
  presentations?: Array<{ title?: string; url?: string; description?: string }>;
  patents?: Array<{
    title?: string;
    patentNumber?: string;
    filingDate?: string;
    status?: string;
    description?: string;
  }>;
  certifications?: Array<{
    name?: string;
    issuingOrganization?: string;
    issueDate?: string;
    expiryDate?: string;
    credentialId?: string;
    credentialUrl?: string;
  }>;
  academicAchievements?: Array<{
    title?: string;
    issuingInstitution?: string;
    achievementDate?: string;
    description?: string;
  }>;
  others?: Array<{ title?: string; description?: string; url?: string }>;
}

export interface CareerProfile {
  currentIndustry?: string;
  department?: string;
  roleCategory?: string;
  jobRole?: string;
  desiredJobType?: "Permanent" | "Contractual" | "Both";
  desiredEmploymentType?: "Full-time" | "Part-time" | "Both";
  preferredJobRoles?: string[];
  preferredLocations?: string[];
  preferredCompanyCategories?: CompanyCategory[];
  preferredCompanyDomains?: string[];
  preferredSalary?: number;
  currency?: string;
  preferredShift?: "Day" | "Night" | "Flexible";
}

export type CompanyCategory =
  | "software"
  | "fintech"
  | "ecommerce"
  | "ai-ml"
  | "semiconductor"
  | "saas"
  | "startup"
  | "enterprise"
  | "product"
  | "consulting";

export interface PersonalDetails {
  gender?: "Male" | "Female" | "Other" | "Prefer not to say";
  maritalStatus?: "Single / Unmarried" | "Married" | "Divorced" | "Widowed";
  dateOfBirth?: string;
  category?: string;
  workPermit?: string[];
  nationality?: string;
  address?: {
    country?: string;
    state?: string;
    city?: string;
    area?: string;
    postalCode?: string;
    fullAddress?: string;
  };
  languages?: Array<{
    language?: string;
    read?: "Basic" | "Proficient" | "Expert";
    write?: "Basic" | "Proficient" | "Expert";
    speak?: "Basic" | "Proficient" | "Expert";
  }>;
  disabilityStatus?: string;
  additionalDiversity?: string;
  hasMilitaryExperience?: boolean;
  militaryExperienceDetails?: string;
  hasCareerBreak?: boolean;
  careerBreakStart?: string;
  careerBreakEnd?: string;
  careerBreakReason?: string;
}

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface OtpInput {
  email: string;
  otp: string;
}

export interface EmailInput {
  email: string;
}

export interface ResetPasswordInput {
  email: string;
  otp: string;
  password: string;
  confirmPassword: string;
}

export interface RegisterResponse {
  message: string;
  user: User;
}

export interface VerifyEmailResponse {
  message: string;
  user: User;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: User;
}
