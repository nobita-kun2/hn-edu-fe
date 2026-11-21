import { Modal } from "./Modal";
import "./DocumentPreviewModal.css";

interface DocumentPreviewModalProps {
  title: string;
  kind: "IMAGE" | "PDF";
  blobUrl: string;
  onClose: () => void;
}

export function DocumentPreviewModal({ title, kind, blobUrl, onClose }: DocumentPreviewModalProps) {
  return (
    <Modal title={title} onClose={onClose} className="document-preview-dialog">
      <div className="doc-preview-body">
        {kind === "IMAGE" ? (
          <img src={blobUrl} alt={title} className="doc-preview-image" />
        ) : (
          <iframe src={blobUrl} title={title} className="doc-preview-pdf" />
        )}
      </div>
    </Modal>
  );
}
