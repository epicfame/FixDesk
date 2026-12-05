import { prisma } from "./prisma.js";

export async function notify(
  userIds: (string | null | undefined)[],
  actorId: string,
  data: { type: string; title: string; message: string; ticketId?: string },
) {
  const targets = [...new Set(userIds.filter((id): id is string => !!id && id !== actorId))];
  if (targets.length === 0) return;
  await prisma.notification.createMany({
    data: targets.map((userId) => ({ userId, ...data })),
  });
}

export async function staffIds() {
  const staff = await prisma.user.findMany({
    where: { role: { in: ["ADMIN", "AGENT"] }, isActive: true },
    select: { id: true },
  });
  return staff.map((s) => s.id);
}
