
import { createInterface } from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { hashPassword } from "../src/lib/password";
import { prisma } from "../src/lib/prisma";

async function main() {
  const rl = createInterface({ input, output });

  try {
    const name = (await rl.question("Super Admin name: ")).trim();
    const email = (await rl.question("Super Admin email: ")).trim().toLowerCase();

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Enter a valid name and email.");
    }

    const existing = await prisma.user.findUnique({ where: { email } });

    if (existing) {
      throw new Error(
        `An account already exists for ${email}. No changes made.`
      );
    }

    const password = await new Promise<string>((resolve) => {
      const stdin = process.stdin;
      output.write("Super Admin password: ");
      stdin.setRawMode?.(true);
      stdin.resume();

      let value = "";

      const onData = (chunk: Buffer) => {
        for (const char of chunk.toString("utf8")) {
          if (char === "\u0003") {
            stdin.setRawMode?.(false);
            stdin.pause();
            output.write("\n");
            process.exit(130);
          }

          if (char === "\r" || char === "\n") {
            stdin.setRawMode?.(false);
            stdin.pause();
            stdin.removeListener("data", onData);
            output.write("\n");
            resolve(value);
            return;
          }

          if (char === "\u007f" || char === "\b") {
            value = value.slice(0, -1);
          } else {
            value += char;
          }
        }
      };

      stdin.on("data", onData);
    });

    if (password.length < 12) {
      throw new Error("Use a password of at least 12 characters.");
    }

    const passwordHash = await hashPassword(password);

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "SUPER_ADMIN",
        emailVerifiedAt: new Date(),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
      },
    });

    console.log("\nSuper Admin created successfully:");
    console.log(user);
  } finally {
    rl.close();
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("\nSetup failed:", error.message);
  process.exitCode = 1;
});
