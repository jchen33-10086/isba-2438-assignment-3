import "dotenv/config";
import { PrismaClient } from "../app/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const connectionString =
  process.env.DATABASE_URL ?? "postgresql://portfolio:portfolio@localhost:5432/portfolio";

const adapter = new PrismaPg({ connectionString });
const prisma = new PrismaClient({ adapter });

const topics = [
  {
    name: "SQL",
    resources: [
      {
        title: "PostgreSQL Tutorial",
        url: "https://www.postgresqltutorial.com/",
        notes: ["Great step-by-step reference for joins and window functions."],
      },
      {
        title: "Use The Index, Luke",
        url: "https://use-the-index-luke.com/",
        notes: [],
      },
    ],
  },
  {
    name: "Next.js",
    resources: [
      {
        title: "Next.js Documentation",
        url: "https://nextjs.org/docs",
        notes: ["App Router guide and caching behavior live here."],
      },
    ],
  },
];

async function main() {
  for (const topicData of topics) {
    const topic = await prisma.topic.upsert({
      where: { nameKey: topicData.name.toLowerCase() },
      update: {},
      create: {
        name: topicData.name,
        nameKey: topicData.name.toLowerCase(),
      },
    });

    for (const resourceData of topicData.resources) {
      const existing = await prisma.resource.findFirst({
        where: { url: resourceData.url, topicId: topic.id },
      });
      if (existing) {
        continue;
      }
      await prisma.resource.create({
        data: {
          title: resourceData.title,
          url: resourceData.url,
          topicId: topic.id,
          notes: {
            create: resourceData.notes.map((content) => ({ content })),
          },
        },
      });
    }
  }

  const counts = await prisma.$transaction([
    prisma.topic.count(),
    prisma.resource.count(),
    prisma.practiceNote.count(),
  ]);
  console.log(
    `Seed complete: ${counts[0]} topics, ${counts[1]} resources, ${counts[2]} practice notes.`
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
