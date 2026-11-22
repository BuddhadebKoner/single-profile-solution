import { useEffect, useState } from "react";
import { Modal, MonthYearPicker } from "@/components/profile/ProfilePrimitives";
import type { Accomplishments } from "@/features/auth/types/auth.types";

type AccomplishmentKind =
  | "onlineProfiles" | "workSamples" | "researchPublications" | "presentations"
  | "patents" | "certifications" | "academicAchievements" | "others";

const LABELS: Record<AccomplishmentKind, string> = {
  onlineProfiles: "Online profile",
  workSamples: "Work sample",
  researchPublications: "Research publication",
  presentations: "Presentation",
  patents: "Patent",
  certifications: "Certification",
  academicAchievements: "Academic achievement",
  others: "Other accomplishment",
};

function dateToMonthYear(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : { month: date.getMonth() + 1, year: date.getFullYear() };
}
function monthYearToDate(value: { month: number; year: number } | null) {
  return value ? new Date(value.year, value.month - 1, 1).toISOString() : undefined;
}

export function AccomplishmentsModal({
  open, kind, editingIndex, accomplishments, onClose, onSave,
}: {
  open: boolean;
  kind: AccomplishmentKind | null;
  editingIndex: number | null;
  accomplishments: Accomplishments;
  onClose: () => void;
  onSave: (accomplishments: Accomplishments) => void;
}) {
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [issueDate, setIssueDate] = useState<{ month: number; year: number } | null>(null);
  const [expiryDate, setExpiryDate] = useState<{ month: number; year: number } | null>(null);
  const [noExpiry, setNoExpiry] = useState(false);

  useEffect(() => {
    if (!open || !kind) return;
    const entries = (accomplishments[kind] || []) as unknown as Array<Record<string, unknown>>;
    const existing = editingIndex !== null ? entries[editingIndex] || {} : {};
    setForm(Object.fromEntries(Object.entries(existing).map(([key, value]) => [key, typeof value === "string" ? value : String(value ?? "")])) as Record<string, string | boolean>);
    setIssueDate(dateToMonthYear(typeof existing.issueDate === "string" ? existing.issueDate : undefined));
    setExpiryDate(dateToMonthYear(typeof existing.expiryDate === "string" ? existing.expiryDate : undefined));
    setNoExpiry(!existing.expiryDate);
  }, [open, kind, editingIndex, accomplishments]);

  if (!kind) return null;

  function update(key: string, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit() {
    if (!kind) return;
    const cleaned: Record<string, unknown> = { ...form };
    if (kind === "certifications") {
      cleaned.issueDate = monthYearToDate(issueDate);
      if (!noExpiry) cleaned.expiryDate = monthYearToDate(expiryDate);
      else delete cleaned.expiryDate;
    }
    if (kind === "researchPublications") cleaned.publicationDate = form.publicationDate;
    if (kind === "patents") cleaned.filingDate = form.filingDate;
    if (kind === "academicAchievements") cleaned.achievementDate = form.achievementDate;

    const current = ((accomplishments[kind] || []) as unknown as Record<string, unknown>[]).map((item) => ({ ...item }));
    if (editingIndex !== null) current[editingIndex] = cleaned;
    else current.push(cleaned);
    onSave({ ...accomplishments, [kind]: current });
  }

  function remove() {
    if (!kind || editingIndex === null) return;
    const current = ((accomplishments[kind] || []) as unknown[]).filter((_, index) => index !== editingIndex);
    onSave({ ...accomplishments, [kind]: current });
  }

  const text = (key: string, label: string, type = "text") => (
    <label>{label}<input type={type} value={String(form[key] || "")} onChange={(event) => update(key, event.target.value)} /></label>
  );
  const area = (key: string, label: string, rows = 3) => (
    <label>{label}<textarea rows={rows} value={String(form[key] || "")} onChange={(event) => update(key, event.target.value)} /></label>
  );

  return (
    <Modal title={`${editingIndex !== null ? "Edit" : "Add"} ${LABELS[kind]}`} open={open} onClose={onClose} wide>
      <div className="profile-modal-body">
        {kind === "onlineProfiles" ? (
          <>
            <label>Platform
              <input value={String(form.platform || "")} onChange={(event) => update("platform", event.target.value)} />
              <div className="suggested-skills">{["LinkedIn", "GitHub", "Portfolio", "Behance", "Dribbble"].map((item) => <button type="button" key={item} onClick={() => update("platform", item)}>{item}</button>)}</div>
            </label>
            {text("url", "Profile URL", "url")}
            {area("description", "Description", 2)}
          </>
        ) : null}
        {kind === "workSamples" ? (
          <>{text("title", "Title")}{text("url", "URL", "url")}{text("duration", "Duration")}{area("description", "Description")}</>
        ) : null}
        {kind === "researchPublications" ? (
          <>{text("title", "Title")}{text("url", "URL", "url")}{text("publisher", "Publisher")}{text("publicationDate", "Publication date", "date")}{area("description", "Description")}</>
        ) : null}
        {kind === "presentations" ? (
          <>{text("title", "Title")}{text("url", "URL", "url")}{area("description", "Description")}</>
        ) : null}
        {kind === "patents" ? (
          <>{text("title", "Title")}{text("patentNumber", "Patent number")}{text("filingDate", "Filing date", "date")}{text("status", "Status")}{area("description", "Description")}</>
        ) : null}
        {kind === "certifications" ? (
          <>
            {text("name", "Certification name")}
            {text("issuingOrganization", "Issuing organization")}
            <label>Issue date<MonthYearPicker value={issueDate} onChange={setIssueDate} futureYears={1} /></label>
            <label className="checkbox-row"><input type="checkbox" checked={noExpiry} onChange={(event) => setNoExpiry(event.target.checked)} /> This certification does not expire</label>
            {!noExpiry ? <label>Expiry date<MonthYearPicker value={expiryDate} onChange={setExpiryDate} futureYears={10} /></label> : null}
            {text("credentialId", "Credential ID")}
            {text("credentialUrl", "Credential URL", "url")}
          </>
        ) : null}
        {kind === "academicAchievements" ? (
          <>{text("title", "Title")}{text("issuingInstitution", "Issuing institution")}{text("achievementDate", "Achievement date", "date")}{area("description", "Description")}</>
        ) : null}
        {kind === "others" ? (
          <>{text("title", "Title")}{text("url", "URL", "url")}{area("description", "Description")}</>
        ) : null}
      </div>
      <div className="profile-modal-footer">
        {editingIndex !== null ? <button type="button" className="danger-button" onClick={remove}>Delete</button> : null}
        <span /><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="button" className="primary-button" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}
