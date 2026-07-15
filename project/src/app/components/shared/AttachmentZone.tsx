"use client";

import { AlertCircle, FileText, Image as ImageIcon, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import type { Attachment } from "@/lib/types";

type Props = {
  itemId: number;
  attachments: Attachment[];
  onUpdate: () => Promise<void>;
};

const MAX_MB = 2;
const MAX_COUNT = 5;

export default function AttachmentZone({ itemId, attachments, onUpdate }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [previewFor, setPreviewFor] = useState<Attachment | null>(null);

  async function handleFiles(files: FileList | File[]) {
    setError("");
    const list = Array.from(files);
    if (attachments.length + list.length > MAX_COUNT) {
      setError(`Max ${MAX_COUNT} attachments per item.`);
      return;
    }

    setUploading(true);
    try {
      for (const file of list) {
        if (file.size > MAX_MB * 1024 * 1024) {
          setError(`"${file.name}" exceeds ${MAX_MB}MB.`);
          continue;
        }
        const dataUrl = await readAsDataUrl(file);
        const res = await fetch(`/api/items/${itemId}/attachments`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            dataUrl,
          }),
        });
        if (!res.ok) {
          const data = await res.json().catch(() => ({}));
          setError(data.error ?? `Failed to upload "${file.name}".`);
        }
      }
      await onUpdate();
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(attachmentId: string) {
    if (!confirm("Delete this attachment?")) return;
    try {
      await fetch(`/api/items/${itemId}/attachments?attachmentId=${attachmentId}`, {
        method: "DELETE",
      });
      await onUpdate();
    } catch {
      setError("Could not delete.");
    }
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files);
  }

  return (
    <div className="attachment-zone">
      <div className="attachment-header">
        <h4>Attachments</h4>
        <small>{attachments.length} of {MAX_COUNT}</small>
      </div>

      {attachments.length > 0 && (
        <div className="attachment-grid">
          {attachments.map((att) => {
            const isImage = att.mimeType.startsWith("image/");
            return (
              <div key={att.id} className="attachment-item">
                {isImage ? (
                  <button
                    type="button"
                    className="attachment-preview"
                    onClick={() => setPreviewFor(att)}
                  >
                    <img src={att.dataUrl} alt={att.name} />
                  </button>
                ) : (
                  <a
                    href={att.dataUrl}
                    download={att.name}
                    className="attachment-preview attachment-file"
                  >
                    <FileText size={20} />
                  </a>
                )}
                <div className="attachment-meta">
                  <span title={att.name}>{att.name}</span>
                  <em>{formatBytes(att.sizeBytes)}</em>
                </div>
                <button
                  type="button"
                  className="attachment-delete"
                  onClick={() => void handleDelete(att.id)}
                  aria-label="Delete"
                >
                  <Trash2 size={12} />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {attachments.length < MAX_COUNT && (
        <label
          className="attachment-drop"
          onDragOver={(e) => e.preventDefault()}
          onDrop={onDrop}
        >
          <input
            ref={inputRef}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
            hidden
            onChange={(e) => {
              if (e.target.files?.length) void handleFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <Upload size={16} />
          <span>{uploading ? "Uploading…" : "Drop files or click to upload"}</span>
          <small>Images or PDF · max {MAX_MB}MB each</small>
        </label>
      )}

      {error && (
        <div className="attachment-error">
          <AlertCircle size={12} /> {error}
        </div>
      )}

      {previewFor && (
        <div className="attachment-lightbox" onClick={() => setPreviewFor(null)}>
          <img src={previewFor.dataUrl} alt={previewFor.name} />
          <button className="lightbox-close" onClick={() => setPreviewFor(null)}>
            ✕
          </button>
        </div>
      )}
    </div>
  );
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}