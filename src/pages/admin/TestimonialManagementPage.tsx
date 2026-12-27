import { Skeleton } from "../../components/motion/SkeletonHandoff";
import { useUploadProgress } from "../../hooks/useUploadProgress";
import { ProgressButton } from "../../components/motion/ProgressButton";
import { AnimatedToggle } from "../../components/motion/Controls";
import { useEffect, useState, type FormEvent } from "react";
import { useConfirm } from "../../hooks/useConfirm";
import { useToast } from "../../hooks/useToast";
import { testimonialService, type Testimonial, type TestimonialDraft } from "../../services/testimonialService";
import "./TestimonialManagementPage.css";

const EMPTY: TestimonialDraft = {
  author: "", authorContext: "", quote: "", displayOrder: 0, published: false, removeImage: false,
};
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;

function ImagePreview({ file, id }: { file?: File; id?: number }) {
  const [preview, setPreview] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    let url: string | undefined;
    const image = file ? Promise.resolve(file) : testimonialService.image(id!, controller.signal);
    void image.then((blob) => {
      if (controller.signal.aborted) return;
      url = URL.createObjectURL(blob);
      setPreview(url);
    }).catch(() => undefined);
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [file, id]);
  return preview && <img src={preview} alt="Ảnh xem trước" style={{ width: "100%", maxWidth: 280, borderRadius: 10 }} />;
}

export function TestimonialManagementPage() {
  const [items, setItems] = useState<Testimonial[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [editing, setEditing] = useState<Testimonial | null>(null);
  const [draft, setDraft] = useState(EMPTY);
  const [file, setFile] = useState<File>();
  const [formVersion, setFormVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [fileError, setFileError] = useState("");
  const confirm = useConfirm();
  const { showToast } = useToast();

  useEffect(() => {
    const controller = new AbortController();
    void testimonialService.list(controller.signal).then((result) => {
      setItems(result);
      setStatus("ready");
    }).catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, []);

  function edit(item: Testimonial | null) {
    setEditing(item);
    setDraft(item ? {
      author: item.author, authorContext: item.authorContext, quote: item.quote,
      displayOrder: item.displayOrder, published: item.published, removeImage: false,
    } : EMPTY);
    setFile(undefined);
    setFileError("");
    setFormVersion((version) => version + 1);
    if (item) requestAnimationFrame(() => document.getElementById("testimonial-author")?.focus());
  }

  const upload = useUploadProgress();
  async function save(event: FormEvent) {
    event.preventDefault();
    if (busy || fileError) return;
    const payload = { ...draft, author: draft.author.trim(), quote: draft.quote.trim() };
    if (!payload.author || !payload.quote) {
      showToast("Nhập tên hiển thị và nội dung chia sẻ.", "error");
      return;
    }
    upload.reset();
    setBusy(true);
    try {
      const saved = editing ? await testimonialService.update(editing.id, payload, file, upload.onProgress)
        : await testimonialService.create(payload, file, upload.onProgress);
      setItems((current) => [...current.filter((item) => item.id !== saved.id), saved]
        .sort((a, b) => a.displayOrder - b.displayOrder || a.id - b.id));
      upload.setOutcome("success");
      edit(null);
      showToast("Đã lưu lời chia sẻ.", "success");
    } catch {
      upload.setOutcome("error");
      showToast("Không lưu được lời chia sẻ. Vui lòng kiểm tra dữ liệu và thử lại.", "error");
    } finally {
      setBusy(false);
    }
  }

  async function remove(item: Testimonial) {
    if (!await confirm({ title: "Xóa lời chia sẻ?", message: item.author, confirmText: "Xóa", requireHold: true, danger: true })) return;
    upload.reset();
    setBusy(true);
    try {
      await testimonialService.remove(item.id);
      setItems((current) => current.filter((entry) => entry.id !== item.id));
      if (editing?.id === item.id) edit(null);
    } catch {
      showToast("Không xóa được lời chia sẻ.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="admin-page">
      <h1>Lời chia sẻ trên trang chủ</h1>
      <section className="admin-card">
        <h2>{editing ? "Sửa lời chia sẻ" : "Thêm lời chia sẻ"}</h2>
        <form key={formVersion} onSubmit={(event) => void save(event)}>
          <fieldset disabled={busy || status !== "ready"} style={{ border: 0, padding: 0, minWidth: 0 }}>
            <div className="admin-form-grid">
              <label className="admin-field">Tên hiển thị
                <input id="testimonial-author" required maxLength={120} value={draft.author} onChange={(event) => setDraft({ ...draft, author: event.target.value })} />
              </label>
              <label className="admin-field">Thông tin kèm theo
                <input maxLength={160} value={draft.authorContext} onChange={(event) => setDraft({ ...draft, authorContext: event.target.value })} />
              </label>
              <label className="admin-field">Thứ tự hiển thị
                <input required type="number" min={0} max={9999} value={draft.displayOrder}
                  onChange={(event) => setDraft({ ...draft, displayOrder: Number(event.target.value) })} />
              </label>
              <label className="admin-field">Ảnh minh họa
                <input type="file" accept="image/jpeg,image/png" aria-describedby="testimonial-image-help"
                  onChange={(event) => {
                    const next = event.target.files?.[0];
                    setFileError(next && next.size > MAX_IMAGE_BYTES ? "Ảnh phải có dung lượng tối đa 10 MB." : "");
                    setFile(next && next.size <= MAX_IMAGE_BYTES ? next : undefined);
                    if (next) setDraft({ ...draft, removeImage: false });
                  }} />
                <span id="testimonial-image-help" className="admin-hint">JPG hoặc PNG, tối đa 10 MB. Ảnh trên trang chủ hiển thị theo tỷ lệ 4:3.</span>
              </label>
            </div>
            {fileError && <p className="form-error" role="alert">{fileError}</p>}
            {(file || (editing?.hasImage && !draft.removeImage)) && <ImagePreview file={file} id={editing?.id} />}
            {editing?.hasImage && !file && (
              <p><label><input type="checkbox" checked={draft.removeImage}
                onChange={(event) => setDraft({ ...draft, removeImage: event.target.checked })} /> Bỏ ảnh hiện tại</label></p>
            )}
            <label className="admin-field">Nội dung chia sẻ
              <textarea required rows={4} maxLength={1200} value={draft.quote}
                onChange={(event) => setDraft({ ...draft, quote: event.target.value })} />
            </label>
            <p><label><AnimatedToggle type="checkbox" checked={draft.published}
              onChange={(event) => setDraft({ ...draft, published: event.target.checked })} /> Hiển thị trên trang chủ</label></p>
            <div className="admin-form-actions">
              <ProgressButton busy={busy && !!file} percent={upload.percent} outcome={upload.outcome} className="admin-btn admin-btn--primary" disabled={busy || !!fileError} type="submit">Lưu lời chia sẻ</ProgressButton>
              {editing && <button className="admin-btn admin-btn--neutral" type="button" onClick={() => edit(null)}>Hủy sửa</button>}
            </div>
          </fieldset>
        </form>
      </section>
      <section className="admin-card">
        <h2>Lời chia sẻ đã lưu</h2>
        {status === "loading" && <Skeleton label="Đang tải…" shape="compact" />}
        {status === "error" && <p role="alert">Không tải được lời chia sẻ. Vui lòng tải lại trang.</p>}
        {status === "ready" && items.length === 0 && <p className="admin-hint">Chưa có lời chia sẻ.</p>}
        <ul className="testimonial-admin-list">
          {items.map((item) => (
            <li key={item.id}>
              <div><strong>{item.author}</strong>
                <p className="admin-hint">{item.published ? "Đang hiển thị" : "Bản nháp"} · Thứ tự {item.displayOrder}</p>
              </div>
              <div className="admin-form-actions">
                <button type="button" className="admin-btn admin-btn--neutral" disabled={busy} onClick={() => edit(item)}>Sửa</button>
                <button type="button" className="admin-btn admin-btn--danger" disabled={busy} onClick={() => void remove(item)}>Xóa</button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
