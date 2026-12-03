import { Prisma } from "../generated/prisma/client";
import { getPrisma } from "./prisma";
import type { PracticeNote, Resource } from "./types";

type ResourceRow = {
  id: string;
  title: string;
  url: string;
  topicId: number;
  topic: { name: string };
  notes: { id: string; content: string; createdAt: Date }[];
  createdAt: Date;
};

type Tx = Prisma.TransactionClient;

export function serializeResource(row: ResourceRow): Resource {
  return {
    id: row.id,
    title: row.title,
    url: row.url,
    topicId: row.topicId,
    topic: row.topic.name,
    notes: row.notes.map(
      (note): PracticeNote => ({
        id: note.id,
        content: note.content,
        createdAt: note.createdAt.toISOString(),
      })
    ),
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listResources(): Promise<Resource[]> {
  const rows = await getPrisma().resource.findMany({
    include: {
      topic: true,
      notes: { orderBy: { createdAt: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  return rows.map(serializeResource);
}

export async function getResource(id: string): Promise<Resource | null> {
  const row = await getPrisma().resource.findUnique({
    where: { id },
    include: {
      topic: true,
      notes: { orderBy: { createdAt: "asc" } },
    },
  });
  return row ? serializeResource(row) : null;
}

function resolveTopicId(tx: Tx, topicName: string) {
  const name = topicName.trim();
  return tx.topic.upsert({
    where: { nameKey: name.toLowerCase() },
    update: {},
    create: { name, nameKey: name.toLowerCase() },
    select: { id: true },
  });
}

const CONFLICT_RETRIES = 3;

function isTopicUniqueConflict(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function createResource(input: {
  title: string;
  url: string;
  topic: string;
  notes?: string;
}): Promise<{ id: string; title: string }> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await getPrisma().$transaction(async (tx) => {
        const topic = await resolveTopicId(tx, input.topic);
        return tx.resource.create({
          data: {
            title: input.title,
            url: input.url,
            topicId: topic.id,
            ...(input.notes && input.notes.length > 0
              ? { notes: { create: { content: input.notes } } }
              : {}),
          },
          select: { id: true, title: true },
        });
      });
    } catch (error) {
      if (isTopicUniqueConflict(error) && attempt < CONFLICT_RETRIES) {
        continue;
      }
      throw error;
    }
  }
}

export async function updateResource(
  id: string,
  input: { title: string; url: string; topic: string }
): Promise<Resource | null> {
  for (let attempt = 1; ; attempt += 1) {
    try {
      return await getPrisma().$transaction(async (tx) => {
        const existing = await tx.resource.findUnique({
          where: { id },
          select: { id: true },
        });
        if (!existing) {
          return null;
        }
        const topic = await resolveTopicId(tx, input.topic);
        const row = await tx.resource.update({
          where: { id },
          data: { title: input.title, url: input.url, topicId: topic.id },
          include: {
            topic: true,
            notes: { orderBy: { createdAt: "asc" } },
          },
        });
        return serializeResource(row);
      });
    } catch (error) {
      if (isTopicUniqueConflict(error) && attempt < CONFLICT_RETRIES) {
        continue;
      }
      throw error;
    }
  }
}

export async function listTopics() {
  const topics = await getPrisma().topic.findMany({
    select: {
      id: true,
      name: true,
      _count: { select: { resources: true } },
    },
    orderBy: { name: "asc" },
  });
  return topics.map((topic) => ({
    id: topic.id,
    name: topic.name,
    resourceCount: topic._count.resources,
  }));
}
