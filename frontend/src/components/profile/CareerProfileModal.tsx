import { useEffect, useState } from "react";
import { Modal } from "@/components/profile/ProfilePrimitives";
import { TagInput } from "@/components/profile/TagInput";
import type { CareerProfile } from "@/features/auth/types/auth.types";

const companyCategories: NonNullable<
  CareerProfile["preferredCompanyCategories"]
> = [
  "software",
  "fintech",
  "ecommerce",
  "ai-ml",
  "semiconductor",
  "saas",
  "startup",
  "enterprise",
  "product",
  "consulting",
];

export function CareerProfileModal({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: CareerProfile;
  onClose: () => void;
  onSave: (value: CareerProfile) => void;
}) {
  const [form, setForm] = useState<CareerProfile>({});
  useEffect(() => {
    if (open) setForm(value || {});
  }, [open, value]);

  return (
    <Modal title="Career profile" open={open} onClose={onClose} wide>
      <div className="profile-modal-body">
        <div className="form-grid">
          <label>
            Current industry
            <input
              value={form.currentIndustry || ""}
              onChange={(event) =>
                setForm({ ...form, currentIndustry: event.target.value })
              }
            />
          </label>
          <label>
            Department
            <input
              value={form.department || ""}
              onChange={(event) =>
                setForm({ ...form, department: event.target.value })
              }
            />
          </label>
          <label>
            Role category
            <input
              value={form.roleCategory || ""}
              onChange={(event) =>
                setForm({ ...form, roleCategory: event.target.value })
              }
            />
          </label>
          <label>
            Job role
            <input
              value={form.jobRole || ""}
              onChange={(event) =>
                setForm({ ...form, jobRole: event.target.value })
              }
            />
          </label>
          <label>
            Desired job type
            <select
              value={form.desiredJobType || ""}
              onChange={(event) =>
                setForm({
                  ...form,
                  desiredJobType: event.target
                    .value as CareerProfile["desiredJobType"],
                })
              }
            >
              <option value="">Select</option>
              <option>Permanent</option>
              <option>Contractual</option>
              <option>Both</option>
            </select>
          </label>
          <label>
            Desired employment type
            <select
              value={form.desiredEmploymentType || ""}
              onChange={(event) =>
                setForm({
                  ...form,
                  desiredEmploymentType: event.target
                    .value as CareerProfile["desiredEmploymentType"],
                })
              }
            >
              <option value="">Select</option>
              <option>Full-time</option>
              <option>Part-time</option>
              <option>Both</option>
            </select>
          </label>
        </div>
        <fieldset className="admin-category-fieldset">
          <legend>
            Preferred company categories for Job Finder (
            {(form.preferredCompanyCategories || []).length} selected)
          </legend>
          <div className="admin-category-list">
            {companyCategories.map((category) => (
              <label key={category}>
                <input
                  type="checkbox"
                  checked={(form.preferredCompanyCategories || []).includes(
                    category,
                  )}
                  onChange={(event) => {
                    const selected = event.target.checked
                      ? [...(form.preferredCompanyCategories || []), category]
                      : (form.preferredCompanyCategories || []).filter(
                          (value) => value !== category,
                        );
                    setForm({ ...form, preferredCompanyCategories: selected });
                  }}
                />
                {category}
              </label>
            ))}
          </div>
        </fieldset>
        <label>
          Preferred job roles
          <TagInput
            value={form.preferredJobRoles || []}
            onChange={(preferredJobRoles) =>
              setForm({ ...form, preferredJobRoles })
            }
            max={5}
          />
        </label>
        <label>
          Preferred locations
          <TagInput
            value={form.preferredLocations || []}
            onChange={(preferredLocations) =>
              setForm({ ...form, preferredLocations })
            }
            max={10}
          />
        </label>
        <div className="salary-row">
          <select
            value={form.currency || "INR"}
            onChange={(event) =>
              setForm({ ...form, currency: event.target.value })
            }
          >
            <option value="INR">INR</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
          </select>
          <input
            type="number"
            min="0"
            placeholder="Preferred salary"
            value={form.preferredSalary ?? ""}
            onChange={(event) =>
              setForm({
                ...form,
                preferredSalary:
                  event.target.value === ""
                    ? undefined
                    : Number(event.target.value),
              })
            }
          />
        </div>
        <label>
          Preferred shift
          <select
            value={form.preferredShift || ""}
            onChange={(event) =>
              setForm({
                ...form,
                preferredShift: event.target
                  .value as CareerProfile["preferredShift"],
              })
            }
          >
            <option value="">Select</option>
            <option>Day</option>
            <option>Night</option>
            <option>Flexible</option>
          </select>
        </label>
      </div>
      <div className="profile-modal-footer">
        <span />
        <span />
        <button type="button" className="secondary-button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="primary-button"
          onClick={() => onSave(form)}
        >
          Save
        </button>
      </div>
    </Modal>
  );
}
