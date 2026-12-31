import "server-only";

import nodemailer from "nodemailer";
import { APP_NAME } from "@/lib/config";

function requiredSetting(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export function createMailer() {
  const host = requiredSetting("SMTP_HOST");
  const port = Number(requiredSetting("SMTP_PORT"));
  const user = requiredSetting("SMTP_USER");
  const password = requiredSetting("SMTP_PASSWORD");
  const from = requiredSetting("SMTP_FROM");
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("SMTP_PORT must be a valid port number.");
  }

  const secureSetting = process.env.SMTP_SECURE?.trim().toLowerCase();
  if (secureSetting && secureSetting !== "true" && secureSetting !== "false") {
    throw new Error("SMTP_SECURE must be true or false.");
  }
  const secure = secureSetting ? secureSetting === "true" : port === 465;

  const transport = nodemailer.createTransport({
    host,
    port,
    secure,
    requireTLS: !secure,
    auth: { user, pass: password },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });

  return { send: (to: string, subject: string, text: string) => transport.sendMail({ from, to, subject, text }) };
}

export function createPasswordResetMailer() {
  const appUrl = new URL(requiredSetting("APP_URL"));
  if (appUrl.protocol !== "https:" && appUrl.protocol !== "http:") {
    throw new Error("APP_URL must use HTTP or HTTPS.");
  }
  if (appUrl.username || appUrl.password || appUrl.pathname !== "/" || appUrl.search || appUrl.hash) {
    throw new Error("APP_URL must contain only the application origin.");
  }
  if (process.env.NODE_ENV === "production" && appUrl.protocol !== "https:") {
    throw new Error("APP_URL must use HTTPS in production.");
  }
  const mailer = createMailer();
  return {
    appUrl: appUrl.origin,
    send: (to: string, resetUrl: URL) =>
      mailer.send(to, `Reset your ${APP_NAME} password`, [
          `A request was made to reset the password for your ${APP_NAME} account.`,
          "",
          "Use this link within 30 minutes to choose a new password:",
          resetUrl.toString(),
          "",
          "If you did not request this change, you can ignore this email.",
        ].join("\n")),
  };
}
