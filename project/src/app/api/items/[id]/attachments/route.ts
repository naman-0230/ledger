import { db } from "@/db";
import { hubItems } from "@/db/schema";
import { eq } from "drizzle-orm";
import { NextRequest } from "next/server";
import type { Attachment } from "@/db/schema";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB per file
const MAX_ATTACHMENTS = 5;
const ALLOWED_MIMES = ["image/jpeg", "image/png", "image/webp", "image/gif", "application/pdf"];

function getId(value: string): number | null {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function generateId(): string {
  return `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
}

// Add an attachment
export async function POST(request: NextRequest, context: RouteContext) {
  const id = getId((await context.params).id);
  if (!id) return Response.json({ error: "Invalid item id." }, { status: 400 });

  try {
    const body = (await request.json()) as {
      name?: unknown;
      mimeType?: unknown;
      sizeBytes?: unknown;
      dataUrl?: unknown;
    };

    const name = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const mimeType = typeof body.mimeType === "string" ? body.mimeType : "";
    const sizeBytes = Number(body.sizeBytes);
    const dataUrl = typeof body.dataUrl === "string" ? body.dataUrl : "";

    if (!name || !dataUrl) {
      return Response.json({ error: "Missing file data." }, { status: 400 });
    }
    if (!ALLOWED_MIMES.includes(mimeType)) {
      return Response.json({ error: "Unsupported file type." }, { status: 400 });
    }
    if (!Number.isFinite(sizeBytes) || sizeBytes < 0 || sizeBytes > MAX_BYTES) {
      return Response.json({ error: "File too large (max 2MB)." }, { status: 400 });
    }
    if (!dataUrl.startsWith("data:")) {
      return Response.json({ error: "Invalid data URL." }, { status: 400 });
    }

    const [existing] = await db.select().from(hubItems).where(eq(hubItems.id, id));
    if (!existing) return Response.json({ error: "Item not found." }, { status: 404 });

    const currentAttachments = existing.attachments ?? [];
    if (currentAttachments.length >= MAX_ATTACHMENTS) {
      return Response.json(
        { error: `Max ${MAX_ATTACHMENTS} attachments per item.` },
        { status: 400 },
      );
    }

    const attachment: Attachment = {
      id: generateId(),
      name,
      mimeType,
      sizeBytes,
      dataUrl,
      addedAt: new Date().toISOString(),
    };

    const updated = [...currentAttachments, attachment];

    await db
      .update(hubItems)
      .set({ attachments: updated, updatedAt: new Date() })
      .where(eq(hubItems.id, id));

    return Response.json({ ok: true, attachment });
  } catch {
    return Response.json({ error: "Upload failed." }, { status: 400 });
  }
}

// Delete an attachment
export async function DELETE(request: NextRequest, context: RouteContext) {
  const id = getId((await context.params).id);
  if (!id) return Response.json({ error: "Invalid item id." }, { status: 400 });

  const attachmentId = request.nextUrl.searchParams.get("attachmentId");
  if (!attachmentId) return Response.json({ error: "Attachment id required." }, { status: 400 });

  try {
    const [existing] = await db.select().from(hubItems).where(eq(hubItems.id, id));
    if (!existing) return Response.json({ error: "Item not found." }, { status: 404 });

    const updated = (existing.attachments ?? []).filter((a) => a.id !== attachmentId);

    await db
      .update(hubItems)
      .set({ attachments: updated, updatedAt: new Date() })
      .where(eq(hubItems.id, id));

    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Delete failed." }, { status: 400 });
  }
}