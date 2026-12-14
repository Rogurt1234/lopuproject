import nodemailer from 'nodemailer';
import { config } from '../../config.js';
import { withOutboundDeadline } from '../../lib/deadline.js';
import { withCircuit } from '../../lib/circuit.js';
export type OutgoingEmail = {
  to: string;
  subject: string;
  text: string;
  html: string;
  messageId: string;
  headers: Record<string, string>;
};
export interface EmailProvider {
  send(message: OutgoingEmail): Promise<boolean>;
}
export const smtpProvider: EmailProvider = {
  async send(message) {
    const transport = nodemailer.createTransport({
      host: config.SMTP_HOST,
      port: config.SMTP_PORT,
      secure: config.SMTP_SECURE,
      requireTLS: config.NODE_ENV === 'production' || config.SMTP_REQUIRE_TLS,
      auth: config.SMTP_USER ? { user: config.SMTP_USER, pass: config.SMTP_PASS } : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    try {
      await withCircuit('https://' + config.SMTP_HOST, () =>
        withOutboundDeadline(async (signal) => {
          const close = () => transport.close();
          signal.addEventListener('abort', close, { once: true });
          try {
            signal.throwIfAborted();
            const result = await transport.sendMail({ ...message, from: config.SMTP_FROM, signal });
            signal.throwIfAborted();
            if (!result.accepted.length) throw new Error('Recipient was not accepted');
          } finally {
            signal.removeEventListener('abort', close);
          }
        }),
      );
      return true;
    } catch {
      return false;
    } finally {
      transport.close();
    }
  },
};
