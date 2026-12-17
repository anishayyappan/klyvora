import {
  SESv2Client,
  SendEmailCommand,
  GetAccountCommand,
} from "@aws-sdk/client-sesv2";
import type {
  EmailMessageInput,
  EmailProvider,
  EmailSendResult,
  NormalizedFeedbackEvent,
  ProviderStatusResult,
} from "./types";

export interface SesApiCredentials {
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  configurationSet?: string;
}

export class SesApiProvider implements EmailProvider {
  private client: SESv2Client;
  private configurationSet?: string;

  constructor(creds: SesApiCredentials) {
    this.client = new SESv2Client({
      region: creds.region,
      credentials: {
        accessKeyId: creds.accessKeyId,
        secretAccessKey: creds.secretAccessKey,
      },
    });
    this.configurationSet = creds.configurationSet;
  }

  async verifyConnection(): Promise<{ ok: boolean; error?: string }> {
    try {
      await this.client.send(new GetAccountCommand({}));
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "SES API verification failed",
      };
    }
  }

  async getProviderStatus(): Promise<ProviderStatusResult> {
    try {
      const account = await this.client.send(new GetAccountCommand({}));
      return {
        verified: Boolean(account.SendingEnabled),
        productionAccess: Boolean(account.ProductionAccessEnabled),
        dailyQuota: account.SendQuota?.Max24HourSend ?? undefined,
      };
    } catch (err) {
      return {
        verified: false,
        productionAccess: false,
        error: err instanceof Error ? err.message : "Failed to fetch SES status",
      };
    }
  }

  async sendEmail(msg: EmailMessageInput): Promise<EmailSendResult> {
    try {
      const cmd = new SendEmailCommand({
        FromEmailAddress: msg.from,
        Destination: { ToAddresses: [msg.to] },
        ReplyToAddresses: msg.replyTo ? [msg.replyTo] : undefined,
        ConfigurationSetName: msg.configurationSet || this.configurationSet,
        Content: {
          Simple: {
            Subject: { Data: msg.subject, Charset: "UTF-8" },
            Body: {
              Html: { Data: msg.html, Charset: "UTF-8" },
              Text: { Data: msg.text, Charset: "UTF-8" },
            },
            Headers: msg.headers
              ? Object.entries(msg.headers).map(([Name, Value]) => ({ Name, Value }))
              : undefined,
          },
        },
      });

      const res = await this.client.send(cmd);
      return {
        success: true,
        providerMessageId: res.MessageId,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "SES send failed";
      const isPermanent =
        message.includes("MessageRejected") ||
        message.includes("AccountSuspended") ||
        message.includes("InvalidParameterValue");
      return {
        success: false,
        error: message,
        isPermanentFailure: isPermanent,
      };
    }
  }

  async sendBatch(messages: EmailMessageInput[]): Promise<EmailSendResult[]> {
    const results: EmailSendResult[] = [];
    for (const m of messages) {
      results.push(await this.sendEmail(m));
    }
    return results;
  }

  processFeedbackEvent(rawBody: unknown): NormalizedFeedbackEvent[] {
    const payload = rawBody as Record<string, unknown>;
    const eventTypeRaw = String(payload.eventType || payload.notificationType || "");
    const mail = (payload.mail as Record<string, unknown>) || {};
    const messageId = mail.messageId ? String(mail.messageId) : undefined;
    const rawStr = JSON.stringify(rawBody);

    if (eventTypeRaw === "Delivery") {
      const delivery = (payload.delivery as Record<string, unknown>) || {};
      const recipients = (delivery.recipients as string[]) || [];
      return recipients.map((email, i) => ({
        eventType: "DELIVERY",
        providerMessageId: messageId,
        recipientEmail: email,
        idempotencyKey: `ses:delivery:${messageId || "none"}:${email}:${i}`,
        rawPayload: rawStr,
      }));
    }

    if (eventTypeRaw === "Bounce") {
      const bounce = (payload.bounce as Record<string, unknown>) || {};
      const isHard = bounce.bounceType === "Permanent";
      const bounced =
        (bounce.bouncedRecipients as Array<{ emailAddress: string }>) || [];
      return bounced.map((r, i) => ({
        eventType: isHard ? "HARD_BOUNCE" : "SOFT_BOUNCE",
        providerMessageId: messageId,
        recipientEmail: r.emailAddress,
        idempotencyKey: `ses:bounce:${messageId || "none"}:${r.emailAddress}:${i}`,
        rawPayload: rawStr,
      }));
    }

    if (eventTypeRaw === "Complaint") {
      const complaint = (payload.complaint as Record<string, unknown>) || {};
      const complained =
        (complaint.complainedRecipients as Array<{ emailAddress: string }>) || [];
      return complained.map((r, i) => ({
        eventType: "COMPLAINT",
        providerMessageId: messageId,
        recipientEmail: r.emailAddress,
        idempotencyKey: `ses:complaint:${messageId || "none"}:${r.emailAddress}:${i}`,
        rawPayload: rawStr,
      }));
    }

    return [];
  }
}
