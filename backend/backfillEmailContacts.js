const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const { PrismaLibSql } = require('@prisma/adapter-libsql');

const dbCheckPath = path.join(__dirname, 'prisma', 'dev.db');
if (!fs.existsSync(dbCheckPath)) {
  console.error('Database file not found at:', dbCheckPath);
  process.exit(1);
}

const prisma = new PrismaClient({
  adapter: new PrismaLibSql({ url: 'file:./prisma/dev.db' }),
});

async function main() {
  const users = await prisma.user.findMany({
    where: { status: 'Active' },
    select: { id: true, email: true, username: true, role: true, accountSource: true },
  });

  // Match all auto-captured email contacts (role 'User' with auto-generated _12345 suffix)
  const emailContacts = users.filter(
    (u) => u.role === 'User' && u.username && /_\d{5}$/.test(u.username)
  );

  if (emailContacts.length > 0) {
    const res = await prisma.user.updateMany({
      where: { id: { in: emailContacts.map((u) => u.id) } },
      data: { accountSource: 'EMAIL_CONTACT' },
    });
    console.log(`Reclassified ${res.count} email contacts to EMAIL_CONTACT.`);
  } else {
    console.log('No matching *_12345 email contacts found to update.');
  }

  const counts = await prisma.user.groupBy({
    by: ['accountSource'],
    _count: true,
    where: { status: 'Active' },
  });

  console.log('Active User Breakdown:', counts);
}

main()
  .catch((err) => {
    console.error('Backfill error:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });