import { Modal } from "@/components/profile/ProfilePrimitives";

export function TextModal({
  title, open, label, hint, value, onChange, onClose, onSave, maxLength, rows = 4,
}: {
  title: string; open: boolean; label: string; hint?: string;
  value: string; onChange: (value: string) => void;
  onClose: () => void; onSave: () => void; maxLength: number; rows?: number;
}) {
  return (
    <Modal title={title} open={open} onClose={onClose} wide={maxLength > 250}>
      <form className="profile-modal-body" onSubmit={(event) => { event.preventDefault(); onSave(); }}>
        {hint ? <p className="field-hint">{hint}</p> : null}
        <label>{label}<textarea rows={rows} maxLength={maxLength} value={value} onChange={(event) => onChange(event.target.value)} /></label>
        <p className="character-count">{value.length} / {maxLength}</p>
        <div className="profile-modal-footer">
          <span /><span />
          <button type="button" className="secondary-button" onClick={onClose}>Cancel</button>
          <button type="submit" className="primary-button">Save</button>
        </div>
      </form>
    </Modal>
  );
}
