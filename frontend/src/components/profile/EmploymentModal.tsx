import { useEffect, useState } from "react";
import { Modal, MonthYearPicker } from "@/components/profile/ProfilePrimitives";
import { TagInput } from "@/components/profile/TagInput";
import type { Employment } from "@/features/auth/types/auth.types";

function dateToMonthYear(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return { month: date.getMonth() + 1, year: date.getFullYear() };
}

function monthYearToDate(value: { month: number; year: number } | null) {
  return value ? new Date(value.year, value.month - 1, 1).toISOString() : undefined;
}

export function EmploymentModal({
  open,
  entries,
  editing,
  onClose,
  onSave,
}: {
  open: boolean;
  entries: Employment[];
  editing?: Employment;
  onClose: () => void;
  onSave: (entries: Employment[]) => void;
}) {
  const [designation, setDesignation] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [employmentType, setEmploymentType] = useState<Employment["employmentType"]>("Full-time");
  const [workMode, setWorkMode] = useState<Employment["workMode"]>("Onsite");
  const [startDate, setStartDate] = useState<{ month: number; year: number } | null>(null);
  const [currentlyWorking, setCurrentlyWorking] = useState(false);
  const [endDate, setEndDate] = useState<{ month: number; year: number } | null>(null);
  const [noticePeriod, setNoticePeriod] = useState("");
  const [topSkills, setTopSkills] = useState<string[]>([]);
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!open) return;
    setDesignation(editing?.designation || "");
    setCompanyName(editing?.companyName || "");
    setEmploymentType(editing?.employmentType || "Full-time");
    setWorkMode(editing?.workMode || "Onsite");
    setStartDate(dateToMonthYear(editing?.startDate));
    setCurrentlyWorking(editing?.currentlyWorking || false);
    setEndDate(dateToMonthYear(editing?.endDate));
    setNoticePeriod(editing?.noticePeriod || "");
    setTopSkills(editing?.topSkills || []);
    setDescription(editing?.description || "");
  }, [open, editing]);

  function submit() {
    const item: Employment = {
      ...(editing?._id ? { _id: editing._id } : {}),
      designation,
      companyName,
      employmentType,
      workMode,
      startDate: monthYearToDate(startDate),
      currentlyWorking,
      ...(!currentlyWorking ? { endDate: monthYearToDate(endDate) } : {}),
      noticePeriod,
      topSkills,
      description,
      displayOrder: editing ? editing.displayOrder : entries.length + 1,
    };
    const updated = editing
      ? entries.map((entry) => entry._id === editing._id ? { ...entry, ...item } : entry)
      : [...entries, item];
    onSave(updated);
  }

  function remove() {
    if (!editing) return;
    onSave(entries.filter((entry) => entry._id !== editing._id));
  }

  return (
    <Modal title={editing ? "Edit employment" : "Add employment"} open={open} onClose={onClose} wide>
      <div className="profile-modal-body">
        <div className="form-grid">
          <label>Designation<input value={designation} onChange={(event) => setDesignation(event.target.value)} /></label>
          <label>Company name<input value={companyName} onChange={(event) => setCompanyName(event.target.value)} /></label>
          <label>Employment type
            <select value={employmentType} onChange={(event) => setEmploymentType(event.target.value as Employment["employmentType"])}>
              <option>Full-time</option><option>Part-time</option><option>Freelance</option><option>Internship</option><option>Contract</option>
            </select>
          </label>
          <label>Work mode
            <select value={workMode} onChange={(event) => setWorkMode(event.target.value as Employment["workMode"])}>
              <option>Onsite</option><option>Remote</option><option>Hybrid</option>
            </select>
          </label>
        </div>
        <label>Start date<MonthYearPicker value={startDate} onChange={setStartDate} /></label>
        <label className="checkbox-row"><input type="checkbox" checked={currentlyWorking} onChange={(event) => setCurrentlyWorking(event.target.checked)} /> Currently working here</label>
        {!currentlyWorking ? <label>End date<MonthYearPicker value={endDate} onChange={setEndDate} futureYears={1} /></label> : null}
        <label>Notice period<input value={noticePeriod} onChange={(event) => setNoticePeriod(event.target.value)} /></label>
        <label>Top skills<TagInput value={topSkills} onChange={setTopSkills} max={5} placeholder="Press Enter to add" /></label>
        <label>Job description<textarea rows={5} value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      </div>
      <div className="profile-modal-footer">
        {editing ? <button type="button" className="danger-button" onClick={remove}>Delete</button> : null}
        <span />
        <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary-button" onClick={submit}>Save</button>
      </div>
    </Modal>
  );
}
