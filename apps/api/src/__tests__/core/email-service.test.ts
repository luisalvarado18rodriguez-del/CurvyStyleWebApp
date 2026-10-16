import { describe, expect, it } from "bun:test";
import { configServer } from "../../config";
import {
  EmailService,
  renderBasicTemplate,
  type MailEnvelope,
} from "../../core/email/email-service";

describe("EmailService", () => {
  it("sends the expected SMTP envelope through an injected transport", async () => {
    const sent: MailEnvelope[] = [];
    const service = new EmailService({
      sendMail: async (message) => {
        sent.push(message);
      },
    });
    await service.send({
      to: "buyer@example.com",
      subject: "Bienvenida",
      html: "<p>Hola</p>",
      text: "Hola",
    });
    expect(sent).toEqual([
      {
        from: configServer.email.user,
        to: "buyer@example.com",
        subject: "Bienvenida",
        html: "<p>Hola</p>",
        text: "Hola",
      },
    ]);
  });

  it("escapes plain text in the basic HTML template", () => {
    const html = renderBasicTemplate("A < B", "Hola & adiós\n<script>");
    expect(html).toContain("<title>A &lt; B</title>");
    expect(html).toContain("Hola &amp; adiós<br>&lt;script&gt;");
    expect(html).toContain(configServer.server.teamName);
  });
});
