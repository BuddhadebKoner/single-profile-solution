export interface ResumeHeader {
  name: string;
  email: string;
  phone: string | null;
  location: string;
  github: string | null;
  linkedin: string | null;
  portfolio: string | null;
}

export interface ResumeEmployment {
  company: string;
  designation: string;
  type?: string;
  startDate?: string;
  endDate?: string;
  currentlyWorking: boolean;
  description?: string;
  topSkills: string[];
}

export interface ResumeProject {
  title: string;
  url: string | null;
  technologies: string[];
  description?: string;
  startDate?: string;
  endDate?: string;
  currentlyWorking: boolean;
}

export interface ResumeEducation {
  institution: string;
  university?: string;
  degree: string;
  level?: string;
  startYear?: number;
  endYear?: number;
  grade?: string;
  gradingSystem?: string;
  courseType?: string;
}

export interface ResumeCertification {
  name: string;
  issuer?: string;
  date?: string;
  url: string | null;
}

export interface ResumeData {
  header: ResumeHeader;
  summary: string | null;
  skills: string[];
  employment: ResumeEmployment[];
  projects: ResumeProject[];
  education: ResumeEducation[];
  certifications: ResumeCertification[];
}
