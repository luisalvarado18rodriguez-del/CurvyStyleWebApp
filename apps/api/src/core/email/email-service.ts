import { createTransport } from "nodemailer";
import { configServer } from "../../config";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

export interface MailEnvelope extends EmailMessage {
  from: string;
}

export interface MailTransport {
  sendMail(message: MailEnvelope): Promise<unknown>;
}

export class EmailService {
  constructor(private transporter?: MailTransport) {}

  private getTransport(): MailTransport {
    if (this.transporter) return this.transporter;
    const { host, port, secure, user, password } = configServer.email;
    if (!host || !user || !password) throw new Error("SMTP no configurado");
    const client = createTransport({
      host,
      port,
      secure,
      auth: { user, pass: password },
    });
    this.transporter = { sendMail: (message) => client.sendMail(message) };
    return this.transporter;
  }

  async send(message: EmailMessage): Promise<void> {
    await this.getTransport().sendMail({
      from: configServer.email.user,
      ...message,
    });
  }
}

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[character] ?? character,
  );
}

export function renderBasicTemplate(title: string, body: string): string {
  const team = escapeHtml(configServer.server.teamName);
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head><body><main><h1>${escapeHtml(title)}</h1><p>${escapeHtml(body).replaceAll("\n", "<br>")}</p><footer>${team}</footer></main></body></html>`;
}

export const emailService = new EmailService();
