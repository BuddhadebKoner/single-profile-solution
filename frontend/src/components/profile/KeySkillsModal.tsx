import { useEffect, useState } from "react";
import { Modal } from "@/components/profile/ProfilePrimitives";
import { TagInput } from "@/components/profile/TagInput";

const SUGGESTIONS = [
  "JavaScript", "TypeScript", "Node.js", "React.js", "MongoDB",
  "PostgreSQL", "AWS", "Docker", "Python", "Java",
];

export function KeySkillsModal({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string[];
  onClose: () => void;
  onSave: (names: string[]) => void;
}) {
  const [skills, setSkills] = useState(value);

  useEffect(() => {
    if (open) setSkills(value);
  }, [open, value]);

  function addSuggestion(skill: string) {
    if (skills.some((item) => item.toLowerCase() === skill.toLowerCase())) return;
    if (skills.length < 30) setSkills([...skills, skill]);
  }

  return (
    <Modal title="Key skills" open={open} onClose={onClose} wide>
      <div className="profile-modal-body">
        <label>
          Key skills
          <TagInput
            value={skills}
            onChange={setSkills}
            placeholder="e.g. Node.js, React, MongoDB"
            max={30}
          />
        </label>
        <p className="field-hint">Press Enter or comma after each skill.</p>
        <span className="skill-count">{skills.length} / 30 added</span>
        <div className="suggested-skills">
          {SUGGESTIONS.map((skill) => (
            <button type="button" key={skill} onClick={() => addSuggestion(skill)}>+ {skill}</button>
          ))}
        </div>
      </div>
      <div className="profile-modal-footer">
        <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
        <button type="button" className="primary-button" onClick={() => onSave(skills)}>Save</button>
      </div>
    </Modal>
  );
}
