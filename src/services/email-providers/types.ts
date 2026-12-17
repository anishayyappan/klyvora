export interface EmailMessageInput {
  from: string;
  to: string;
  replyTo?: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
  configurationSet?: string;
}

export interface EmailSendResult {
  success: boolean;
  providerMessageId?: string;
  error?: string;
  isPermanentFailure?: boolean;
}

export interface ProviderStatusResult {
  verified: boolean;
  productionAccess: boolean;
  dailyQuota?: number;
  error?: string;
}

export interface NormalizedFeedbackEvent {
  eventType:
    | "DELIVERY"
    | "HARD_BOUNCE"
    | "SOFT_BOUNCE"
    | "COMPLAINT"
    | "REJECT"
    | "DELAY";
  providerMessageId?: string;
  recipientEmail?: string;
  idempotencyKey: string;
  rawPayload: string;
}

export interface EmailProvider {
  verifyConnection(): Promise<{ ok: boolean; error?: string }>;
  sendEmail(msg: EmailMessageInput): Promise<EmailSendResult>;
  sendBatch(messages: EmailMessageInput[]): Promise<EmailSendResult[]>;
  getProviderStatus(): Promise<ProviderStatusResult>;
  processFeedbackEvent(rawBody: unknown): NormalizedFeedbackEvent[];
}
