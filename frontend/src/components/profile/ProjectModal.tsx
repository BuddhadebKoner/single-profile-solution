import { useEffect, useState } from "react";
import { Modal, MonthYearPicker } from "@/components/profile/ProfilePrimitives";
import { TagInput } from "@/components/profile/TagInput";
import type { Project } from "@/features/auth/types/auth.types";

function dateToMonthYear(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : { month: date.getMonth() + 1, year: date.getFullYear() };
}
function monthYearToDate(value: { month: number; year: number } | null) {
  return value ? new Date(value.year, value.month - 1, 1).toISOString() : undefined;
}

export function ProjectModal({
  open, entries, editing, onClose, onSave,
}: { open: boolean; entries: Project[]; editing?: Project; onClose: () => void; onSave: (entries: Project[]) => void }) {
  const [form, setForm] = useState<Project>({});
  const [startDate, setStartDate] = useState<{ month: number; year: number } | null>(null);
  const [endDate, setEndDate] = useState<{ month: number; year: number } | null>(null);

  useEffect(() => {
    if (!open) return;
    setForm(editing || {});
    setStartDate(dateToMonthYear(editing?.startDate));
    setEndDate(dateToMonthYear(editing?.endDate));
  }, [open, editing]);

  function submit() {
    const item: Project = {
      ...form,
      startDate: monthYearToDate(startDate),
      ...(!form.currentlyWorking ? { endDate: monthYearToDate(endDate) } : {}),
      displayOrder: editing ? editing.displayOrder : entries.length + 1,
    };
    onSave(editing
      ? entries.map((entry) => entry === editing ? item : entry)
      : [...entries, item]);
  }

  return (
    <Modal title={editing ? "Edit project" : "Add project"} open={open} onClose={onClose} wide>
      <div className="profile-modal-body">
        <label>Project title<input value={form.title || ""} onChange={(event) => setForm({ ...form, title: event.target.value })} /></label>
        <label>Client / organization<input value={form.clientOrOrg || ""} onChange={(event) => setForm({ ...form, clientOrOrg: event.target.value })} /></label>
        <div className="form-grid">
          <label>Location<input value={form.location || ""} onChange={(event) => setForm({ ...form, location: event.target.value })} /></label>
          <label>Work mode<select value={form.workMode || ""} onChange={(event) => setForm({ ...form, workMode: event.target.value as Project["workMode"] })}><option value="">Select</option><option>Onsite</option><option>Remote</option><option>Hybrid</option></select></label>
          <label>Engagement type<select value={form.engagementType || ""} onChange={(event) => setForm({ ...form, engagementType: event.target.value as Project["engagementType"] })}><option value="">Select</option><option>Full-time</option><option>Part-time</option><option>Freelance</option></select></label>
        </div>
        <label>Start date<MonthYearPicker value={startDate} onChange={setStartDate} futureYears={1} /></label>
        <label className="checkbox-row"><input type="checkbox" checked={form.currentlyWorking || false} onChange={(event) => setForm({ ...form, currentlyWorking: event.target.checked })} /> Currently working on this project</label>
        {!form.currentlyWorking ? <label>End date<MonthYearPicker value={endDate} onChange={setEndDate} futureYears={1} /></label> : null}
        <label>Technologies used<TagInput value={form.technologiesUsed || []} onChange={(technologiesUsed) => setForm({ ...form, technologiesUsed })} max={30} /></label>
        <label>Project URL<input type="url" value={form.projectUrl || ""} onChange={(event) => setForm({ ...form, projectUrl: event.target.value })} /></label>
        <label>Description<textarea rows={5} value={form.description || ""} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
      </div>
      <div className="profile-modal-footer">
        {editing ? <button type="button" className="danger-button" onClick={() => onSave(entries.filter((entry) => entry !== editing))}>Delete</button> : null}
        <span /><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="button" className="primary-button" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}
