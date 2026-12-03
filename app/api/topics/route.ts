import type { NextRequest } from "next/server";
import { connection } from "next/server";
import { loggedJson } from "../../lib/request-log";
import { listTopics } from "../../lib/resources";

export async function GET(request: NextRequest) {
  await connection();
  const topics = await listTopics();
  return loggedJson(request, topics, 200);
}
