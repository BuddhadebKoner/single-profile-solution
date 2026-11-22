const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
] as const;

export function MonthYearPicker({
  value,
  onChange,
  futureYears = 0,
}: {
  value?: { month: number; year: number } | null;
  onChange: (value: { month: number; year: number } | null) => void;
  futureYears?: number;
}) {
  const currentYear = new Date().getFullYear();
  const years = Array.from(
    { length: currentYear - 1980 + 1 + futureYears },
    (_, index) => currentYear + futureYears - index,
  );

  return (
    <div className="paired-controls">
      <select
        value={value?.month || ""}
        onChange={(event) => onChange({
          month: Number(event.target.value),
          year: value?.year || currentYear,
        })}
      >
        <option value="">Month</option>
        {MONTHS.map((month, index) => (
          <option value={index + 1} key={month}>{month}</option>
        ))}
      </select>
      <select
        value={value?.year || ""}
        onChange={(event) => onChange({
          month: value?.month || 1,
          year: Number(event.target.value),
        })}
      >
        <option value="">Year</option>
        {years.map((year) => <option value={year} key={year}>{year}</option>)}
      </select>
    </div>
  );
}

export function YearSelect({
  value,
  onChange,
  futureYears = 1,
}: {
  value?: number;
  onChange: (value: number) => void;
  futureYears?: number;
}) {
  const currentYear = new Date().getFullYear();
  const years = Array.from(
    { length: currentYear - 1950 + futureYears + 1 },
    (_, index) => currentYear + futureYears - index,
  );
  return (
    <select value={value || ""} onChange={(event) => onChange(Number(event.target.value))}>
      <option value="">Select year</option>
      {years.map((year) => <option value={year} key={year}>{year}</option>)}
    </select>
  );
}

export function Modal({
  title,
  open,
  onClose,
  children,
  wide = false,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (!nextOpen) onClose();
    }}>
      <DialogContent className={wide ? "dialog-content-wide" : ""} aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogClose asChild>
            <button type="button" className="dialog-close" aria-label="Close">×</button>
          </DialogClose>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

