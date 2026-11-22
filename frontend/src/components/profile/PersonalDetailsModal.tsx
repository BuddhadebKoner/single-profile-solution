import { useEffect, useState } from "react";
import { Modal, MonthYearPicker } from "@/components/profile/ProfilePrimitives";
import { TagInput } from "@/components/profile/TagInput";
import type { PersonalDetails } from "@/features/auth/types/auth.types";

export function PersonalDetailsModal({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: PersonalDetails;
  onClose: () => void;
  onSave: (value: PersonalDetails) => void;
}) {
  const [tab, setTab] = useState("personal");
  const [data, setData] = useState<PersonalDetails>(value);

  useEffect(() => {
    if (open) {
      setTab("personal");
      setData(value);
    }
  }, [open, value]);

  function update<K extends keyof PersonalDetails>(key: K, next: PersonalDetails[K]) {
    setData((current) => ({ ...current, [key]: next }));
  }

  function updateAddress<K extends keyof NonNullable<PersonalDetails["address"]>>(
    key: K,
    next: NonNullable<PersonalDetails["address"]>[K],
  ) {
    setData((current) => ({
      ...current,
      address: { ...current.address, [key]: next },
    }));
  }

  const languages = data.languages || [];
  function updateLanguage(index: number, key: "language" | "read" | "write" | "speak", next: string) {
    setData((current) => ({
      ...current,
      languages: (current.languages || []).map((row, rowIndex) =>
        rowIndex === index ? { ...row, [key]: next } : row,
      ),
    }));
  }

  return (
    <Modal title="Personal details" open={open} onClose={onClose} wide>
      <div className="modal-tabs">
        {[
          ["personal", "Personal"],
          ["address", "Address"],
          ["languages", "Languages"],
          ["other", "Other"],
        ].map(([id, label]) => (
          <button type="button" className={tab === id ? "active" : ""} key={id} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>
      <div className="profile-modal-body">
        {tab === "personal" ? (
          <div className="form-grid">
            <label>Gender
              <select value={data.gender || ""} onChange={(event) => update("gender", event.target.value as PersonalDetails["gender"])}>
                <option value="">Select</option><option>Male</option><option>Female</option><option>Other</option><option>Prefer not to say</option>
              </select>
            </label>
            <label>Marital status
              <select value={data.maritalStatus || ""} onChange={(event) => update("maritalStatus", event.target.value as PersonalDetails["maritalStatus"])}>
                <option value="">Select</option><option>Single / Unmarried</option><option>Married</option><option>Divorced</option><option>Widowed</option>
              </select>
            </label>
            <label>Date of birth<input type="date" value={data.dateOfBirth ? String(data.dateOfBirth).slice(0, 10) : ""} onChange={(event) => update("dateOfBirth", event.target.value)} /></label>
            <label>Category<select value={data.category || ""} onChange={(event) => update("category", event.target.value)}><option value="">Select</option><option>General</option><option>OBC</option><option>SC</option><option>ST</option><option>Other</option></select></label>
            <label>Work permit countries<TagInput value={data.workPermit || []} onChange={(tags) => update("workPermit", tags)} max={10} /></label>
            <label>Nationality<input value={data.nationality || ""} onChange={(event) => update("nationality", event.target.value)} /></label>
            <label>Disability status<select value={data.disabilityStatus || ""} onChange={(event) => update("disabilityStatus", event.target.value)}><option>Do not have disability</option><option>Have disability</option></select></label>
          </div>
        ) : null}

        {tab === "address" ? (
          <div className="form-grid">
            <label>Country<input value={data.address?.country || ""} onChange={(event) => updateAddress("country", event.target.value)} /></label>
            <label>State<input value={data.address?.state || ""} onChange={(event) => updateAddress("state", event.target.value)} /></label>
            <label>City<input value={data.address?.city || ""} onChange={(event) => updateAddress("city", event.target.value)} /></label>
            <label>Area / locality<input value={data.address?.area || ""} onChange={(event) => updateAddress("area", event.target.value)} /></label>
            <label>Postal code<input value={data.address?.postalCode || ""} onChange={(event) => updateAddress("postalCode", event.target.value)} /></label>
            <label>Full address<textarea rows={3} value={data.address?.fullAddress || ""} onChange={(event) => updateAddress("fullAddress", event.target.value)} /></label>
          </div>
        ) : null}

        {tab === "languages" ? (
          <div className="language-editor">
            {languages.map((language, index) => (
              <div className="language-row" key={index}>
                <label>Language<input value={language.language || ""} onChange={(event) => updateLanguage(index, "language", event.target.value)} /></label>
                {(["read", "write", "speak"] as const).map((skill) => (
                  <label key={skill}>{skill}
                    <select value={language[skill] || ""} onChange={(event) => updateLanguage(index, skill, event.target.value)}>
                      <option value="">-</option><option>Basic</option><option>Proficient</option><option>Expert</option>
                    </select>
                  </label>
                ))}
                <button type="button" className="remove-language" onClick={() => update("languages", languages.filter((_, rowIndex) => rowIndex !== index))}>Remove</button>
              </div>
            ))}
            <button type="button" className="secondary-button" onClick={() => update("languages", [...languages, { language: "", read: "Basic", write: "Basic", speak: "Basic" }])}>+ Add language</button>
          </div>
        ) : null}

        {tab === "other" ? (
          <div className="form-grid">
            <label className="checkbox-row"><input type="checkbox" checked={data.hasMilitaryExperience || false} onChange={(event) => update("hasMilitaryExperience", event.target.checked)} /> Has military experience</label>
            {data.hasMilitaryExperience ? <label>Military experience details<textarea rows={3} value={data.militaryExperienceDetails || ""} onChange={(event) => update("militaryExperienceDetails", event.target.value)} /></label> : null}
            <label className="checkbox-row"><input type="checkbox" checked={data.hasCareerBreak || false} onChange={(event) => update("hasCareerBreak", event.target.checked)} /> Have you taken a career break?</label>
            {data.hasCareerBreak ? (
              <>
                <label>Career break start<MonthYearPicker value={data.careerBreakStart ? (() => {
                  const date = new Date(data.careerBreakStart);
                  return { month: date.getMonth() + 1, year: date.getFullYear() };
                })() : null} onChange={(value) => update("careerBreakStart", value ? new Date(value.year, value.month - 1, 1).toISOString() : undefined)} /></label>
                <label>Career break end<MonthYearPicker value={data.careerBreakEnd ? (() => {
                  const date = new Date(data.careerBreakEnd);
                  return { month: date.getMonth() + 1, year: date.getFullYear() };
                })() : null} onChange={(value) => update("careerBreakEnd", value ? new Date(value.year, value.month - 1, 1).toISOString() : undefined)} /></label>
                <label>Career break reason<textarea rows={3} value={data.careerBreakReason || ""} onChange={(event) => update("careerBreakReason", event.target.value)} /></label>
              </>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="profile-modal-footer">
        <span />
        <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary-button" onClick={() => onSave(data)}>Save</button>
      </div>
    </Modal>
  );
}
