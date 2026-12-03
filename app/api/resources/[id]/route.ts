import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { loggedJson } from "../../../lib/request-log";
import { normalizeText, isValidHttpUrl } from "../../../lib/entities";
import { getResource, updateResource } from "../../../lib/resources";
import { getPrisma } from "../../../lib/prisma";

type Params = { params: Promise<{ id: string }> };

export async function GET(
  request: NextRequest,
  { params }: Params
) {
  await connection();
  const { id } = await params;
  const resource = await getResource(id);
  if (!resource) {
    return loggedJson(request, { errors: ["Resource not found."] }, 404);
  }
  return loggedJson(request, resource, 200);
}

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

  const title = normalizeText(payload.title);
  const url = normalizeText(payload.url);
  const topic = normalizeText(payload.topic);

  const errors: string[] = [];
  if (title.length === 0) {
    errors.push("Title cannot be blank.");
  }
  if (!isValidHttpUrl(url)) {
    errors.push("URL must be a valid http(s) link.");
  }
  if (topic.length === 0) {
    errors.push("Topic cannot be blank.");
  }

  if (errors.length > 0) {
    return loggedJson(request, { errors }, 400);
  }

  const updated = await updateResource(id, { title, url, topic });
  if (!updated) {
    return loggedJson(request, { errors: ["Resource not found."] }, 404);
  }

  return loggedJson(request, updated, 200);
}

export async function DELETE(
  request: NextRequest,
  { params }: Params
) {
  const { id } = await params;
  const existing = await getPrisma().resource.findUnique({
    where: { id },
    select: { id: true },
  });
  if (!existing) {
    return loggedJson(request, { errors: ["Resource not found."] }, 404);
  }
  await getPrisma().resource.delete({ where: { id } });
  return loggedJson(request, { status: "deleted" }, 200);
}
