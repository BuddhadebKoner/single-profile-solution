import { useEffect, useState } from "react";
import { Modal, YearSelect } from "@/components/profile/ProfilePrimitives";
import type { Education } from "@/features/auth/types/auth.types";

export function EducationModal({
  open, entries, editing, onClose, onSave,
}: { open: boolean; entries: Education[]; editing?: Education; onClose: () => void; onSave: (entries: Education[]) => void }) {
  const [form, setForm] = useState<Education>({});
  useEffect(() => { if (open) setForm(editing || {}); }, [open, editing]);
  const isSchool = form.level === "Class X" || form.level === "Class XII";

  function update<K extends keyof Education>(key: K, value: Education[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function submit() {
    const item = { ...form, displayOrder: editing ? editing.displayOrder : entries.length + 1 };
    onSave(editing
      ? entries.map((entry) => entry._id === editing._id ? { ...entry, ...item } : entry)
      : [...entries, item]);
  }

  return (
    <Modal title={editing ? "Edit education" : "Add education"} open={open} onClose={onClose} wide>
      <div className="profile-modal-body">
        <label>Education level
          <select value={form.level || ""} onChange={(event) => update("level", event.target.value as Education["level"])}>
            <option value="">Select</option><option>Class X</option><option>Class XII</option><option>Diploma</option><option>Bachelor&apos;s</option><option>Master&apos;s</option><option>Doctorate</option><option>Other</option>
          </select>
        </label>
        {isSchool ? (
          <div className="form-grid">
            <label>Board<input value={form.universityOrBoard || ""} onChange={(event) => update("universityOrBoard", event.target.value)} /></label>
            <label>Year<YearSelect value={form.endYear} onChange={(year) => update("endYear", year)} /></label>
            <label>Grade<input value={form.grade || ""} onChange={(event) => update("grade", event.target.value)} /></label>
          </div>
        ) : (
          <>
            <div className="form-grid">
              <label>Degree<input value={form.degree || ""} onChange={(event) => update("degree", event.target.value)} /></label>
              <label>Specialization<input value={form.specialization || ""} onChange={(event) => update("specialization", event.target.value)} /></label>
              <label>Institution name<input value={form.institutionName || ""} onChange={(event) => update("institutionName", event.target.value)} /></label>
              <label>University / board<input value={form.universityOrBoard || ""} onChange={(event) => update("universityOrBoard", event.target.value)} /></label>
              <label>Start year<YearSelect value={form.startYear} onChange={(year) => update("startYear", year)} /></label>
              <label>End year<YearSelect value={form.endYear} onChange={(year) => update("endYear", year)} /></label>
              <label>Grading system<select value={form.gradingSystem || ""} onChange={(event) => update("gradingSystem", event.target.value as Education["gradingSystem"])}><option value="">Select</option><option>Percentage</option><option>CGPA</option><option>GPA</option></select></label>
              <label>Grade<input value={form.grade || ""} onChange={(event) => update("grade", event.target.value)} /></label>
              <label>Course type<select value={form.courseType || ""} onChange={(event) => update("courseType", event.target.value as Education["courseType"])}><option value="">Select</option><option>Full-time</option><option>Part-time</option><option>Distance</option></select></label>
            </div>
          </>
        )}
      </div>
      <div className="profile-modal-footer">
        {editing ? <button type="button" className="danger-button" onClick={() => onSave(entries.filter((entry) => entry._id !== editing._id))}>Delete</button> : null}
        <span /><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="button" className="primary-button" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}
