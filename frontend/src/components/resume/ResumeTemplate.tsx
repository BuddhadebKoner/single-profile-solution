import type { ResumeData } from "@/types/resume";
import { formatMonthYear } from "@/lib/date-utils";
import "./resume.print.css";

export function ResumeTemplate({ data }: { data: ResumeData }) {
  return (
    <article id="resume-printable" className="resume-template-print">
      <header className="resume-template-header">
        <h1>{data.header.name}</h1>
        <div className="resume-template-contact">
          {data.header.email ? <span>{data.header.email}</span> : null}
          {data.header.phone ? <span>{data.header.phone}</span> : null}
          {data.header.location ? <span>{data.header.location}</span> : null}
          {data.header.github ? <a href={data.header.github}>GitHub</a> : null}
          {data.header.linkedin ? <a href={data.header.linkedin}>LinkedIn</a> : null}
          {data.header.portfolio ? <a href={data.header.portfolio}>Portfolio</a> : null}
        </div>
      </header>

      {data.summary ? (
        <ResumeSection title="Summary">
          <p>{data.summary}</p>
        </ResumeSection>
      ) : null}

      {data.skills.length ? (
        <ResumeSection title="Skills">
          <div className="resume-template-skills">
            {data.skills.map((skill) => <span key={skill}>{skill}</span>)}
          </div>
        </ResumeSection>
      ) : null}

      {data.employment.length ? (
        <ResumeSection title="Work Experience">
          {data.employment.map((job, index) => (
            <div className="resume-template-entry" key={index}>
              <div className="resume-template-entry-heading">
                <strong>{job.company}</strong>
                <span>
                  {formatMonthYear(job.startDate)} – {job.currentlyWorking ? "Present" : formatMonthYear(job.endDate)}
                </span>
              </div>
              <p className="resume-template-role">
                {job.designation}{job.type ? ` · ${job.type}` : ""}
              </p>
              {job.description ? (
                <ul>
                  {job.description.split("\n").filter(Boolean).map((line, lineIndex) => (
                    <li key={lineIndex}>{line.replace(/^[-•]\s*/, "")}</li>
                  ))}
                </ul>
              ) : null}
              {job.topSkills.length ? <p className="resume-template-muted"><strong>Skills:</strong> {job.topSkills.join(", ")}</p> : null}
            </div>
          ))}
        </ResumeSection>
      ) : null}

      {data.projects.length ? (
        <ResumeSection title="Projects">
          {data.projects.map((project, index) => (
            <div className="resume-template-entry" key={index}>
              <div className="resume-template-entry-heading">
                <div>
                  <strong>{project.title}</strong>
                  {project.technologies.length ? <em> · {project.technologies.join(" · ")}</em> : null}
                </div>
                {project.url ? <a href={project.url}>{project.url.replace(/^https?:\/\//, "")}</a> : null}
              </div>
              {project.description ? (
                <ul>
                  {project.description.split("\n").filter(Boolean).map((line, lineIndex) => (
                    <li key={lineIndex}>{line.replace(/^[-•]\s*/, "")}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ))}
        </ResumeSection>
      ) : null}

      {data.education.length ? (
        <ResumeSection title="Education">
          {data.education.map((education, index) => (
            <div className="resume-template-entry resume-template-entry-row" key={index}>
              <div>
                <strong>{education.institution}</strong>
                {education.university ? <p className="resume-template-muted">{education.university}</p> : null}
                {education.degree ? <p className="resume-template-role">{education.degree}</p> : null}
                {education.grade ? <p className="resume-template-muted">{education.gradingSystem || "Grade"}: {education.grade}</p> : null}
              </div>
              <span>{[education.startYear, education.endYear].filter(Boolean).join(" – ")}</span>
            </div>
          ))}
        </ResumeSection>
      ) : null}

      {data.certifications.length ? (
        <ResumeSection title="Certifications">
          {data.certifications.map((certification, index) => (
            <div className="resume-template-entry-heading" key={index}>
              <strong>{certification.name}</strong>
              <span>{certification.issuer}</span>
            </div>
          ))}
        </ResumeSection>
      ) : null}
    </article>
  );
}

function ResumeSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="resume-template-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}
