import { prisma } from "../src/lib/prisma";

async function main() {
  const email = "learnweavee@gmail.com";

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  if (!user) {
    throw new Error("User not found.");
  }

  if (user.role === "SUPER_ADMIN") {
    console.log("This account is already SUPER_ADMIN.");
    return;
  }

  const updated = await prisma.user.update({
    where: { email },
    data: { role: "SUPER_ADMIN" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
    },
  });

  console.log("Account promoted successfully:");
  console.log(updated);
}

main()
  .catch((error) => {
    console.error("Promotion failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
