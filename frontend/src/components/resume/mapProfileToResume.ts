import type { User } from "@/features/auth/types/auth.types";
import type { ResumeData } from "@/types/resume";

export function mapProfileToResume(user: User): ResumeData {
  const profiles = user.accomplishments?.onlineProfiles ?? [];
  const findProfile = (keyword: string) =>
    profiles.find((profile) =>
      profile.platform?.toLowerCase().includes(keyword.toLowerCase())
    )?.url ?? null;

  return {
    header: {
      name: user.name,
      email: user.email,
      phone: user.mobile ?? null,
      location: [user.currentCity, user.currentCountry].filter(Boolean).join(", "),
      github: findProfile("github"),
      linkedin: findProfile("linkedin"),
      portfolio: findProfile("portfolio") ?? findProfile("personal"),
    },
    summary: user.profileSummary ?? user.headline ?? null,
    skills: (user.keySkills ?? []).map((skill) => skill.skillName),
    employment: (user.employment ?? [])
      .slice()
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
      .map((employment) => ({
        company: employment.companyName || "",
        designation: employment.designation || "",
        type: employment.employmentType,
        startDate: employment.startDate,
        endDate: employment.endDate,
        currentlyWorking: employment.currentlyWorking ?? false,
        description: employment.description,
        topSkills: employment.topSkills ?? [],
      })),
    projects: (user.projects ?? [])
      .slice()
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
      .map((project) => ({
        title: project.title || "",
        url: project.projectUrl ?? null,
        technologies: project.technologiesUsed ?? [],
        description: project.description,
        startDate: project.startDate,
        endDate: project.endDate,
        currentlyWorking: project.currentlyWorking ?? false,
      })),
    education: (user.education ?? [])
      .slice()
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
      .map((education) => ({
        institution: education.institutionName || education.universityOrBoard || "",
        university: education.universityOrBoard,
        degree: [education.degree, education.specialization].filter(Boolean).join(" in "),
        level: education.level,
        startYear: education.startYear,
        endYear: education.endYear,
        grade: education.grade,
        gradingSystem: education.gradingSystem,
        courseType: education.courseType,
      })),
    certifications: (user.accomplishments?.certifications ?? []).map((certification) => ({
      name: certification.name || "",
      issuer: certification.issuingOrganization,
      date: certification.issueDate,
      url: certification.credentialUrl ?? null,
    })),
  };
}
