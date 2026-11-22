import { useNavigate } from "react-router-dom";
import { useUser } from "@/features/users/hooks/use-user";

function formatMonthYear(value?: string) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function ResumePreviewPage() {
  const navigate = useNavigate();
  const { user, isLoading, isError, refetch } = useUser();

  if (isLoading) return <section className="resume-preview-shell"><p>Loading resume preview...</p></section>;
  if (isError) return (
    <section className="resume-preview-shell">
      <p>Could not load profile data.</p>
      <button type="button" className="secondary-button" onClick={() => void refetch()}>Retry</button>
    </section>
  );
  if (!user) return null;

  const location = [user.currentCity, user.currentCountry].filter(Boolean).join(", ");
  const onlineProfiles = user.accomplishments?.onlineProfiles || [];

  return (
    <div className="resume-preview-page">
      <div className="resume-preview-toolbar">
        <button type="button" className="secondary-button" onClick={() => navigate("/profile")}>Back to profile</button>
        <button type="button" className="primary-button" onClick={() => window.print()}>Print / Save PDF</button>
      </div>

      <article className="resume-template resume-template-modern">
        <header className="resume-template-header">
          <h1>{user.name}</h1>
          {user.currentDesignation ? <p className="resume-role">{user.currentDesignation}</p> : null}
          <div className="resume-contact">
            {user.email ? <span>{user.email}</span> : null}
            {user.mobile ? <span>{user.mobile}</span> : null}
            {location ? <span>{location}</span> : null}
          </div>
          {onlineProfiles.length ? (
            <div className="resume-links">
              {onlineProfiles.map((profile, index) => profile.url ? (
                <a href={profile.url} target="_blank" rel="noreferrer" key={`${profile.platform || "profile"}-${index}`}>
                  {profile.platform || "Profile"}
                </a>
              ) : null)}
            </div>
          ) : null}
        </header>

        {user.profileSummary || user.headline ? (
          <section className="resume-template-section">
            <h2>Summary</h2>
            <p>{user.profileSummary || user.headline}</p>
          </section>
        ) : null}

        {user.keySkills?.length ? (
          <section className="resume-template-section">
            <h2>Skills</h2>
            <p>{user.keySkills.map((skill) => skill.skillName).join("  •  ")}</p>
          </section>
        ) : null}

        {user.employment?.length ? (
          <section className="resume-template-section">
            <h2>Experience</h2>
            {user.employment.map((employment, index) => {
              const start = formatMonthYear(employment.startDate);
              const end = employment.currentlyWorking ? "Present" : formatMonthYear(employment.endDate);
              return (
                <div className="resume-entry" key={employment._id || index}>
                  <div className="resume-entry-heading">
                    <div>
                      <strong>{employment.companyName || "Company"}</strong>
                      {employment.designation ? <p>{employment.designation}</p> : null}
                    </div>
                    <span>{[start, end].filter(Boolean).join(" – ")}</span>
                  </div>
                  {[user.currentCity, user.currentCountry].filter(Boolean).length ? (
                    <p className="resume-location">{[user.currentCity, user.currentCountry].filter(Boolean).join(", ")}</p>
                  ) : null}
                  {employment.workMode ? <p className="resume-location">{employment.workMode}</p> : null}
                  {employment.description ? <p className="resume-description">{employment.description}</p> : null}
                  {employment.topSkills?.length ? <p className="resume-description"><strong>Skills:</strong> {employment.topSkills.join(", ")}</p> : null}
                </div>
              );
            })}
          </section>
        ) : null}

        {user.projects?.length ? (
          <section className="resume-template-section">
            <h2>Projects</h2>
            {user.projects.map((project, index) => (
              <div className="resume-entry" key={index}>
                <div className="resume-entry-heading">
                  <div>
                    <strong>{project.title || "Project"}</strong>
                    {project.technologiesUsed?.length ? <p>{project.technologiesUsed.join(" • ")}</p> : null}
                  </div>
                  {project.projectUrl ? (
                    <a href={project.projectUrl} target="_blank" rel="noreferrer">Link</a>
                  ) : null}
                </div>
                {project.description ? <p className="resume-description">{project.description}</p> : null}
              </div>
            ))}
          </section>
        ) : null}

        {user.education?.length ? (
          <section className="resume-template-section">
            <h2>Education</h2>
            {user.education.map((education, index) => {
              const period = [education.startYear, education.endYear].filter(Boolean).join(" – ");
              return (
                <div className="resume-entry" key={education._id || index}>
                  <div className="resume-entry-heading">
                    <div>
                      <strong>{education.institutionName || education.universityOrBoard || "Institution"}</strong>
                      {education.degree || education.specialization ? (
                        <p>{[education.degree, education.specialization].filter(Boolean).join(" — ")}</p>
                      ) : null}
                    </div>
                    {period ? <span>{period}</span> : null}
                  </div>
                  {education.grade ? <p className="resume-description"><strong>{education.gradingSystem || "Grade"}:</strong> {education.grade}</p> : null}
                </div>
              );
            })}
          </section>
        ) : null}

        {user.accomplishments?.certifications?.length ? (
          <section className="resume-template-section">
            <h2>Certifications</h2>
            {user.accomplishments.certifications.map((certification, index) => (
              <p className="resume-certification" key={index}>
                <strong>{certification.name}</strong>
                {certification.issuingOrganization ? ` — ${certification.issuingOrganization}` : ""}
              </p>
            ))}
          </section>
        ) : null}
      </article>
    </div>
  );
}
