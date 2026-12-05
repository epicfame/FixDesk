/**
 * FixDesk seed data.
 * Deterministic (fixed-seed PRNG) so the data shape is the same on every reset.
 * Run: npm run db:seed
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// ---------- Deterministic PRNG (mulberry32) ----------
let seed = 20261205;
function rand() {
  seed |= 0;
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
const between = (min: number, max: number) => min + Math.floor(rand() * (max - min + 1));
const weighted = <T>(items: [T, number][]) => {
  const total = items.reduce((s, [, w]) => s + w, 0);
  let r = rand() * total;
  for (const [v, w] of items) {
    if ((r -= w) <= 0) return v;
  }
  return items[0][0];
};
const addMinutes = (d: Date, m: number) => new Date(d.getTime() + m * 60_000);
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");

const SLA_HOURS = { URGENT: 4, HIGH: 8, MEDIUM: 24, LOW: 72 } as const;
const PRIORITY_WEIGHT = { LOW: 1, MEDIUM: 2, HIGH: 3, URGENT: 4 } as const;
const STATUS_LABEL: Record<string, string> = { IN_PROGRESS: "In Progress", RESOLVED: "Resolved" };
type Priority = keyof typeof SLA_HOURS;

const PASSWORD = "Password123!";
const DOMAIN = "fixdesk.test";

const CATEGORIES = [
  { name: "Hardware", icon: "monitor", color: "#6366F1", description: "Laptops, PCs, monitors, keyboards, mice and other hardware" },
  { name: "Software", icon: "app-window", color: "#0EA5E9", description: "Installs, licenses and application errors" },
  { name: "Network & Internet", icon: "wifi", color: "#14B8A6", description: "Wi-Fi, LAN, VPN, slow connections" },
  { name: "Access & Accounts", icon: "key-round", color: "#F59E0B", description: "Password resets, folder/app access, email accounts" },
  { name: "Printers & Scanners", icon: "printer", color: "#EC4899", description: "Paper jams, empty ink, undetected scanners" },
  { name: "Email & Collaboration", icon: "mail", color: "#8B5CF6", description: "Outlook, calendar, Teams, shared mailboxes" },
  { name: "ERP / Internal Systems", icon: "database", color: "#EF4444", description: "ERP module errors, reports, approvals" },
  { name: "New Equipment Request", icon: "package-plus", color: "#22C55E", description: "Requests for new laptops, accessories or devices" },
];

const TEMPLATES: Record<string, { title: string; desc: string }[]> = {
  Hardware: [
    { title: "Laptop won't turn on after an update", desc: "This morning my laptop won't power on at all after an automatic update last night. The charger light is on but the screen stays black." },
    { title: "Second monitor not detected", desc: "The external monitor connected via HDMI hasn't been detected since yesterday. I already tried a different cable but nothing changed." },
    { title: "Several laptop keys not working", desc: "The E, R and T keys on my laptop keyboard don't respond. It's slowing down my daily data entry." },
    { title: "Laptop battery drains fast and runs hot", desc: "The battery only lasts about 40 minutes and the bottom of the laptop gets very hot during use." },
  ],
  Software: [
    { title: "Microsoft Excel keeps freezing", desc: "Whenever I open the large monthly report file, Excel stops responding and eventually closes by itself." },
    { title: "Need a graphic design app installed", desc: "Please install a design application so the marketing team can create materials for the new product launch." },
    { title: "Antivirus license has expired", desc: "I'm getting a notification that the antivirus license on my PC has expired and needs to be renewed." },
    { title: "Attendance app crashes on launch", desc: "Since this morning the attendance app shows a 'connection timeout' error every time I open it." },
  ],
  "Network & Internet": [
    { title: "Wi-Fi on the 3rd floor keeps dropping", desc: "The Wi-Fi on the 3rd floor disconnects every 10-15 minutes, especially in meeting room B." },
    { title: "VPN won't connect from home", desc: "When working from home, the office VPN fails with 'authentication failed' even though my password is correct." },
    { title: "Internet is very slow in the warehouse", desc: "Internet in the warehouse is so slow that the barcode scanners keep failing to sync with the server." },
    { title: "No connection from desk LAN port", desc: "The LAN port at my desk gives no connection at all; the network icon shows a red cross." },
  ],
  "Access & Accounts": [
    { title: "Reset Windows account password", desc: "My Windows account got locked after entering the wrong password a few times. Please help me reset it." },
    { title: "Request access to Finance shared folder", desc: "I need read-only access to the Finance shared folder for the monthly reconciliation report." },
    { title: "New hire account not created yet", desc: "A new hire on my team starts next Monday. Please create their email account and system access." },
    { title: "Can't log in to the HR portal", desc: "Logging in to the HR portal always sends me back to the login page without any error message." },
  ],
  "Printers & Scanners": [
    { title: "2nd floor printer keeps jamming", desc: "The printer near the 2nd floor pantry jams every time I print more than 5 pages." },
    { title: "Scanner not detected on PC", desc: "The USB scanner isn't detected by my PC after I moved desks." },
    { title: "Prints come out streaky and faded", desc: "Color prints are streaky and faded; the ink or print head probably needs cleaning." },
  ],
  "Email & Collaboration": [
    { title: "Outlook not syncing with the server", desc: "New emails haven't arrived in Outlook since yesterday afternoon, but they show up in webmail." },
    { title: "Request a shared team mailbox", desc: "The customer service team needs a new shared mailbox for incoming customer emails." },
    { title: "Meeting invites not showing in calendar", desc: "Meeting invites from colleagues don't appear in my calendar even though the invitation emails arrive." },
  ],
  "ERP / Internal Systems": [
    { title: "Error posting journal in accounting module", desc: "I get a 'period closed' error when posting a journal entry for the current date in the ERP accounting module." },
    { title: "Stock report doesn't match physical count", desc: "The warehouse stock report in the system differs from the physical stock count for several SKUs." },
    { title: "PO approval stuck in the system", desc: "A purchase order approved by my manager has been stuck as pending in the system for more than 2 days." },
  ],
  "New Equipment Request": [
    { title: "Laptop request for new hires", desc: "Please prepare 2 laptops for new Sales hires joining next month." },
    { title: "Headset request for CS team", desc: "The customer service team needs 5 new headsets because the old ones are broken." },
    { title: "Extra monitor for the design team", desc: "The design team needs an additional 27-inch monitor for editing work." },
  ],
};

const STAFF_REPLIES = [
  "Hi, thanks for reporting this. We're looking into it now.",
  "Could you send us a screenshot of the error message?",
  "We've done an initial check — we'll update you shortly.",
  "We'll stop by your desk around 1 PM today.",
  "We've applied a fix. Could you try again?",
  "We're waiting for a replacement part from the vendor, ETA 2 business days.",
];
const REQUESTER_REPLIES = [
  "Great, thanks for the help.",
  "I've attached the screenshot.",
  "It's still happening, could you take another look?",
  "It's working again, thank you!",
  "I'll be at my desk until 5 PM.",
];
const INTERNAL_NOTES = [
  "Probably a driver issue — try rolling back first.",
  "Escalate to the infra team if it's not fixed by tomorrow.",
  "This user has reported the same issue 3 times, check the hardware.",
];

async function main() {
  console.log("🧹 Clearing old data...");
  await prisma.notification.deleteMany();
  await prisma.ticketActivity.deleteMany();
  await prisma.attachment.deleteMany();
  await prisma.comment.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  console.log("👤 Creating users...");
  const admin = await prisma.user.create({
    data: { name: "Diana Lee", email: `admin@${DOMAIN}`, passwordHash, role: "ADMIN", department: "IT", phone: "+1-555-0100" },
  });
  const agentData = [
    ["Ben Carter", "ben"],
    ["Sarah Kim", "sarah"],
    ["Andre Silva", "andre"],
    ["Yusuf Rahman", "yusuf"],
  ];
  const agents = [];
  for (const [name, user] of agentData) {
    agents.push(
      await prisma.user.create({ data: { name, email: `${user}@${DOMAIN}`, passwordHash, role: "AGENT", department: "IT Support" } }),
    );
  }
  const requesterData: [string, string, string][] = [
    ["Emily Clark", "emily", "Finance"],
    ["Marcus Reed", "marcus", "Warehouse"],
    ["Olivia Bennett", "olivia", "Marketing"],
    ["Henry Walsh", "henry", "Production"],
    ["Fiona Hayes", "fiona", "HR"],
    ["Ryan Brooks", "ryan", "Sales"],
    ["Nina Patel", "nina", "Customer Service"],
    ["Lucas Moore", "lucas", "Purchasing"],
    ["Grace Liu", "grace", "Finance"],
    ["Felix Novak", "felix", "Production"],
    ["Isabel Cruz", "isabel", "Marketing"],
    ["Tom Fischer", "tom", "Warehouse"],
  ];
  const requesters = [];
  for (const [name, user, department] of requesterData) {
    requesters.push(
      await prisma.user.create({
        data: { name, email: `${user}@${DOMAIN}`, passwordHash, role: "REQUESTER", department, phone: `+1-555-${between(1000, 9999)}` },
      }),
    );
  }
  // One inactive user to practice filters/badges and the 403 login case
  await prisma.user.create({
    data: { name: "Jake Morris", email: `jake@${DOMAIN}`, passwordHash, role: "REQUESTER", department: "Production", isActive: false },
  });
  const staff = [admin, ...agents];

  console.log("🏷️  Creating categories...");
  const categories = [];
  for (const c of CATEGORIES) {
    categories.push(await prisma.category.create({ data: { ...c, slug: slugify(c.name) } }));
  }
  await prisma.category.create({
    data: { name: "Phone & PBX", slug: "phone-pbx", icon: "phone", color: "#64748B", description: "Desk phones and extensions (no longer used)", isActive: false },
  });

  console.log("🎫 Creating tickets...");
  const now = new Date();
  const TOTAL = 150;
  const counters = new Map<string, number>();

  for (let i = 0; i < TOTAL; i++) {
    // Tickets spread over the last 60 days, more recent = more frequent
    const daysAgo = Math.floor(Math.pow(rand(), 1.6) * 60);
    const createdAt = new Date(now);
    createdAt.setDate(now.getDate() - daysAgo);
    createdAt.setHours(between(7, 17), between(0, 59), between(0, 59), 0);
    if (createdAt > now) createdAt.setTime(now.getTime() - between(10, 300) * 60_000);

    const category = pick(categories);
    const tpl = pick(TEMPLATES[category.name]);
    const requester = pick(requesters);
    const priority = weighted<Priority>([["LOW", 25], ["MEDIUM", 40], ["HIGH", 25], ["URGENT", 10]]);
    const dueAt = addMinutes(createdAt, SLA_HOURS[priority] * 60);

    // Older tickets are more likely to be finished
    let status: string;
    if (daysAgo > 14) status = weighted([["CLOSED", 68], ["RESOLVED", 20], ["CANCELLED", 8], ["IN_PROGRESS", 2], ["WAITING", 2]]);
    else if (daysAgo > 3) status = weighted([["CLOSED", 35], ["RESOLVED", 30], ["IN_PROGRESS", 12], ["WAITING", 8], ["OPEN", 5], ["CANCELLED", 10]]);
    else status = weighted([["OPEN", 40], ["IN_PROGRESS", 30], ["WAITING", 10], ["RESOLVED", 15], ["CANCELLED", 5]]);

    const assignee = status === "OPEN" ? (rand() < 0.3 ? pick(agents) : null) : status === "CANCELLED" && rand() < 0.5 ? null : pick(staff);

    const ym = `${String(createdAt.getFullYear()).slice(2)}${String(createdAt.getMonth() + 1).padStart(2, "0")}`;
    const seq = (counters.get(ym) ?? 0) + 1;
    counters.set(ym, seq);
    const code = `FXD-${ym}-${String(seq).padStart(4, "0")}`;

    // Timeline
    const minutesSinceCreate = Math.max(5, Math.floor((now.getTime() - createdAt.getTime()) / 60_000));
    const firstResponseAt = assignee && status !== "OPEN" ? addMinutes(createdAt, between(5, Math.min(180, minutesSinceCreate))) : null;
    let resolvedAt: Date | null = null;
    let closedAt: Date | null = null;
    if (status === "RESOLVED" || status === "CLOSED") {
      // ~75% resolved within SLA
      const slaMin = SLA_HOURS[priority] * 60;
      const dur = rand() < 0.75 ? between(Math.floor(slaMin * 0.2), slaMin) : between(slaMin + 30, slaMin * 3);
      resolvedAt = addMinutes(createdAt, Math.min(dur, minutesSinceCreate - 1));
      if (status === "CLOSED") closedAt = addMinutes(resolvedAt, Math.min(between(60, 2880), Math.max(1, Math.floor((now.getTime() - resolvedAt.getTime()) / 60_000))));
    }
    const rating = (status === "CLOSED" || status === "RESOLVED") && rand() < 0.6 ? weighted([[5, 45], [4, 35], [3, 12], [2, 5], [1, 3]]) : null;
    const lastEvent = closedAt ?? resolvedAt ?? firstResponseAt ?? createdAt;

    const ticket = await prisma.ticket.create({
      data: {
        code,
        title: tpl.title,
        description: tpl.desc,
        status,
        priority,
        priorityRank: PRIORITY_WEIGHT[priority],
        categoryId: category.id,
        requesterId: requester.id,
        assigneeId: assignee?.id ?? null,
        dueAt,
        firstResponseAt,
        resolvedAt,
        closedAt,
        rating,
        ratingComment: rating ? pick(["Fast and friendly, thank you!", "Spot-on fix.", "Took a while, but it's sorted.", null, null]) : null,
        createdAt,
        updatedAt: lastEvent,
      },
    });

    // Activities
    const acts: { actorId: string; type: string; fromValue?: string | null; toValue?: string | null; note?: string | null; createdAt: Date }[] = [
      { actorId: requester.id, type: "CREATED", toValue: "OPEN", createdAt },
    ];
    if (assignee) acts.push({ actorId: admin.id, type: "ASSIGNED", fromValue: null, toValue: assignee.name, createdAt: addMinutes(createdAt, 3) });
    if (firstResponseAt) acts.push({ actorId: assignee!.id, type: "STATUS_CHANGED", fromValue: "OPEN", toValue: "IN_PROGRESS", createdAt: firstResponseAt });
    if (status === "WAITING") acts.push({ actorId: assignee!.id, type: "STATUS_CHANGED", fromValue: "IN_PROGRESS", toValue: "WAITING", note: "Waiting for the requester's reply / a vendor part", createdAt: addMinutes(firstResponseAt!, 30) });
    if (resolvedAt) acts.push({ actorId: assignee!.id, type: "STATUS_CHANGED", fromValue: "IN_PROGRESS", toValue: "RESOLVED", note: "Issue fixed and tested together with the user", createdAt: resolvedAt });
    if (closedAt) acts.push({ actorId: requester.id, type: "STATUS_CHANGED", fromValue: "RESOLVED", toValue: "CLOSED", createdAt: closedAt });
    if (status === "CANCELLED") acts.push({ actorId: requester.id, type: "STATUS_CHANGED", fromValue: "OPEN", toValue: "CANCELLED", note: "The issue resolved itself", createdAt: addMinutes(createdAt, between(10, 120)) });
    if (rating) acts.push({ actorId: requester.id, type: "RATED", toValue: String(rating), createdAt: addMinutes(lastEvent, 5) });

    // Comments
    const comments: { authorId: string; body: string; isInternal: boolean; createdAt: Date }[] = [];
    if (assignee && firstResponseAt) {
      const n = between(1, 4);
      let t = firstResponseAt;
      for (let c = 0; c < n; c++) {
        const fromStaff = c % 2 === 0;
        t = addMinutes(t, between(5, 90));
        if (t > now) break;
        comments.push({ authorId: fromStaff ? assignee.id : requester.id, body: fromStaff ? pick(STAFF_REPLIES) : pick(REQUESTER_REPLIES), isInternal: false, createdAt: t });
      }
      if (rand() < 0.3) comments.push({ authorId: assignee.id, body: pick(INTERNAL_NOTES), isInternal: true, createdAt: addMinutes(firstResponseAt, 2) });
    }
    for (const c of comments) acts.push({ actorId: c.authorId, type: "COMMENTED", note: c.isInternal ? "internal" : null, createdAt: c.createdAt });

    await prisma.comment.createMany({ data: comments.map((c) => ({ ...c, ticketId: ticket.id, updatedAt: c.createdAt })) });
    await prisma.ticketActivity.createMany({ data: acts.map((a) => ({ ...a, ticketId: ticket.id })) });

    // Notifications (only for tickets from the last 7 days to keep the list reasonable)
    if (daysAgo <= 7) {
      const notifs = [];
      if (assignee) notifs.push({ userId: assignee.id, type: "TICKET_ASSIGNED", title: "A ticket was assigned to you", message: `${admin.name} assigned ${code} to you: ${tpl.title}`, createdAt: addMinutes(createdAt, 3), isRead: rand() < 0.5 });
      if (firstResponseAt) notifs.push({ userId: requester.id, type: "STATUS_CHANGED", title: `${code} status changed`, message: `${assignee!.name} changed the status to ${STATUS_LABEL.IN_PROGRESS}`, createdAt: firstResponseAt, isRead: rand() < 0.5 });
      if (resolvedAt) notifs.push({ userId: requester.id, type: "STATUS_CHANGED", title: `${code} status changed`, message: `${assignee!.name} changed the status to ${STATUS_LABEL.RESOLVED}`, createdAt: resolvedAt, isRead: rand() < 0.4 });
      if (status === "OPEN") for (const s of staff) notifs.push({ userId: s.id, type: "TICKET_CREATED", title: "New ticket submitted", message: `${requester.name} created ticket ${code}: ${tpl.title}`, createdAt, isRead: rand() < 0.3 });
      await prisma.notification.createMany({ data: notifs.map((n) => ({ ...n, ticketId: ticket.id })) });
    }
  }

  const count = await prisma.ticket.count();
  console.log(`\n✅ Seed complete: ${count} tickets, ${requesters.length + 1} requesters, ${agents.length} agents, 1 admin.`);
  console.log(`\n   Every account uses the password: ${PASSWORD}`);
  console.log(`   ADMIN     : admin@${DOMAIN}`);
  console.log(`   AGENT     : ben@${DOMAIN}, sarah@${DOMAIN}, andre@${DOMAIN}, yusuf@${DOMAIN}`);
  console.log(`   REQUESTER : emily@${DOMAIN}, marcus@${DOMAIN}, olivia@${DOMAIN}, ... (see README)`);
  console.log(`   INACTIVE  : jake@${DOMAIN} (to test logging in with a deactivated account)\n`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
