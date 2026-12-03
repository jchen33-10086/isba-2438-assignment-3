import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { loggedJson } from "../../lib/request-log";
import { normalizeText, isValidHttpUrl } from "../../lib/entities";
import { createResource, listResources } from "../../lib/resources";

export async function GET(request: NextRequest) {
  await connection();
  const resources = await listResources();
  return loggedJson(request, resources, 200);
}

export async function POST(request: NextRequest) {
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
  const notes = normalizeText(payload.notes);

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

  const resource = await createResource({ title, url, topic, notes });

  return loggedJson(request, { id: resource.id, title: resource.title }, 201);
}
