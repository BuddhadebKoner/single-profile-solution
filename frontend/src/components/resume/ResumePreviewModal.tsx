import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
import type { User } from "@/features/auth/types/auth.types";
import { mapProfileToResume } from "@/components/resume/mapProfileToResume";
import { ResumeTemplate } from "@/components/resume/ResumeTemplate";
import { api } from "@/lib/axios";
import { useEffect, useState } from "react";

export function ResumePreviewModal({
  open,
  onClose,
  user,
}: {
  open: boolean;
  onClose: () => void;
  user: User;
}) {
  const resumeData = mapProfileToResume(user);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;

    let active = true;
    setLoading(true);
    setError(null);
    setPdfUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return null;
    });

    api.post("/resume/generate", { templateId: "classic" }, { responseType: "blob" })
      .then((response) => {
        if (!active) return;
        setPdfUrl(URL.createObjectURL(response.data));
      })
      .catch(() => {
        if (active) setError("The server PDF preview is unavailable.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      if (pdfUrl) URL.revokeObjectURL(pdfUrl);
    };
  }, [pdfUrl]);

  function downloadPDF() {
    if (!pdfUrl) return;
    const link = document.createElement("a");
    link.href = pdfUrl;
    link.download = `${user.name || "resume"}-resume.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => {
      if (!nextOpen) onClose();
    }}>
      <DialogContent className="resume-preview-modal" aria-describedby={undefined}>
        <DialogHeader className="resume-preview-modal-toolbar">
          <div>
            <DialogTitle>Resume Preview</DialogTitle>
            <span className="resume-template-badge">Template 1</span>
          </div>
          <div className="button-row">
            <button type="button" className="primary-button" onClick={downloadPDF} disabled={!pdfUrl}>Download PDF</button>
            <DialogClose asChild>
              <button type="button" className="secondary-button" aria-label="Close preview">Close</button>
            </DialogClose>
          </div>
        </DialogHeader>
        <div className="resume-preview-modal-scroll">
          <div className="resume-preview-modal-paper">
            {loading ? <p style={{ padding: 24 }}>Generating PDF...</p> : null}
            {pdfUrl ? (
              <iframe
                src={pdfUrl}
                title="Resume PDF"
                style={{ width: "794px", maxWidth: "100%", height: "1123px", border: "none", display: "block" }}
              />
            ) : null}
            {!loading && error ? (
              <ResumeTemplate data={resumeData} />
            ) : null}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
