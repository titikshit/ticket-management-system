import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "../src/lib/password.js";
import { env } from "../src/config/env.js";

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
const prisma = new PrismaClient({ adapter });

async function main() {
  if (env.NODE_ENV === "production") {
    throw new Error("Refusing to seed a production database");
  }

  const adminEmail = process.env.SEED_ADMIN_EMAIL;
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;

  if (!adminEmail || !adminPassword) {
    throw new Error("SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set");
  }

  const existing = await prisma.user.findUnique({ where: { email: adminEmail } });

  if (!existing) {
    const passwordHash = await hashPassword(adminPassword);
    await prisma.user.create({
      data: { email: adminEmail, passwordHash, name: "Admin", role: "ADMIN" },
    });
    console.log("Created admin user");
  } else {
    console.log("Admin user already exists");
  }

  const events = [
    { code: "CONC001", name: "Arijit Singh Live", venue: "National Stadium", category: "concert", startsAt: new Date("2027-03-15T19:00:00Z"), price: 49.99, capacity: 500, seatsAvailable: 500 },
    { code: "CONF001", name: "Tech Summit 2027", venue: "Convention Center", category: "conference", startsAt: new Date("2027-04-10T09:00:00Z"), price: 199.99, capacity: 1000, seatsAvailable: 1000 },
    { code: "SPRT001", name: "Championship Final", venue: "Sports Arena", category: "sports", startsAt: new Date("2027-05-20T15:00:00Z"), price: 89.99, capacity: 300, seatsAvailable: 300 },
    { code: "THTR001", name: "Hamlet", venue: "Royal Theatre", category: "theatre", startsAt: new Date("2027-06-05T20:00:00Z"), price: 39.99, capacity: 200, seatsAvailable: 200 },
    { code: "PAST001", name: "Old Event", venue: "Town Hall", category: "concert", startsAt: new Date("2025-01-01T20:00:00Z"), price: 29.99, capacity: 100, seatsAvailable: 0 },
    { code: "SOLD001", name: "Sold Out Show", venue: "Small Venue", category: "concert", startsAt: new Date("2027-07-01T20:00:00Z"), price: 59.99, capacity: 50, seatsAvailable: 0 },
  ];

  for (const event of events) {
    const exists = await prisma.event.findUnique({ where: { code: event.code } });
    if (!exists) {
      await prisma.event.create({ data: event });
      console.log(`Created event: ${event.code}`);
    } else {
      console.log(`Event ${event.code} already exists`);
    }
  }

  await prisma.$disconnect();
}

main()
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });