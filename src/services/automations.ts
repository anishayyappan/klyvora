import { prisma } from "@/lib/prisma";
import { isContactEligibleForMarketing } from "@/services/audience";
import { getActiveWorkspaceProvider } from "@/services/email-providers";
import { enqueueJob } from "@/services/job-queue";
import { interpolateVariables } from "@/services/email-builder";

export async function executeAutomationStepJob(executionId: string) {
  const exec = await prisma.automationExecution.findUnique({
    where: { id: executionId },
    include: {
      flow: { include: { nodes: true } },
      contact: { include: { tags: { include: { tag: true } } } },
    },
  });

  if (!exec || !["RUNNING", "WAITING"].includes(exec.status)) {
    return { skipped: true, reason: "EXECUTION_NOT_ACTIVE" };
  }

  if (exec.flow.status !== "ACTIVE") {
    return { skipped: true, reason: "FLOW_PAUSED" };
  }

  const node = exec.flow.nodes.find((n) => n.nodeKey === exec.currentNodeKey);
  if (!node) {
    await prisma.automationExecution.update({
      where: { id: exec.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await prisma.automationFlow.update({
      where: { id: exec.flowId },
      data: { completedCount: { increment: 1 } },
    });
    return { completed: true };
  }

  const config = JSON.parse(node.configJson || "{}") as Record<string, unknown>;
  let nextKey: string | null = node.nextNodeKey;

  if (node.nodeType === "WAIT") {
    const delayMinutes = Number(config.delayMinutes || 60);
    const runAt = new Date(Date.now() + delayMinutes * 60 * 1000);

    await prisma.automationExecutionStep.create({
      data: {
        executionId: exec.id,
        nodeKey: node.nodeKey,
        nodeType: node.nodeType,
        status: "COMPLETED",
        outputJson: JSON.stringify({ delayMinutes, runAt }),
      },
    });

    if (nextKey) {
      await prisma.automationExecution.update({
        where: { id: exec.id },
        data: {
          currentNodeKey: nextKey,
          status: "WAITING",
          nextRunAt: runAt,
        },
      });
      await enqueueJob({
        workspaceId: exec.workspaceId,
        jobType: "AUTOMATION_STEP",
        payload: { executionId: exec.id },
        idempotencyKey: `auto:${exec.id}:node:${nextKey}:${Date.now()}`,
        runAt,
      });
    } else {
      await prisma.automationExecution.update({
        where: { id: exec.id },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
    }
    return { waitingUntil: runAt };
  }

  if (node.nodeType === "CONDITION") {
    const field = String(config.field || "totalOrders");
    const threshold = Number(config.value || 0);
    let result = false;

    if (field === "totalOrders") {
      result = exec.contact.totalOrders >= threshold;
    } else if (field === "totalSpent") {
      result = exec.contact.totalSpent >= threshold;
    } else if (field === "hasTag") {
      const tag = String(config.value || "").toLowerCase();
      result = exec.contact.tags.some((t) => t.tag.name.toLowerCase() === tag);
    }

    nextKey = result ? node.trueNodeKey : node.falseNodeKey;
  } else if (node.nodeType === "ADD_TAG") {
    const tagName = String(config.tagName || "").trim();
    if (tagName) {
      const tag = await prisma.tag.upsert({
        where: { workspaceId_name: { workspaceId: exec.workspaceId, name: tagName } },
        update: {},
        create: { workspaceId: exec.workspaceId, name: tagName },
      });
      await prisma.contactTag.upsert({
        where: { contactId_tagId: { contactId: exec.contactId, tagId: tag.id } },
        update: {},
        create: { contactId: exec.contactId, tagId: tag.id },
      });
    }
  } else if (node.nodeType === "SEND_EMAIL") {
    const eligibility = await isContactEligibleForMarketing(
      exec.workspaceId,
      exec.contactId
    );
    if (eligibility.eligible) {
      const activeProvider = await getActiveWorkspaceProvider(exec.workspaceId);
      if (activeProvider) {
        const appUrl = process.env.APP_URL || "http://localhost:3000";
        const unsubscribeUrl = `${appUrl}/api/contacts/unsubscribe?w=${exec.workspaceId}&c=${exec.contactId}`;
        const vars = {
          first_name: exec.contact.firstName || "there",
          email: exec.contact.email,
          unsubscribe_url: unsubscribeUrl,
        };
        const subject = interpolateVariables(
          String(config.subject || "A quick update from us"),
          vars
        );
        const bodyHtml = interpolateVariables(
          String(config.html || `<p>Hi {{first_name}}, thanks for visiting!</p><p><a href="{{unsubscribe_url}}">Unsubscribe</a></p>`),
          vars
        );

        const sendRes = await activeProvider.provider.sendEmail({
          from: `${activeProvider.config.senderName} <${activeProvider.config.senderEmail}>`,
          to: exec.contact.email,
          subject,
          html: bodyHtml,
          text: subject,
          headers: {
            "List-Unsubscribe": `<${unsubscribeUrl}>`,
            "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
          },
        });

        await prisma.emailDeliveryLog.create({
          data: {
            workspaceId: exec.workspaceId,
            automationFlowId: exec.flowId,
            contactId: exec.contactId,
            recipientEmail: exec.contact.email,
            messageType: "MARKETING",
            providerType: activeProvider.config.providerType,
            providerMessageId: sendRes.providerMessageId ?? null,
            status: sendRes.success ? "ACCEPTED" : "FAILED",
            errorMessage: sendRes.error ?? null,
          },
        });
      }
    }
  }

  await prisma.automationExecutionStep.create({
    data: {
      executionId: exec.id,
      nodeKey: node.nodeKey,
      nodeType: node.nodeType,
      status: "COMPLETED",
    },
  });

  if (nextKey && node.nodeType !== "END") {
    await prisma.automationExecution.update({
      where: { id: exec.id },
      data: { currentNodeKey: nextKey, status: "RUNNING" },
    });
    await enqueueJob({
      workspaceId: exec.workspaceId,
      jobType: "AUTOMATION_STEP",
      payload: { executionId: exec.id },
      idempotencyKey: `auto:${exec.id}:node:${nextKey}:${Date.now()}`,
    });
  } else {
    await prisma.automationExecution.update({
      where: { id: exec.id },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    await prisma.automationFlow.update({
      where: { id: exec.flowId },
      data: { completedCount: { increment: 1 } },
    });
  }

  return { advancedTo: nextKey };
}
