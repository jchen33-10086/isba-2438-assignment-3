import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { loggedJson } from "../../../../lib/request-log";
import { normalizeText } from "../../../../lib/entities";
import { getPrisma } from "../../../../lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(
  request: NextRequest,
  { params }: Params
) {
  await connection();
  const { id } = await params;
  const resource = await getPrisma().resource.findUnique({
    where: { id },
    include: { notes: { orderBy: { createdAt: "asc" } } },
  });
  if (!resource) {
    return loggedJson(request, { errors: ["Resource not found."] }, 404);
  }
  return loggedJson(
    request,
    resource.notes.map((note) => ({
      id: note.id,
      content: note.content,
      createdAt: note.createdAt.toISOString(),
    })),
    200
  );
}

export async function POST(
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

  const resource = await getPrisma().resource.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!resource) {
    return loggedJson(request, { errors: ["Resource not found."] }, 404);
  }

  const note = await getPrisma().practiceNote.create({
    data: { content, resourceId: id },
  });

  return loggedJson(
    request,
    { id: note.id, content: note.content, createdAt: note.createdAt.toISOString() },
    201
  );
}
