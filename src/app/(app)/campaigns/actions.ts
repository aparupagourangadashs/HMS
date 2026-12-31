"use server";

import { getCurrentUser } from "@/lib/session";
import { can } from "@/lib/permissions";
import { campaignTemplateComponents, normalizeCampaignEmail, normalizeCampaignPhone } from "@/lib/campaigns";
import { sendCampaignWhatsApp } from "@/lib/campaign-whatsapp";
import { createMailer } from "@/lib/email";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/records";

type Request = {
  channel: "email" | "whatsapp";
  address: string;
  subject: string;
  message: string;
  mode: "text" | "template";
  parameters: string[];
};

type Result = { status: "accepted" | "rejected" | "unknown"; message: string; stop?: boolean };

export async function sendCampaignMessage(input: Request): Promise<Result> {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "campaigns")) return { status: "rejected", message: "Not authorized to send campaigns.", stop: true };
  if (!input || (input.channel !== "email" && input.channel !== "whatsapp") ||
      typeof input.address !== "string" || typeof input.message !== "string" ||
      typeof input.subject !== "string" || !Array.isArray(input.parameters) ||
      !input.parameters.every((value) => typeof value === "string") ||
      (input.mode !== "text" && input.mode !== "template")) {
    return { status: "rejected", message: "Invalid campaign message." };
  }
  const address = input.channel === "email" ? normalizeCampaignEmail(input.address) : normalizeCampaignPhone(input.address);
  if (!address) return { status: "rejected", message: "Invalid recipient address." };
  if (input.channel === "email" && (!input.subject.trim() || input.subject.length > 200 || /[\r\n]/.test(input.subject))) {
    return { status: "rejected", message: "Enter a valid email subject (up to 200 characters)." };
  }
  if ((input.channel === "email" || input.mode === "text") && (!input.message.trim() || input.message.length > 4096)) {
    return { status: "rejected", message: "Enter a message of up to 4096 characters." };
  }
  if (input.parameters.length > 20 || input.parameters.some((value) => !value.trim() || value.length > 1024 || /[\r\n]/.test(value))) {
    return { status: "rejected", message: "Template parameters must be nonempty single lines of at most 1024 characters." };
  }

  await prisma.$transaction((tx) => audit(tx, user.id, "CAMPAIGN_SEND_ATTEMPT", "Campaign", null, { channel: input.channel }));
  if (input.channel === "email") {
    let mailer: ReturnType<typeof createMailer>;
    try {
      mailer = createMailer();
    } catch (error) {
      console.error("Campaign email configuration is invalid", error instanceof Error ? error.name : "Unknown error");
      return { status: "rejected", message: "Email service is not configured correctly.", stop: true };
    }
    try {
      const result = await mailer.send(address, input.subject.trim(), input.message.trim());
      if (result.rejected.length || !result.accepted.length) return { status: "rejected", message: "The email server rejected the recipient." };
      return { status: "accepted", message: "Accepted by email server." };
    } catch (error) {
      console.error("Campaign email delivery could not be confirmed", error instanceof Error ? error.name : "Unknown error");
      return { status: "unknown", message: "Email delivery could not be confirmed. Check before retrying." };
    }
  }

  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const version = process.env.WHATSAPP_API_VERSION?.trim();
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME?.trim();
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE?.trim();
  if (!token || !phoneId || !/^\d+$/.test(phoneId) || !version || !/^v\d+\.\d+$/.test(version)) {
    return { status: "rejected", message: "WhatsApp Cloud API is not configured correctly.", stop: true };
  }
  if (input.mode === "template" && (!templateName || !/^[a-z0-9_]+$/.test(templateName) || !language || !/^[a-zA-Z_]+$/.test(language))) {
    return { status: "rejected", message: "Configure the approved WhatsApp template name and language.", stop: true };
  }
  let components: unknown[] = [];
  if (input.mode === "template") {
    try {
      components = campaignTemplateComponents(process.env.WHATSAPP_TEMPLATE_COMPONENTS?.trim(), input.parameters.map((value) => value.trim()));
    } catch (error) {
      console.error("WhatsApp template configuration or parameters are invalid", error instanceof Error ? error.name : "Unknown error");
      return { status: "rejected", message: "Invalid template components or parameter count. Check the template configuration.", stop: true };
    }
  }
  const payload = {
    messaging_product: "whatsapp",
    to: address,
    ...(input.mode === "text"
      ? { type: "text", text: { preview_url: false, body: input.message.trim() } }
      : { type: "template", template: {
          name: templateName, language: { code: language },
          ...(components.length ? { components } : {}),
        } }),
  };
  return sendCampaignWhatsApp({ token, phoneId, version }, payload);
}
