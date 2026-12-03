import type { NextRequest } from "next/server";
import { loggedJson } from "../../../lib/request-log";
import { normalizeText } from "../../../lib/entities";
import { getPrisma } from "../../../lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function PUT(
  request: NextRequest,
  { params }: Params
) {
  const { id } = await params;

  let payload: Record<string, unknown>;
  try {
    const parsed: unknown = await request.json();
    if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
      return loggedJson(request, { errors: ["Invalid request body."] }, 400);
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return loggedJson(request, { errors: ["Invalid request body."] }, 400);
  }

  const content = normalizeText(payload.content);
  if (content.length === 0) {
    return loggedJson(request, { errors: ["Note content cannot be blank."] }, 400);
  }

  const existing = await getPrisma().practiceNote.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return loggedJson(request, { errors: ["Note not found."] }, 404);
  }

  const note = await getPrisma().practiceNote.update({
    where: { id },
    data: { content },
  });

  return loggedJson(
    request,
    { id: note.id, content: note.content, createdAt: note.createdAt.toISOString() },
    200
  );
}

export async function DELETE(
  request: NextRequest,
  { params }: Params
) {
  const { id } = await params;
  const existing = await getPrisma().practiceNote.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return loggedJson(request, { errors: ["Note not found."] }, 404);
  }
  await getPrisma().practiceNote.delete({ where: { id } });
  return loggedJson(request, { status: "deleted" }, 200);
}
