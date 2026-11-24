import fs from "fs";
import path from "path";
import crypto from "crypto";
import os from "os";
import { spawn } from "child_process";
import PDFDocument from "pdfkit";
import { User } from "../models/user.model.js";

function escapeLatex(value = "") {
  const replacements = {
    "\\": "\\textbackslash{}",
    "&": "\\&",
    "%": "\\%",
    "$": "\\$",
    "#": "\\#",
    "_": "\\_",
    "{": "\\{",
    "}": "\\}",
    "~": "\\textasciitilde{}",
    "^": "\\textasciicircum{}",
  };

  return String(value).replace(/[\\&%$#_{}~^]/g, (character) => replacements[character]);
}

function escapeUrl(value = "") {
  return String(value).replace(/([%#_~^&${}])/g, (character) => {
    const replacements = {
      "%": "\\%",
      "#": "\\#",
      "_": "\\_",
      "~": "\\textasciitilde{}",
      "^": "\\textasciicircum{}",
      "&": "\\&",
      "$": "\\$",
      "{": "\\{",
      "}": "\\}",
    };
    return replacements[character];
  }).replace(/\\/g, "\\textbackslash{}");
}

function formatMonthYear(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

function bullets(description = "") {
  return String(description)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => `  \\item ${escapeLatex(line.replace(/^[-•]\s*/, ""))}`)
    .join("\n");
}

function buildEmploymentBlock(employment = []) {
  return [...employment]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((job) => {
      const endDate = job.currentlyWorking ? "Present" : formatMonthYear(job.endDate);
      const period = [formatMonthYear(job.startDate), endDate].filter(Boolean).join(" -- ");
      const itemBlock = bullets(job.description);

      return `
\\resumeSubheading
  {${escapeLatex(job.companyName)}}{${escapeLatex(period)}}
  {${escapeLatex(job.designation)}${job.employmentType ? ` $\\cdot$ ${escapeLatex(job.employmentType)}` : ""}}{}
${itemBlock ? `\\resumeItemListStart\n${itemBlock}\n\\resumeItemListEnd` : ""}`;
    })
    .join("\n");
}

function buildProjectsBlock(projects = []) {
  return [...projects]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((project) => {
      const technologies = (project.technologiesUsed ?? []).join(" $\\cdot$ ");
      const url = project.projectUrl
        ? `\\href{${escapeUrl(project.projectUrl)}}{Link}`
        : "";
      const itemBlock = bullets(project.description);

      return `
\\resumeProjectHeading
  {\\textbf{${escapeLatex(project.title)}}${technologies ? ` $|$ \\emph{${escapeLatex(technologies)}}` : ""}}{${url}}
${itemBlock ? `\\resumeItemListStart\n${itemBlock}\n\\resumeItemListEnd` : ""}`;
    })
    .join("\n");
}

function buildEducationBlock(education = []) {
  return [...education]
    .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))
    .map((entry) => {
      const institution = entry.institutionName || entry.universityOrBoard || "";
      const degree = [entry.degree, entry.specialization].filter(Boolean).join(" in ");
      const period = [entry.startYear, entry.endYear].filter(Boolean).join(" -- ");
      const grade = entry.grade
        ? `  \\item ${escapeLatex(`${entry.gradingSystem || "Grade"}: ${entry.grade}`)}`
        : "";

      return `
\\resumeSubheading
  {${escapeLatex(institution)}}{${escapeLatex(period)}}
  {\\textit{${escapeLatex(degree)}}}{${escapeLatex(entry.universityOrBoard || "")}}
${grade ? `\\resumeItemListStart\n${grade}\n\\resumeItemListEnd` : ""}`;
    })
    .join("\n");
}

function buildCertificationsBlock(certifications = []) {
  return certifications
    .map((certification) => {
      const issuer = certification.issuingOrganization
        ? ` -- ${escapeLatex(certification.issuingOrganization)}`
        : "";
      const credentialUrl = certification.credentialUrl
        ? ` \\href{${escapeUrl(certification.credentialUrl)}}{Credential}`
        : "";
      return `  \\item \\textbf{${escapeLatex(certification.name)}}${issuer}${credentialUrl}`;
    })
    .join("\n");
}

function fillTemplate(template, user) {
  const profiles = user.accomplishments?.onlineProfiles ?? [];
  const findProfile = (keyword) =>
    profiles.find((profile) =>
      profile.platform?.toLowerCase().includes(keyword)
    )?.url ?? "";

  const employment = buildEmploymentBlock(user.employment);
  const projects = buildProjectsBlock(user.projects);
  const education = buildEducationBlock(user.education);
  const certifications = buildCertificationsBlock(user.accomplishments?.certifications);

  const replacements = {
    NAME: escapeLatex(user.name),
    EMAIL: escapeLatex(user.email),
    PHONE: escapeLatex(user.mobile ?? ""),
    LOCATION: escapeLatex([user.currentCity, user.currentCountry].filter(Boolean).join(", ")),
    GITHUB: escapeUrl(findProfile("github")),
    LINKEDIN: escapeUrl(findProfile("linkedin")),
    PORTFOLIO: escapeUrl(findProfile("portfolio") || findProfile("personal")),
    SUMMARY: escapeLatex(user.profileSummary || user.headline || ""),
    SKILLS: escapeLatex((user.keySkills ?? []).map((skill) => skill.skillName).filter(Boolean).join("  |  ")),
    EMPLOYMENT_BLOCK: employment,
    PROJECTS_BLOCK: projects,
    EDUCATION_BLOCK: education,
    CERTIFICATIONS_BLOCK: certifications,
  };

  let filled = template;
  for (const [key, value] of Object.entries(replacements)) {
    filled = filled.replaceAll(`{{{${key}}}}`, value);
    filled = filled.replaceAll(`{{${key}}}`, value);
  }

  filled = filled.replace(
    /\{\{#if ([A-Z_]+)\}\}([\s\S]*?)\{\{\/if\}\}/g,
    (_match, key, block) => replacements[key]?.trim() ? block : ""
  );

  return filled;
}

function runLatex(binary, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { windowsHide: true });
    let stderr = "";

    child.stderr?.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) return resolve();
      reject(new Error(stderr.trim() || `pdflatex exited with code ${code}`));
    });
  });
}

async function generateFallbackPdf(pdfPath, user) {
  await new Promise((resolve, reject) => {
    const output = fs.createWriteStream(pdfPath);
    const doc = new PDFDocument({ size: "A4", margin: 40, bufferPages: true });
    const ensureSpace = (height = 20) => {
      if (doc.y + height > 800) doc.addPage();
    };
    const heading = (title) => {
      ensureSpace(35);
      doc.moveDown(0.35).font("Helvetica-Bold").fontSize(12).text(title.toUpperCase());
      doc.moveTo(doc.page.margins.left, doc.y).lineTo(555, doc.y).strokeColor("#CBD5E1").stroke();
      doc.moveDown(0.25);
    };
    const text = (value, options = {}) => {
      if (!value) return;
      ensureSpace(options.height ?? 18);
      doc.font(options.bold ? "Helvetica-Bold" : "Helvetica").fontSize(options.size ?? 10).fillColor(options.color ?? "#1F2937")
        .text(String(value), options);
    };
    const bulletLines = (description) => String(description ?? "")
      .split(/\r?\n/)
      .map((line) => line.trim().replace(/^[-•]\s*/, ""))
      .filter(Boolean);

    output.on("finish", resolve);
    output.on("error", reject);
    doc.on("error", reject);
    doc.pipe(output);

    doc.fillColor("#111827").font("Helvetica-Bold").fontSize(22).text(user.name || "", { align: "center" });
    text([user.email, user.mobile, [user.currentCity, user.currentCountry].filter(Boolean).join(", ")].filter(Boolean).join("  |  "), {
      align: "center",
      size: 9,
      color: "#475569",
    });

    const profiles = user.accomplishments?.onlineProfiles ?? [];
    const profileLinks = profiles
      .filter((profile) => profile.url)
      .map((profile) => profile.platform || "Profile")
      .join("  |  ");
    if (profileLinks) text(profileLinks, { align: "center", size: 9, color: "#1D4ED8" });

    if (user.profileSummary || user.headline) {
      heading("Summary");
      text(user.profileSummary || user.headline, { size: 10 });
    }

    if (user.keySkills?.length) {
      heading("Skills");
      text(user.keySkills.map((skill) => skill.skillName).filter(Boolean).join("  |  "));
    }

    if (user.employment?.length) {
      heading("Work Experience");
      for (const job of [...user.employment].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))) {
        ensureSpace(70);
        text(job.companyName || "", { bold: true, size: 10 });
        text([job.designation, job.employmentType].filter(Boolean).join("  |  "), { size: 9, color: "#64748B" });
        text([formatMonthYear(job.startDate), job.currentlyWorking ? "Present" : formatMonthYear(job.endDate)].filter(Boolean).join(" - "), { size: 9 });
        for (const line of bulletLines(job.description)) {
          ensureSpace(16);
          doc.font("Helvetica").fontSize(9).fillColor("#1F2937").text(`• ${line}`, { indent: 12, continued: false });
        }
        doc.moveDown(0.35);
      }
    }

    if (user.projects?.length) {
      heading("Projects");
      for (const project of [...user.projects].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))) {
        ensureSpace(50);
        text(project.title || "", { bold: true });
        if (project.technologiesUsed?.length) text(project.technologiesUsed.join("  |  "), { size: 9, color: "#64748B" });
        if (project.projectUrl) text(project.projectUrl, { size: 9, color: "#1D4ED8", link: project.projectUrl });
        for (const line of bulletLines(project.description)) {
          ensureSpace(16);
          doc.font("Helvetica").fontSize(9).fillColor("#1F2937").text(`• ${line}`, { indent: 12 });
        }
        doc.moveDown(0.35);
      }
    }

    if (user.education?.length) {
      heading("Education");
      for (const entry of [...user.education].sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0))) {
        ensureSpace(45);
        text(entry.institutionName || entry.universityOrBoard || "", { bold: true });
        text([entry.degree, entry.specialization].filter(Boolean).join(" in "), { size: 9, color: "#64748B" });
        text([[entry.startYear, entry.endYear].filter(Boolean).join(" - "), entry.grade ? `${entry.gradingSystem || "Grade"}: ${entry.grade}` : ""].filter(Boolean).join("  |  "), { size: 9 });
      }
    }

    if (user.accomplishments?.certifications?.length) {
      heading("Certifications");
      for (const certification of user.accomplishments.certifications) {
        text([certification.name, certification.issuingOrganization].filter(Boolean).join(" - "), { size: 9 });
      }
    }

    doc.end();
  });
}

export async function generateResume(req, res, next) {
  let tempDir;

  try {
    const templateId = req.body?.templateId === "modern" ? "modern" : "classic";
    const templatePath = path.resolve(process.cwd(), "templates", `${templateId}.tex`);

    if (!fs.existsSync(templatePath)) {
      return res.status(400).json({
        message: "resume template not found",
        errors: ["resume template not found"],
      });
    }

    const user = await User.findById(req.userId);
    if (!user) {
      return res.status(404).json({ message: "user not found", errors: ["user not found"] });
    }

    const template = fs.readFileSync(templatePath, "utf8");
    const filled = fillTemplate(template, user.toObject());

    tempDir = path.join(os.tmpdir(), `resume-${crypto.randomUUID()}`);
    fs.mkdirSync(tempDir, { recursive: true });

    const texPath = path.join(tempDir, "resume.tex");
    const pdfPath = path.join(tempDir, "resume.pdf");
    fs.writeFileSync(texPath, filled, "utf8");

    const args = [
      "-interaction=nonstopmode",
      "-halt-on-error",
      `-output-directory=${tempDir}`,
      texPath,
    ];
    try {
      await runLatex("pdflatex", args);
      await runLatex("pdflatex", args);
    } catch (error) {
      if (error?.code === "ENOENT") {
        await generateFallbackPdf(pdfPath, user.toObject());
      } else {
        throw error;
      }
    }

    if (!fs.existsSync(pdfPath)) {
      return res.status(500).json({
        message: "PDF compilation failed",
        errors: ["PDF compilation failed"],
      });
    }

    const safeName = String(user.name || "resume").replace(/[^\w.-]+/g, "-");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `inline; filename="${safeName}-resume.pdf"`);
    res.setHeader("Cache-Control", "private, no-store");

    const stream = fs.createReadStream(pdfPath);
    stream.on("error", () => {
      if (!res.headersSent) next(new Error("could not stream resume PDF"));
    });
    res.on("close", () => {
      fs.rmSync(tempDir, { recursive: true, force: true });
    });
    stream.pipe(res);
  } catch (error) {
    if (tempDir) fs.rmSync(tempDir, { recursive: true, force: true });

    if (error?.code === "ENOENT") {
      return res.status(503).json({
        message: "PDF generation is unavailable because pdflatex is not installed",
        errors: ["pdflatex is not installed"],
      });
    }

    console.error("LaTeX compile error:", error.message);
    return res.status(500).json({
      message: "failed to generate resume",
      errors: ["failed to generate resume"],
    });
  }
}
