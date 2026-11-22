import { useEffect, useState } from "react";
import { Modal } from "@/components/profile/ProfilePrimitives";
import type { ResumeProfile } from "@/features/auth/types/auth.types";

export function ResumeModal({
  open, value, onClose, onSave,
}: { open: boolean; value?: ResumeProfile; onClose: () => void; onSave: (resume: ResumeProfile) => void }) {
  const [form, setForm] = useState<ResumeProfile>({});
  useEffect(() => {
    if (open) setForm(value || {});
  }, [open, value]);

  return (
    <Modal title="Update resume" open={open} onClose={onClose}>
      <form className="profile-modal-body" onSubmit={(event) => {
        event.preventDefault();
        onSave({ ...form, uploadedAt: form.uploadedAt || new Date().toISOString(), isPrimary: form.isPrimary ?? true });
      }}>
        <label>File URL<input type="url" value={form.fileUrl || ""} onChange={(event) => setForm({ ...form, fileUrl: event.target.value })} /></label>
        <div className="form-grid">
          <label>Original file name<input value={form.originalFileName || ""} onChange={(event) => setForm({ ...form, originalFileName: event.target.value })} /></label>
          <label>Format<select value={form.format || "pdf"} onChange={(event) => setForm({ ...form, format: event.target.value as ResumeProfile["format"] })}><option>pdf</option><option>doc</option><option>docx</option><option>rtf</option></select></label>
          <label>File size (bytes)<input type="number" min="0" value={form.fileSize ?? ""} onChange={(event) => setForm({ ...form, fileSize: event.target.value === "" ? undefined : Number(event.target.value) })} /></label>
          <label>Uploaded at<input type="date" value={form.uploadedAt ? String(form.uploadedAt).slice(0, 10) : ""} onChange={(event) => setForm({ ...form, uploadedAt: event.target.value })} /></label>
        </div>
        <label>Storage key<input value={form.storageKey || ""} onChange={(event) => setForm({ ...form, storageKey: event.target.value })} /></label>
        <label className="checkbox-row"><input type="checkbox" checked={form.isPrimary ?? true} onChange={(event) => setForm({ ...form, isPrimary: event.target.checked })} /> Primary resume</label>
        <div className="profile-modal-footer">
          <span /><span />
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button">Save</button>
        </div>
      </form>
    </Modal>
  );
}
