import { PrismaClient } from '@prisma/client';

// Один клиент на процесс: иначе каждый API-файл и каждый hot-reload открывают свой пул соединений
const store = globalThis as unknown as { prisma?: PrismaClient };

export const prisma = store.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') store.prisma = prisma;
