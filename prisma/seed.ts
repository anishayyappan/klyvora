import { prisma } from "../src/lib/prisma";
import { hashPassword } from "../src/lib/crypto";
import { compileEmailDesign } from "../src/services/email-builder";

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to run demo seed in production.");
  }

  const email = "demo@klyvora.io";
  const existing = await prisma.user.findUnique({ where: { emailNormalized: email } });
  if (existing) {
    console.log("Demo seed already present.");
    return;
  }

  const user = await prisma.user.create({
    data: {
      name: "Aarav Mehta",
      email,
      emailNormalized: email,
      passwordHash: hashPassword("DemoPass123!"),
      isPlatformAdmin: true,
    },
  });

  const ws = await prisma.workspace.create({
    data: {
      name: "Velvet Botanics",
      slug: "velvet-botanics",
      businessName: "Velvet Botanics India Pvt Ltd",
      currency: "INR",
      timezone: "Asia/Kolkata",
      onboardingStep: 5,
    },
  });

  await prisma.workspaceMember.create({
    data: { workspaceId: ws.id, userId: user.id, role: "OWNER" },
  });

  await prisma.subscription.create({
    data: {
      workspaceId: ws.id,
      planCode: "GROWTH",
      status: "ACTIVE",
      maxActiveContacts: 25000,
      monthlyEmailQuota: 100000,
      currentPeriodEnd: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    },
  });

  const design = {
    backgroundColor: "#F8FAFC",
    contentWidth: 600,
    blocks: [
      {
        id: "h1",
        type: "header" as const,
        props: { title: "Velvet Botanics", backgroundColor: "#00337C", textColor: "#FFFFFF" },
      },
      {
        id: "t1",
        type: "text" as const,
        props: { content: "Hi {{first_name}}, welcome to Velvet Botanics." },
      },
      {
        id: "f1",
        type: "footer" as const,
        props: { company: "Velvet Botanics", address: "Bengaluru, India" },
      },
    ],
  };
  const compiled = compileEmailDesign(design);

  await prisma.emailTemplate.create({
    data: {
      workspaceId: ws.id,
      name: "Welcome Series — Starter",
      category: "welcome",
      subject: "Welcome to Velvet Botanics, {{first_name}}!",
      designJson: JSON.stringify(design),
      htmlContent: compiled.html,
      textContent: compiled.text,
      isStarter: true,
    },
  });

  console.log("Seeded demo user: demo@klyvora.io / DemoPass123!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
