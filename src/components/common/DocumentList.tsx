import { useUploadProgress } from "../../hooks/useUploadProgress";
import { ProgressButton } from "../motion/ProgressButton";
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { documentService } from "../../services/documentService";
import { DocumentPreviewModal } from "./DocumentPreviewModal";
import { InlineSpinner, LoadingIndicator } from "./LoadingIndicator";
import { useToast } from "../../hooks/useToast";
import { useConfirm } from "../../hooks/useConfirm";
import type { CourseDocument, DocumentFileType } from "../../types/document.types";
import { formatDateTime } from "../../utils/format";
import { toYoutubeEmbedUrl } from "../../utils/youtube";
import "./DocumentList.css";

interface DocumentListProps {
  courseId?: number;
  classId?: number;
  scheduleId?: number;
  canManage: boolean;
  initialDocuments?: CourseDocument[];
}

const FILE_TYPE_LABEL: Record<DocumentFileType, string> = {
  PDF: "PDF",
  IMAGE: "Ảnh",
  MP3: "Audio",
  VIDEO_LINK: "Video",
};

function MediaPreview({ id, imageName }: { id: number; imageName?: string }) {
  const isImage = imageName !== undefined;
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let url: string | null = null;
    documentService
      .downloadBlob(id)
      .then((blob) => {
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setBlobUrl(url);
      })
      .catch(() => {
        if (!cancelled) setError(isImage ? "Không tải được ảnh." : "Không tải được file âm thanh.");
      });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id, isImage]);

  if (error) return <p className="form-error">{error}</p>;
  if (!blobUrl) return <InlineSpinner label={isImage ? "Đang tải ảnh…" : "Đang tải âm thanh..."} />;
  if (isImage) return <img className="doc-image-preview" src={blobUrl} alt={imageName} onError={() => setError("Không hiển thị được ảnh.")} />;
  return <audio controls className="doc-audio-player" src={blobUrl} />;
}

export function DocumentList({ courseId, classId, scheduleId, canManage, initialDocuments }: DocumentListProps) {
  const { showToast } = useToast();
  const confirm = useConfirm();
  const [documents, setDocuments] = useState<CourseDocument[]>(initialDocuments ?? []);
  const [isLoading, setIsLoading] = useState(initialDocuments === undefined);
  const upload = useUploadProgress();
  const [isUploading, setIsUploading] = useState(false);
  const [pendingDeleteId, setPendingDeleteId] = useState<number | null>(null);
  const [linkForm, setLinkForm] = useState({ fileName: "", url: "" });
  const [isAddingLink, setIsAddingLink] = useState(false);
  const [preview, setPreview] = useState<{ title: string; kind: "IMAGE" | "PDF"; blobUrl: string } | null>(
    null,
  );
  const [previewLoadingId, setPreviewLoadingId] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadData = useCallback(async () => {
    try {
      const data =
        courseId !== undefined
          ? await documentService.getByCourse(courseId)
          : classId !== undefined
            ? await documentService.getByClass(classId)
            : await documentService.getBySchedule(scheduleId as number);
      setDocuments(data);
    } finally {
      setIsLoading(false);
    }
  }, [courseId, classId, scheduleId]);

  useEffect(() => {
    if (!initialDocuments) void loadData();
  }, [initialDocuments, loadData]);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview.blobUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (isUploading) return;
    upload.reset();
    setIsUploading(true);
    try {
      if (courseId !== undefined) await documentService.uploadForCourse(courseId, file, upload.onProgress);
      else if (classId !== undefined) await documentService.uploadForClass(classId, file, upload.onProgress);
      else await documentService.uploadForSchedule(scheduleId as number, file, upload.onProgress);
      await loadData();
      showToast("Đã tải học liệu lên thành công.");
      upload.setOutcome("success");
    } catch {
      // The API interceptor also surfaces server-provided validation details.
      upload.setOutcome("error");
    } finally {
      setIsUploading(false);
    }
  }

  async function handleAddLink(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setIsAddingLink(true);
    try {
      const payload = { fileName: linkForm.fileName, url: linkForm.url };
      if (courseId !== undefined) await documentService.addVideoLinkForCourse(courseId, payload);
      else if (classId !== undefined) await documentService.addVideoLinkForClass(classId, payload);
      else await documentService.addVideoLinkForSchedule(scheduleId as number, payload);
      setLinkForm({ fileName: "", url: "" });
      await loadData();
      showToast("Đã thêm link video.");
    } finally {
      setIsAddingLink(false);
    }
  }

  async function handleDelete(id: number) {
    const ok = await confirm({
      message: "Xoá học liệu này? Hành động không thể hoàn tác.",
      confirmText: "Xoá",
      requireHold: true,
      danger: true,
    });
    if (!ok) return;
    setPendingDeleteId(id);
    try {
      await documentService.deleteDocument(id);
      await loadData();
      showToast("Đã xoá học liệu.");
    } finally {
      setPendingDeleteId(null);
    }
  }

  async function openDocument(doc: CourseDocument, download = false) {
    if (previewLoadingId !== null) return;
    setPreviewLoadingId(doc.id);
    try {
      const blob = await documentService.downloadBlob(doc.id);
      const blobUrl = URL.createObjectURL(blob);
      if (download) {
        const link = document.createElement("a");
        link.href = blobUrl;
        link.download = doc.fileName;
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
        return;
      }
      setPreview({ title: doc.fileName, kind: doc.fileType === "PDF" ? "PDF" : "IMAGE", blobUrl });
    } catch (error) {
      if (!isAxiosError(error) || !error.response?.data?.message) {
        showToast("Không mở được tài liệu. Vui lòng thử lại.", "error");
      }
    } finally {
      setPreviewLoadingId(null);
    }
  }

  function closePreview() {
    if (preview) URL.revokeObjectURL(preview.blobUrl);
    setPreview(null);
  }

  if (isLoading) return <LoadingIndicator />;

  return (
    <div className="doc-list">
      {canManage && (
        <div className="doc-list-manage">
          <div className="admin-actions">
            <ProgressButton busy={isUploading} percent={upload.percent} outcome={upload.outcome}
              type="button"
              className="admin-btn admin-btn--primary"
              disabled={isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              + Tải file (PDF/Ảnh/MP3)
            </ProgressButton>
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,image/*,audio/mpeg,.mp3"
              hidden
              onChange={handleFileChange}
            />
          </div>
          <form className="doc-link-form" onSubmit={handleAddLink}>
            <input
              type="text"
              placeholder="Tên hiển thị (VD: Video luyện nghe Unit 5)"
              value={linkForm.fileName}
              onChange={(e) => setLinkForm((f) => ({ ...f, fileName: e.target.value }))}
              required
            />
            <input
              type="url"
              placeholder="Link Youtube"
              value={linkForm.url}
              onChange={(e) => setLinkForm((f) => ({ ...f, url: e.target.value }))}
              required
            />
            <button type="submit" className="admin-btn admin-btn--neutral" disabled={isAddingLink}>
              {isAddingLink ? "Đang thêm..." : "+ Thêm video"}
            </button>
          </form>
        </div>
      )}

      {documents.length === 0 ? (
        <p className="admin-hint">Chưa có học liệu nào.</p>
      ) : (
        <div className="doc-list-items">
          {documents.map((doc) => {
            const embedUrl = doc.fileType === "VIDEO_LINK" ? toYoutubeEmbedUrl(doc.url) : null;
            return (
              <div className="doc-item" key={doc.id}>
                <div className="doc-item-header">
                  <span className="doc-item-name">{doc.fileName}</span>
                  <span className="admin-hint">
                    {FILE_TYPE_LABEL[doc.fileType]} · {doc.uploaderName} · {formatDateTime(doc.uploadedAt)}
                  </span>
                </div>

                {doc.fileType === "IMAGE" && <MediaPreview id={doc.id} imageName={doc.fileName} />}
                {doc.fileType === "MP3" && <MediaPreview id={doc.id} />}

                {doc.fileType === "VIDEO_LINK" &&
                  (embedUrl ? (
                    <div className="doc-video-embed">
                      <iframe src={embedUrl} title={doc.fileName} allowFullScreen />
                    </div>
                  ) : (
                    <a href={doc.url} target="_blank" rel="noreferrer" className="admin-btn admin-btn--neutral">
                      Mở video
                    </a>
                  ))}

                {(doc.fileType !== "VIDEO_LINK" || canManage) && (
                  <div className="admin-actions">
                    {doc.fileType !== "VIDEO_LINK" && <>
                      {doc.fileType !== "MP3" && (
                        <button type="button" className="admin-btn admin-btn--neutral"
                          disabled={previewLoadingId !== null} onClick={() => openDocument(doc)}>
                          Xem
                        </button>
                      )}
                      <button type="button" className="admin-btn admin-btn--neutral"
                        disabled={previewLoadingId !== null} onClick={() => openDocument(doc, true)}>
                        Tải xuống
                      </button>
                      {previewLoadingId === doc.id && <InlineSpinner label="Đang tải..." />}
                    </>}
                    {canManage && (
                      <button
                        type="button"
                        className="admin-btn admin-btn--danger"
                        disabled={pendingDeleteId === doc.id}
                        onClick={() => handleDelete(doc.id)}
                      >
                        Xoá
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {preview && (
        <DocumentPreviewModal
          title={preview.title}
          kind={preview.kind}
          blobUrl={preview.blobUrl}
          onClose={closePreview}
        />
      )}
    </div>
  );
}
