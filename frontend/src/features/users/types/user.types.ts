import type {
  Accomplishments,
  CareerProfile,
  Education,
  Employment,
  ItSkill,
  KeySkill,
  PersonalDetails,
  Project,
  ResumeProfile,
  User,
} from "@/features/auth/types/auth.types";

export interface ProfileResponse {
  user: User;
}

export interface UpdateProfileInput {
  name?: string;
  email?: string;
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
}

export interface UpdateProfileResponse {
  message: string;
  user: User;
}

export interface ChangePasswordInput {
  currentPassword: string;
  password: string;
  confirmPassword: string;
}

export interface ChangePasswordResponse {
  message: string;
  user: User;
}