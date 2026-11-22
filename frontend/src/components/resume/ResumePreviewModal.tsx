import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogClose } from "@/components/ui/dialog";
import type { User } from "@/features/auth/types/auth.types";
import { mapProfileToResume } from "@/components/resume/mapProfileToResume";
import { ResumeTemplate } from "@/components/resume/ResumeTemplate";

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

  function handlePrint() {
    const printable = document.getElementById("resume-printable");
    if (!printable) return;

    const styles = Array.from(document.styleSheets)
      .map((sheet) => {
        try {
          return Array.from(sheet.cssRules)
            .map((rule) => rule.cssText)
            .join("\n");
        } catch {
          return "";
        }
      })
      .join("\n");

    const iframe = document.createElement("iframe");
    iframe.setAttribute("title", "Resume print canvas");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const frameDocument = iframe.contentDocument;
    if (!frameDocument) {
      document.body.removeChild(iframe);
      return;
    }

    frameDocument.open();
    frameDocument.write(`
      <!doctype html>
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            ${styles}
            @page { size: A4; margin: 0; }
            html, body { margin: 0 !important; padding: 0 !important; background: #fff !important; }
            #resume-printable {
              position: static !important;
              width: 210mm !important;
              min-height: 297mm !important;
              padding: 15mm !important;
              margin: 0 !important;
              box-shadow: none !important;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }
          </style>
        </head>
        <body>${printable.outerHTML}</body>
      </html>
    `);
    frameDocument.close();

    const frameWindow = iframe.contentWindow;
    if (!frameWindow) {
      document.body.removeChild(iframe);
      return;
    }

    setTimeout(() => {
      frameWindow.addEventListener("afterprint", () => {
        if (iframe.isConnected) document.body.removeChild(iframe);
      }, { once: true });
      frameWindow.print();
      setTimeout(() => {
        if (iframe.isConnected) document.body.removeChild(iframe);
      }, 1500);
    }, 100);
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
            <button type="button" className="primary-button" onClick={handlePrint}>Print / Save PDF</button>
            <DialogClose asChild>
              <button type="button" className="secondary-button" aria-label="Close preview">Close</button>
            </DialogClose>
          </div>
        </DialogHeader>
        <div className="resume-preview-modal-scroll">
          <div className="resume-preview-modal-paper">
            <ResumeTemplate data={resumeData} />
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
