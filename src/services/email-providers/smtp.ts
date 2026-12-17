import nodemailer, { type Transporter } from "nodemailer";
import type {
  EmailMessageInput,
  EmailProvider,
  EmailSendResult,
  NormalizedFeedbackEvent,
  ProviderStatusResult,
} from "./types";

export interface SmtpCredentials {
  host: string;
  port: number;
  username: string;
  password: string;
  secure?: boolean;
}

export class SmtpProvider implements EmailProvider {
  private transporter: Transporter;

  constructor(creds: SmtpCredentials) {
    this.transporter = nodemailer.createTransport({
      host: creds.host,
      port: creds.port,
      secure: creds.secure ?? creds.port === 465,
      auth: {
        user: creds.username,
        pass: creds.password,
      },
    });
  }

  async verifyConnection(): Promise<{ ok: boolean; error?: string }> {
    try {
      await this.transporter.verify();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : "SMTP connection failed",
      };
    }
  }

  async getProviderStatus(): Promise<ProviderStatusResult> {
    const res = await this.verifyConnection();
    return {
      verified: res.ok,
      productionAccess: res.ok,
      error: res.error,
    };
  }

  async sendEmail(msg: EmailMessageInput): Promise<EmailSendResult> {
    try {
      const info = await this.transporter.sendMail({
        from: msg.from,
        to: msg.to,
        replyTo: msg.replyTo,
        subject: msg.subject,
        html: msg.html,
        text: msg.text,
        headers: msg.headers,
      });
      return {
        success: true,
        providerMessageId: info.messageId,
      };
    } catch (err) {
      const message = err instanceof Error ? err.message : "SMTP send failed";
      const isPermanent =
        message.includes("550") ||
        message.includes("553") ||
        message.includes("Invalid address");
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
    if (!payload.eventType || !payload.recipientEmail) return [];
    const evType = String(payload.eventType).toUpperCase();
    if (
      ![
        "DELIVERY",
        "HARD_BOUNCE",
        "SOFT_BOUNCE",
        "COMPLAINT",
        "REJECT",
        "DELAY",
      ].includes(evType)
    ) {
      return [];
    }

    return [
      {
        eventType: evType as NormalizedFeedbackEvent["eventType"],
        providerMessageId: payload.providerMessageId
          ? String(payload.providerMessageId)
          : undefined,
        recipientEmail: String(payload.recipientEmail),
        idempotencyKey:
          String(payload.idempotencyKey || "") ||
          `smtp:${evType}:${payload.providerMessageId || "none"}:${payload.recipientEmail}`,
        rawPayload: JSON.stringify(rawBody),
      },
    ];
  }
}
