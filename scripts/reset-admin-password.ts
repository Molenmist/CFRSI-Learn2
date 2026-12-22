
import { createInterface } from "node:readline";
import { hashPassword } from "../src/lib/password";
import { prisma } from "../src/lib/prisma";

function readHidden(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdin.setRawMode) {
    throw new Error("Run this script in an interactive terminal.");
  }

  return new Promise((resolve, reject) => {
    let value = "";
    process.stdout.write(prompt);
    process.stdin.setRawMode(true);
    process.stdin.resume();

    const cleanup = () => {
      process.stdin.setRawMode(false);
      process.stdin.pause();
      process.stdin.removeListener("data", onData);
      process.stdout.write("\n");
    };

    const onData = (chunk: Buffer) => {
      for (const char of chunk.toString("utf8")) {
        if (char === "\u0003") {
          cleanup();
          reject(new Error("Password reset cancelled."));
          return;
        }

        if (char === "\r" || char === "\n") {
          cleanup();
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

    process.stdin.on("data", onData);
  });
}

async function main() {
  const email = "learnweavee@gmail.com";

  const user = await prisma.user.findUnique({ where: { email } });

  if (!user) {
    throw new Error("Account not found.");
  }

  const password = await readHidden("Enter new password: ");

  if (password.length < 12) {
    throw new Error("Password must contain at least 12 characters.");
  }

  const confirmation = await readHidden("Confirm new password: ");

  if (password !== confirmation) {
    throw new Error("Passwords do not match.");
  }

  const passwordHash = await hashPassword(password);

  await prisma.user.update({
    where: { email },
    data: { passwordHash },
  });

  console.log("Password updated successfully.");
}

main()
  .catch((error) => {
    console.error("Reset failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
