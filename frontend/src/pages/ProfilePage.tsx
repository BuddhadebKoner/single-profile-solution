import { type FormEvent, useEffect, useState } from "react";
import { useAuth } from "@/context/use-auth";
import { useUser } from "@/features/users/hooks/use-user";
import {
  useResendEmailChangeMutation,
  useUpdateProfileMutation,
  useVerifyEmailChangeMutation,
} from "@/features/users/api/user.mutations";
import { queryClient } from "@/config/query-client";
import { queryKeys } from "@/lib/query-keys";
import { getApiErrorMessage } from "@/lib/api-error";
import { FormError } from "@/components/FormError";
import { FormSuccess } from "@/components/FormSuccess";
import type { UpdateProfileInput } from "@/features/users/types/user.types";
import type {
  Education,
  Employment,
  ItSkill,
  Project,
  User,
} from "@/features/auth/types/auth.types";
import { KeySkillsModal } from "@/components/profile/KeySkillsModal";
import { EmploymentModal } from "@/components/profile/EmploymentModal";
import { PersonalDetailsModal } from "@/components/profile/PersonalDetailsModal";
import { BasicInfoModal } from "@/components/profile/BasicInfoModal";
import { ResumeModal } from "@/components/profile/ResumeModal";
import { TextModal } from "@/components/profile/TextModal";
import { EducationModal } from "@/components/profile/EducationModal";
import { ITSkillModal } from "@/components/profile/ITSkillModal";
import { ProjectModal } from "@/components/profile/ProjectModal";
import { CareerProfileModal } from "@/components/profile/CareerProfileModal";
import { AccomplishmentsModal } from "@/components/profile/AccomplishmentsModal";
import { ResumePreviewModal } from "@/components/resume/ResumePreviewModal";

const quickLinks = [
  ["Resume", "resume"],
  ["Resume headline", "headline"],
  ["Key skills", "keyskills"],
  ["Employment", "employment"],
  ["Education", "education"],
  ["IT skills", "itskills"],
  ["Projects", "projects"],
  ["Profile summary", "summary"],
  ["Accomplishments", "accomplishments"],
  ["Career profile", "career"],
  ["Personal details", "personal"],
] as const;

function calcCompletion(user: User): number {
  const checks = [
    Boolean(user.headline),
    Boolean(user.keySkills?.length),
    Boolean(user.employment?.length),
    Boolean(user.education?.length),
    Boolean(user.itSkills?.length),
    Boolean(user.projects?.length),
    Boolean(user.profileSummary),
    Boolean(user.resume?.fileUrl || user.resume?.storageKey),
    Boolean(user.careerProfile?.currentIndustry),
    Boolean(user.personalDetails?.dateOfBirth),
  ];
  return Math.round((checks.filter(Boolean).length / checks.length) * 100);
}

function SectionCard({
  id,
  title,
  action,
  children,
}: {
  id: string;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="profile-card">
      <div className="profile-card-header">
        <h2>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function ProfilePage() {
  const auth = useAuth();
  const { user, isLoading, isError, refetch } = useUser();
  const updateProfile = useUpdateProfileMutation();
  const verifyEmail = useVerifyEmailChangeMutation();
  const resendEmail = useResendEmailChangeMutation();

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [keySkillsModalOpen, setKeySkillsModalOpen] = useState(false);
  const [employmentModalOpen, setEmploymentModalOpen] = useState(false);
  const [editingEmployment, setEditingEmployment] = useState<Employment | undefined>(undefined);
  const [personalModalOpen, setPersonalModalOpen] = useState(false);
  const [basicModalOpen, setBasicModalOpen] = useState(false);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [headlineModalOpen, setHeadlineModalOpen] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [educationModalOpen, setEducationModalOpen] = useState(false);
  const [editingEducation, setEditingEducation] = useState<Education | undefined>(undefined);
  const [itSkillModalOpen, setItSkillModalOpen] = useState(false);
  const [editingItSkill, setEditingItSkill] = useState<ItSkill | undefined>(undefined);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | undefined>(undefined);
  const [careerModalOpen, setCareerModalOpen] = useState(false);
  const [accomplishmentModalKind, setAccomplishmentModalKind] = useState<
    "onlineProfiles" | "workSamples" | "researchPublications" | "presentations" |
    "patents" | "certifications" | "academicAchievements" | "others" | null
  >(null);
  const [editingAccomplishmentIndex, setEditingAccomplishmentIndex] = useState<number | null>(null);
  const [resumePreviewOpen, setResumePreviewOpen] = useState(false);
  const [otp, setOtp] = useState("");

  const [headline, setHeadline] = useState("");
  const [profileSummary, setProfileSummary] = useState("");

  useEffect(() => {
    if (!user) return;
    setHeadline(user.headline || "");
    setProfileSummary(user.profileSummary || "");
  }, [user]);

  async function save(payload: UpdateProfileInput) {
    setError(null);
    setSuccess(null);
    try {
      const result = await updateProfile.mutateAsync(payload);
      auth.setUser(result.user);
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.me() });
      setSuccess(result.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Profile update failed"));
    }
  }

  async function loadSampleProfile() {
    if (
      !window.confirm(
        "Load the Meesho Performance Marketing sample profile? This replaces your saved profile data with sample values."
      )
    ) {
      return;
    }
    const samplePayload: UpdateProfileInput = {
      name: "Aarav Sharma",
      mobile: "+91 9876543210",
      isMobileVerified: true,
      currentDesignation: "Performance Marketing Associate",
      currentCompany: "Northstar Commerce",
      currentCity: "Bangalore",
      currentCountry: "India",
      totalExperienceYears: 3,
      totalExperienceMonths: 11,
      currentSalary: 1800000,
      salaryCurrency: "INR",
      noticePeriod: "30 days",
      headline:
        "Performance Marketing | Creator Acquisition & Activation | Growth Campaigns",
      profileSummary:
        "Sample profile with nearly 4 years of experience managing digital performance campaigns across Meta Ads and Google Ads. Uses campaign data to evaluate results, optimize campaigns, and take corrective action. Experienced in growth experiments, creator acquisition and activation, social and community channels, and cross-functional project coordination.",
      profileVisibility: "Public",
      recruiterVisibility: true,
      resume: {
        fileUrl: "https://example.com/demo-aarav-sharma-resume.pdf",
        originalFileName: "Aarav-Sharma-Performance-Marketing-Resume.pdf",
        format: "pdf",
        fileSize: 245760,
        storageKey: "demo/resumes/aarav-sharma-performance-marketing-resume.pdf",
        uploadedAt: new Date().toISOString(),
        isPrimary: true,
      },
      keySkills: [
        { skillName: "Performance Marketing", displayOrder: 1 },
        { skillName: "Meta Ads", displayOrder: 2 },
        { skillName: "Google Ads", displayOrder: 3 },
        { skillName: "Campaign Analytics", displayOrder: 4 },
        { skillName: "Campaign Optimization", displayOrder: 5 },
        { skillName: "Data-driven Decision Making", displayOrder: 6 },
        { skillName: "Growth Experiments", displayOrder: 7 },
        { skillName: "Creator Acquisition", displayOrder: 8 },
        { skillName: "Creator Activation", displayOrder: 9 },
        { skillName: "Community Growth", displayOrder: 10 },
        { skillName: "Project Management", displayOrder: 11 },
        { skillName: "Cross-functional Collaboration", displayOrder: 12 },
      ],
      employment: [
        {
          designation: "Performance Marketing Associate",
          companyName: "Northstar Commerce",
          employmentType: "Full-time",
          workMode: "Hybrid",
          startDate: "2024-01-01T00:00:00.000Z",
          currentlyWorking: true,
          noticePeriod: "30 days",
          description:
            "Manage performance campaigns across Meta Ads and Google Ads, using campaign data to track acquisition and conversion outcomes.\nRun growth experiments across social and community channels to attract and activate creators.\nReview campaign performance, optimize targeting and creative, and take corrective action to improve results.\nCoordinate with product, operations, technology, creative, and external partners to deliver campaign plans.",
          topSkills: [
            "Meta Ads",
            "Google Ads",
            "Campaign Analytics",
            "Campaign Optimization",
            "Creator Acquisition",
            "Project Management",
          ],
          displayOrder: 1,
        },
        {
          designation: "Digital Marketing Executive",
          companyName: "BrightPath Digital",
          employmentType: "Full-time",
          workMode: "Hybrid",
          startDate: "2023-01-01T00:00:00.000Z",
          endDate: "2023-12-31T00:00:00.000Z",
          currentlyWorking: false,
          description:
            "Supported paid digital campaigns and monitored channel-level performance using campaign analytics.\nHelped plan social and community-led acquisition experiments, campaign assets, and creator outreach.\nCollaborated with marketing and creative teams to identify performance issues and adjust campaign execution.",
          topSkills: [
            "Digital Marketing",
            "Google Ads",
            "Campaign Reporting",
            "Social Media Marketing",
            "Cross-functional Collaboration",
          ],
          displayOrder: 2,
        },
      ],
      education: [
        {
          level: "Bachelor's",
          degree: "Bachelor of Arts",
          specialization: "Mass Communication",
          institutionName: "St. Xavier's College",
          universityOrBoard: "University of Calcutta",
          startYear: 2010,
          endYear: 2014,
          gradingSystem: "CGPA",
          grade: "8.2",
          courseType: "Full-time",
          displayOrder: 1,
        },
      ],
      itSkills: [
        {
          skillName: "Meta Ads Manager",
          version: "Current",
          lastUsedYear: 2026,
          experienceYears: 3,
          experienceMonths: 11,
          displayOrder: 1,
        },
        {
          skillName: "Google Ads",
          version: "Current",
          lastUsedYear: 2026,
          experienceYears: 3,
          experienceMonths: 11,
          displayOrder: 2,
        },
        {
          skillName: "Google Analytics",
          version: "Current",
          lastUsedYear: 2026,
          experienceYears: 3,
          experienceMonths: 0,
          displayOrder: 3,
        },
      ],
      projects: [
        {
          title: "Creator Acquisition & Activation Campaigns",
          clientOrOrg: "Northstar Commerce",
          location: "Bangalore",
          workMode: "Hybrid",
          startDate: "2024-01-01T00:00:00.000Z",
          currentlyWorking: true,
          engagementType: "Full-time",
          description:
            "Designed growth experiments to reach potential creators through social platforms and community groups.\nBuilt creator onboarding and activation materials, including campaign toolkits and playbooks.\nReviewed campaign and funnel data to identify opportunities and adjust creator acquisition activities.",
          technologiesUsed: [
            "Creator Acquisition",
            "Creator Activation",
            "Growth Experiments",
            "Campaign Analytics",
            "Community Growth",
          ],
          projectUrl: "https://example.com/creator-growth-campaigns",
          displayOrder: 1,
        },
        {
          title: "Performance Campaign Optimization",
          clientOrOrg: "BrightPath Digital",
          location: "Bangalore",
          workMode: "Hybrid",
          startDate: "2023-01-01T00:00:00.000Z",
          currentlyWorking: false,
          endDate: "2023-12-31T00:00:00.000Z",
          engagementType: "Full-time",
          description:
            "Supported paid campaigns across Meta Ads and Google Ads, tracking performance against campaign objectives.\nUsed analytics to identify underperforming segments and recommend targeting, creative, and budget adjustments.\nCoordinated campaign execution with marketing and creative stakeholders.",
          technologiesUsed: [
            "Meta Ads",
            "Google Ads",
            "Campaign Analytics",
            "Campaign Optimization",
            "Data-driven Decision Making",
          ],
          projectUrl: "https://example.com/performance-campaign-optimization",
          displayOrder: 2,
        },
      ],
      accomplishments: {
        onlineProfiles: [
          {
            platform: "GitHub",
            url: "https://github.com/aarav-sharma",
            description: "Open-source and portfolio repositories",
          },
          {
            platform: "LinkedIn",
            url: "https://linkedin.com/in/aarav-sharma",
            description: "Professional profile",
          },
          {
            platform: "Portfolio",
            url: "https://aarav.example.com",
            description: "Personal portfolio",
          },
        ],
        workSamples: [
          {
            title: "Creator Acquisition and Activation Playbook",
            url: "https://aarav.example.com/work/creator-growth",
            duration: "2026",
            description: "Sample growth experiments, creator onboarding, and activation toolkit",
          },
        ],
        researchPublications: [],
        presentations: [
          {
            title: "Performance Campaigns and Creator Growth",
            url: "https://example.com/performance-marketing-presentation",
            description: "Sample presentation on campaign analytics, optimization, and creator acquisition",
          },
        ],
        patents: [],
        certifications: [
          {
            name: "Digital Marketing Strategy",
            issuingOrganization: "Digital Marketing Institute",
            issueDate: "2025-03-01T00:00:00.000Z",
            expiryDate: "2028-03-01T00:00:00.000Z",
            credentialId: "DMI-SAMPLE-104529",
            credentialUrl: "https://example.com/digital-marketing-certificate",
          },
        ],
        academicAchievements: [
          {
            title: "Best Integrated Communications Campaign",
            issuingInstitution: "St. Xavier's College",
            achievementDate: "2014-06-01T00:00:00.000Z",
            description: "Sample recognition for an integrated brand storytelling campaign",
          },
        ],
        others: [],
      },
      careerProfile: {
        currentIndustry: "E-commerce",
        department: "Marketing",
        roleCategory: "Marketing",
        jobRole: "Senior Associate - Performance Marketing",
        desiredJobType: "Permanent",
        desiredEmploymentType: "Full-time",
        preferredJobRoles: [
          "Senior Associate - Performance Marketing",
          "Performance Marketing Associate",
        ],
        preferredLocations: ["Bangalore"],
        preferredCompanyCategories: ["ecommerce", "software", "startup", "product"],
        preferredCompanyDomains: ["meesho.com"],
        preferredSalary: 4200000,
        currency: "INR",
        preferredShift: "Flexible",
      },
      personalDetails: {
        gender: "Male",
        maritalStatus: "Single / Unmarried",
        dateOfBirth: "1992-06-15T00:00:00.000Z",
        category: "General",
        workPermit: ["India"],
        nationality: "Indian",
        address: {
          country: "India",
          state: "West Bengal",
          city: "Kolkata",
          area: "Salt Lake",
          postalCode: "700091",
          fullAddress: "Salt Lake, Kolkata, West Bengal",
        },
        languages: [
          { language: "English", read: "Expert", write: "Expert", speak: "Expert" },
          { language: "Hindi", read: "Expert", write: "Proficient", speak: "Expert" },
          { language: "Bengali", read: "Expert", write: "Proficient", speak: "Expert" },
        ],
        disabilityStatus: "Do not have disability",
        hasMilitaryExperience: false,
        militaryExperienceDetails: "",
        hasCareerBreak: false,
        careerBreakStart: undefined,
        careerBreakEnd: undefined,
        careerBreakReason: "",
      },
    };

    await save(samplePayload);
  }

  async function verifyEmailChange(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    try {
      const result = await verifyEmail.mutateAsync({ otp });
      auth.setUser(result.user);
      await queryClient.invalidateQueries({ queryKey: queryKeys.users.me() });
      setSuccess(result.message);
      setOtp("");
    } catch (err) {
      setError(getApiErrorMessage(err, "Email verification failed"));
    }
  }

  async function resendEmailOtp() {
    setError(null);
    try {
      const result = await resendEmail.mutateAsync();
      setSuccess(result.message);
    } catch (err) {
      setError(getApiErrorMessage(err, "Could not resend email OTP"));
    }
  }

  if (isLoading) return <section className="profile-card"><p>Loading profile...</p></section>;
  if (isError) {
    return (
      <section className="profile-card">
        <FormError message="Could not load profile" />
        <button type="button" className="secondary-button" onClick={() => void refetch()}>Retry</button>
      </section>
    );
  }
  if (!user) return null;

  const completion = calcCompletion(user);

  return (
    <div className="profile-layout">
      <aside className="quick-links">
        <h2>Profile</h2>
        {quickLinks.map(([label, id]) => (
          <button
            type="button"
            key={id}
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" })}
          >
            {label}
          </button>
        ))}
      </aside>

      <main className="profile-main">
        <FormError message={error} />
        <FormSuccess message={success} />

        <section className="profile-header-card">
          <div className="completion-ring" style={{ "--completion": `${completion * 3.6}deg` } as React.CSSProperties}>
            <span>{completion}%</span>
          </div>
          <div className="profile-header-info">
            <h1>{user.name}</h1>
            <p>{user.currentDesignation || "Add your designation"} {user.currentCompany ? `at ${user.currentCompany}` : ""}</p>
            <p>{[user.currentCity, user.currentCountry].filter(Boolean).join(", ")}</p>
            <div className="profile-meta">
              <span>{user.totalExperienceYears || 0} yr {user.totalExperienceMonths || 0} mo</span>
              <span>{user.noticePeriod || "Notice period not set"}</span>
              <span>{user.profileVisibility || "Public"} profile</span>
            </div>
          </div>
          <div className="profile-header-actions">
            <button type="button" className="primary-button" onClick={() => setResumePreviewOpen(true)}>Preview profile resume</button>
            <button type="button" className="secondary-button" onClick={() => void loadSampleProfile()} disabled={updateProfile.isPending}>
              {updateProfile.isPending ? "Loading sample..." : "Load Meesho performance marketing sample"}
            </button>
            <button type="button" className="edit-button" onClick={() => setBasicModalOpen(true)}>Edit basic info</button>
          </div>
        </section>

        <SectionCard id="resume" title="Uploaded resume" action={<button type="button" className="edit-button" onClick={() => setResumeModalOpen(true)}>Update resume metadata</button>}>
          {user.resume?.originalFileName ? (
            <div><strong>{user.resume.originalFileName}</strong>{user.resume.fileUrl ? <a href={user.resume.fileUrl} target="_blank" rel="noreferrer"> View demo resume</a> : null}</div>
          ) : <p className="empty-text">Add demo resume metadata.</p>}
        </SectionCard>

        <SectionCard id="headline" title="Resume headline" action={<button type="button" className="edit-button" onClick={() => setHeadlineModalOpen(true)}>Edit</button>}>
          <p>{user.headline || "Add a short professional headline."}</p>
        </SectionCard>

        <SectionCard id="keyskills" title="Key skills" action={<button type="button" className="edit-button" onClick={() => setKeySkillsModalOpen(true)}>Edit</button>}>
          <div className="tag-list">{user.keySkills?.length ? user.keySkills.map((skill, index) => <span key={`${skill.skillName}-${index}`}>{skill.skillName}</span>) : <p className="empty-text">No key skills added.</p>}</div>
        </SectionCard>

        <SectionCard id="employment" title="Employment" action={<button type="button" className="edit-button" onClick={() => {
          setEditingEmployment(undefined);
          setEmploymentModalOpen(true);
        }}>+ Add employment</button>}>
          {user.employment?.length ? (
            <div className="entry-list">
              {user.employment.map((entry, index) => (
                <div className="profile-entry" key={entry._id || index}>
                  <div>
                    <strong>{entry.designation || "Position"}</strong>
                    <p>{entry.companyName || "Company"} · {entry.employmentType || "Employment"}</p>
                  </div>
                  <button type="button" className="edit-button" onClick={() => {
                    setEditingEmployment(entry);
                    setEmploymentModalOpen(true);
                  }}>Edit</button>
                </div>
              ))}
            </div>
          ) : <p className="empty-text">No employment added.</p>}
        </SectionCard>

        <SectionCard id="education" title="Education" action={<button type="button" className="edit-button" onClick={() => { setEditingEducation(undefined); setEducationModalOpen(true); }}>+ Add education</button>}>
          {user.education?.length ? (
            <div className="entry-list">{user.education.map((entry, index) => (
              <div className="profile-entry" key={entry._id || index}>
                <div><strong>{entry.degree || entry.level || "Education"}</strong><p>{entry.institutionName || entry.universityOrBoard || ""}</p></div>
                <button type="button" className="edit-button" onClick={() => { setEditingEducation(entry); setEducationModalOpen(true); }}>Edit</button>
              </div>
            ))}</div>
          ) : <p className="empty-text">No education added.</p>}
        </SectionCard>

        <SectionCard id="itskills" title="IT skills" action={<button type="button" className="edit-button" onClick={() => { setEditingItSkill(undefined); setItSkillModalOpen(true); }}>+ Add details</button>}>
          {user.itSkills?.length ? (
            <div className="entry-list">{user.itSkills.map((entry, index) => (
              <div className="profile-entry" key={index}>
                <div><strong>{entry.skillName}</strong><p>{entry.version ? `Version ${entry.version} · ` : ""}{entry.experienceYears || 0} yr {entry.experienceMonths || 0} mo</p></div>
                <button type="button" className="edit-button" onClick={() => { setEditingItSkill(entry); setItSkillModalOpen(true); }}>Edit</button>
              </div>
            ))}</div>
          ) : <p className="empty-text">No IT skills added.</p>}
        </SectionCard>

        <SectionCard id="projects" title="Projects" action={<button type="button" className="edit-button" onClick={() => { setEditingProject(undefined); setProjectModalOpen(true); }}>+ Add project</button>}>
          {user.projects?.length ? (
            <div className="entry-list">{user.projects.map((entry, index) => (
              <div className="profile-entry" key={index}>
                <div><strong>{entry.title || "Project"}</strong><p>{entry.clientOrOrg || ""}{entry.technologiesUsed?.length ? ` · ${entry.technologiesUsed.join(", ")}` : ""}</p></div>
                <button type="button" className="edit-button" onClick={() => { setEditingProject(entry); setProjectModalOpen(true); }}>Edit</button>
              </div>
            ))}</div>
          ) : <p className="empty-text">No projects added.</p>}
        </SectionCard>

        <SectionCard id="summary" title="Profile summary" action={<button type="button" className="edit-button" onClick={() => setSummaryModalOpen(true)}>Edit</button>}>
          <p>{user.profileSummary || "Add a profile summary."}</p>
        </SectionCard>

        <SectionCard id="accomplishments" title="Accomplishments">
          {([
            ["onlineProfiles", "Online profile"],
            ["workSamples", "Work sample"],
            ["researchPublications", "Research publication"],
            ["presentations", "Presentation"],
            ["patents", "Patent"],
            ["certifications", "Certification"],
            ["academicAchievements", "Academic achievement"],
            ["others", "Other"],
          ] as const).map(([kind, label]) => {
            const items = (user.accomplishments?.[kind] || []) as unknown as Array<Record<string, string>>;
            return (
              <div className="accomplishment-subsection" key={kind}>
                <div className="profile-card-header">
                  <h3>{label}</h3>
                  <button type="button" className="edit-button" onClick={() => { setAccomplishmentModalKind(kind); setEditingAccomplishmentIndex(null); }}>+ Add</button>
                </div>
                {items.length ? items.map((item, index) => (
                  <div className="profile-entry" key={index}>
                    <div><strong>{item.title || item.name || item.platform || label}</strong>{item.url ? <p>{item.url}</p> : null}</div>
                    <button type="button" className="edit-button" onClick={() => { setAccomplishmentModalKind(kind); setEditingAccomplishmentIndex(index); }}>Edit</button>
                  </div>
                )) : <p className="empty-text">No {label.toLowerCase()} added.</p>}
              </div>
            );
          })}
        </SectionCard>

        <SectionCard id="career" title="Career profile" action={<button type="button" className="edit-button" onClick={() => setCareerModalOpen(true)}>Edit</button>}>
          {user.careerProfile?.jobRole || user.careerProfile?.currentIndustry ? <p>{user.careerProfile.jobRole || user.careerProfile.currentIndustry}</p> : <p className="empty-text">Add desired roles, salary, locations, and shift preferences.</p>}
        </SectionCard>

        <SectionCard id="personal" title="Personal details" action={<button type="button" className="edit-button" onClick={() => setPersonalModalOpen(true)}>Edit</button>}>
          {user.personalDetails?.nationality || user.personalDetails?.dateOfBirth ? <p>{user.personalDetails.nationality || "Personal details added"}</p> : <p className="empty-text">Add personal, address, language, and career-break details.</p>}
        </SectionCard>

        <SectionCard id="email" title="Email verification">
          <form className="profile-form" onSubmit={verifyEmailChange}>
            <label>6-digit OTP<input inputMode="numeric" pattern="[0-9]{6}" value={otp} onChange={(event) => setOtp(event.target.value)} /></label>
            <div className="button-row">
              <button className="primary-button" type="submit" disabled={verifyEmail.isPending}>Verify pending email</button>
              <button className="secondary-button" type="button" onClick={resendEmailOtp} disabled={resendEmail.isPending}>Resend OTP</button>
            </div>
          </form>
        </SectionCard>

        <BasicInfoModal
          open={basicModalOpen}
          user={user}
          onClose={() => setBasicModalOpen(false)}
          onSave={(payload) => {
            void save(payload as UpdateProfileInput);
            setBasicModalOpen(false);
          }}
        />
        <ResumeModal
          open={resumeModalOpen}
          value={user.resume}
          onClose={() => setResumeModalOpen(false)}
          onSave={(resumeValue) => {
            void save({ resume: resumeValue });
            setResumeModalOpen(false);
          }}
        />
        <TextModal
          title="Resume headline"
          open={headlineModalOpen}
          label="Headline"
          hint="Mention your role, key technologies, and years of experience."
          value={headline}
          onChange={setHeadline}
          onClose={() => setHeadlineModalOpen(false)}
          onSave={() => {
            void save({ headline });
            setHeadlineModalOpen(false);
          }}
          maxLength={250}
          rows={3}
        />
        <TextModal
          title="Profile summary"
          open={summaryModalOpen}
          label="Profile summary"
          hint="Mention your experience, technologies, achievements, and preferred domain."
          value={profileSummary}
          onChange={setProfileSummary}
          onClose={() => setSummaryModalOpen(false)}
          onSave={() => {
            void save({ profileSummary });
            setSummaryModalOpen(false);
          }}
          maxLength={2000}
          rows={8}
        />
        <KeySkillsModal
          open={keySkillsModalOpen}
          value={(user.keySkills || []).map((skill) => skill.skillName)}
          onClose={() => setKeySkillsModalOpen(false)}
          onSave={(names) => {
            void save({
              keySkills: names.map((skillName, index) => ({
                skillName,
                displayOrder: index + 1,
              })),
            });
            setKeySkillsModalOpen(false);
          }}
        />
        <EmploymentModal
          open={employmentModalOpen}
          entries={user.employment || []}
          editing={editingEmployment}
          onClose={() => {
            setEmploymentModalOpen(false);
            setEditingEmployment(undefined);
          }}
          onSave={(entries) => {
            void save({ employment: entries });
            setEmploymentModalOpen(false);
            setEditingEmployment(undefined);
          }}
        />
        <EducationModal
          open={educationModalOpen}
          entries={user.education || []}
          editing={editingEducation}
          onClose={() => { setEducationModalOpen(false); setEditingEducation(undefined); }}
          onSave={(entries) => {
            void save({ education: entries });
            setEducationModalOpen(false);
            setEditingEducation(undefined);
          }}
        />
        <ITSkillModal
          open={itSkillModalOpen}
          entries={user.itSkills || []}
          editing={editingItSkill}
          onClose={() => { setItSkillModalOpen(false); setEditingItSkill(undefined); }}
          onSave={(entries) => {
            void save({ itSkills: entries });
            setItSkillModalOpen(false);
            setEditingItSkill(undefined);
          }}
        />
        <ProjectModal
          open={projectModalOpen}
          entries={user.projects || []}
          editing={editingProject}
          onClose={() => { setProjectModalOpen(false); setEditingProject(undefined); }}
          onSave={(entries) => {
            void save({ projects: entries });
            setProjectModalOpen(false);
            setEditingProject(undefined);
          }}
        />
        <CareerProfileModal
          open={careerModalOpen}
          value={user.careerProfile || {}}
          onClose={() => setCareerModalOpen(false)}
          onSave={(career) => {
            void save({ careerProfile: career });
            setCareerModalOpen(false);
          }}
        />
        <AccomplishmentsModal
          open={accomplishmentModalKind !== null}
          kind={accomplishmentModalKind}
          editingIndex={editingAccomplishmentIndex}
          accomplishments={user.accomplishments || {}}
          onClose={() => { setAccomplishmentModalKind(null); setEditingAccomplishmentIndex(null); }}
          onSave={(next) => {
            void save({ accomplishments: next });
            setAccomplishmentModalKind(null);
            setEditingAccomplishmentIndex(null);
          }}
        />
        <PersonalDetailsModal
          open={personalModalOpen}
          value={user.personalDetails || {}}
          onClose={() => setPersonalModalOpen(false)}
          onSave={(details) => {
            void save({ personalDetails: details });
            setPersonalModalOpen(false);
          }}
        />
        <ResumePreviewModal
          open={resumePreviewOpen}
          user={user}
          onClose={() => setResumePreviewOpen(false)}
        />
      </main>
    </div>
  );
}
