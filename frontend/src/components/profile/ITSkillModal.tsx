import { useEffect, useState } from "react";
import { Modal, YearSelect } from "@/components/profile/ProfilePrimitives";
import type { ItSkill } from "@/features/auth/types/auth.types";

export function ITSkillModal({
  open, entries, editing, onClose, onSave,
}: { open: boolean; entries: ItSkill[]; editing?: ItSkill; onClose: () => void; onSave: (entries: ItSkill[]) => void }) {
  const [form, setForm] = useState<ItSkill>({ skillName: "" });
  useEffect(() => { if (open) setForm(editing || { skillName: "" }); }, [open, editing]);

  function submit() {
    const item = { ...form, displayOrder: editing ? editing.displayOrder : entries.length + 1 };
    onSave(entries.map((entry, index) => editing && index === entries.indexOf(editing) ? item : entry).concat(editing ? [] : [item]));
  }

  return (
    <Modal title={editing ? "Edit IT skill" : "Add IT skill"} open={open} onClose={onClose}>
      <div className="profile-modal-body">
        <label>Skill name<input value={form.skillName} onChange={(event) => setForm({ ...form, skillName: event.target.value })} required /></label>
        <label>Version (optional)<input value={form.version || ""} onChange={(event) => setForm({ ...form, version: event.target.value })} /></label>
        <label>Last used year<YearSelect value={form.lastUsedYear} onChange={(year) => setForm({ ...form, lastUsedYear: year })} /></label>
        <div className="form-grid">
          <label>Experience years<input type="number" min="0" max="50" value={form.experienceYears ?? ""} onChange={(event) => setForm({ ...form, experienceYears: event.target.value === "" ? undefined : Number(event.target.value) })} /></label>
          <label>Experience months<input type="number" min="0" max="11" value={form.experienceMonths ?? ""} onChange={(event) => setForm({ ...form, experienceMonths: event.target.value === "" ? undefined : Number(event.target.value) })} /></label>
        </div>
      </div>
      <div className="profile-modal-footer">
        {editing ? <button type="button" className="danger-button" onClick={() => onSave(entries.filter((entry) => entry !== editing))}>Delete</button> : null}
        <span /><button type="button" className="secondary-button" onClick={onClose}>Cancel</button><button type="button" className="primary-button" onClick={submit} disabled={!form.skillName.trim()}>Save</button>
      </div>
    </Modal>
  );
}
