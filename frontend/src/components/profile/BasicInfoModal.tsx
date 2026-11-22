import { useEffect, useState } from "react";
import { Modal } from "@/components/profile/ProfilePrimitives";
import type { User } from "@/features/auth/types/auth.types";

export function BasicInfoModal({
  open, user, onClose, onSave,
}: {
  open: boolean;
  user: User;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => void;
}) {
  const [form, setForm] = useState({
    name: "", currentDesignation: "", currentCompany: "", currentCity: "",
    currentCountry: "India", totalExperienceYears: "", totalExperienceMonths: "",
    currentSalary: "", salaryCurrency: "INR", noticePeriod: "", mobile: "",
  });

  useEffect(() => {
    if (open) setForm({
      name: user.name,
      currentDesignation: user.currentDesignation || "",
      currentCompany: user.currentCompany || "",
      currentCity: user.currentCity || "",
      currentCountry: user.currentCountry || "India",
      totalExperienceYears: String(user.totalExperienceYears ?? ""),
      totalExperienceMonths: String(user.totalExperienceMonths ?? ""),
      currentSalary: String(user.currentSalary ?? ""),
      salaryCurrency: user.salaryCurrency || "INR",
      noticePeriod: user.noticePeriod || "",
      mobile: user.mobile || "",
    });
  }, [open, user]);

  function update(key: keyof typeof form, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  return (
    <Modal title="Basic information" open={open} onClose={onClose} wide>
      <form className="profile-modal-body" onSubmit={(event) => {
        event.preventDefault();
        onSave({
          name: form.name,
          currentDesignation: form.currentDesignation,
          currentCompany: form.currentCompany,
          currentCity: form.currentCity,
          currentCountry: form.currentCountry,
          totalExperienceYears: form.totalExperienceYears === "" ? 0 : Number(form.totalExperienceYears),
          totalExperienceMonths: form.totalExperienceMonths === "" ? 0 : Number(form.totalExperienceMonths),
          currentSalary: form.currentSalary === "" ? undefined : Number(form.currentSalary),
          salaryCurrency: form.salaryCurrency,
          noticePeriod: form.noticePeriod,
          mobile: form.mobile,
        });
      }}>
        <label>Full name<input value={form.name} onChange={(event) => update("name", event.target.value)} minLength={2} maxLength={50} required /></label>
        <div className="form-grid">
          <label>Current designation<input value={form.currentDesignation} onChange={(event) => update("currentDesignation", event.target.value)} /></label>
          <label>Current company<input value={form.currentCompany} onChange={(event) => update("currentCompany", event.target.value)} /></label>
          <label>Current city<input value={form.currentCity} onChange={(event) => update("currentCity", event.target.value)} /></label>
          <label>Current country<input value={form.currentCountry} onChange={(event) => update("currentCountry", event.target.value)} /></label>
        </div>
        <div className="form-grid">
          <label>Experience years<input type="number" min="0" max="50" value={form.totalExperienceYears} onChange={(event) => update("totalExperienceYears", event.target.value)} /></label>
          <label>Experience months<input type="number" min="0" max="11" value={form.totalExperienceMonths} onChange={(event) => update("totalExperienceMonths", event.target.value)} /></label>
        </div>
        <div className="salary-row">
          <select value={form.salaryCurrency} onChange={(event) => update("salaryCurrency", event.target.value)}>
            <option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option>
          </select>
          <input type="number" min="0" placeholder="Current salary" value={form.currentSalary} onChange={(event) => update("currentSalary", event.target.value)} />
        </div>
        <label>Notice period
          <select value={form.noticePeriod} onChange={(event) => update("noticePeriod", event.target.value)}>
            <option value="">Not specified</option><option>Immediate</option><option>15 Days</option><option>1 Month</option><option>2 Months</option><option>3 Months</option><option>Serving Notice</option>
          </select>
        </label>
        <label>Mobile number<div className="input-with-badge"><input value={form.mobile} onChange={(event) => update("mobile", event.target.value)} /><span className={user.isMobileVerified ? "verified-badge" : "muted-badge"}>{user.isMobileVerified ? "Verified" : "Not verified"}</span></div></label>
        <div className="profile-modal-footer">
          <span />
          <span />
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button">Save</button>
        </div>
      </form>
    </Modal>
  );
}
