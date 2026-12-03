import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

let client: PrismaClient | null = null;

export function getPrisma(): PrismaClient {
  if (client) {
    return client;
  }
  if (globalForPrisma.prisma) {
    client = globalForPrisma.prisma;
    return client;
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error(
      "DATABASE_URL is not set. Set it in .env (local) or the environment (Docker)."
    );
  }
  const adapter = new PrismaPg({ connectionString });
  client = new PrismaClient({ adapter });
  if (process.env.NODE_ENV !== "production") {
    globalForPrisma.prisma = client;
  }
  return client;
}
