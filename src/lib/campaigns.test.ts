import { test } from "node:test";
import assert from "node:assert/strict";
import { campaignTemplateComponents, normalizeCampaignEmail, normalizeCampaignPhone } from "./campaigns";
import { sendCampaignWhatsApp } from "./campaign-whatsapp";

test("normalizes Indian and international WhatsApp numbers", () => {
  assert.equal(normalizeCampaignPhone("98765 43210"), "919876543210");
  assert.equal(normalizeCampaignPhone("+1 (202) 555-0123"), "12025550123");
  assert.equal(normalizeCampaignPhone("phone 9876543210"), null);
  assert.equal(normalizeCampaignPhone("123"), null);
});

test("fills configured template components without treating values as JSON", () => {
  const config = '[{"type":"header","parameters":[{"type":"text","text":"{{1}}"}]},{"type":"body","parameters":[{"type":"text","text":"{{2}}"}]}]';
  assert.deepEqual(campaignTemplateComponents(config, ['A "quoted" value', "Hello"]), [
    { type: "header", parameters: [{ type: "text", text: 'A "quoted" value' }] },
    { type: "body", parameters: [{ type: "text", text: "Hello" }] },
  ]);
  assert.throws(() => campaignTemplateComponents(config, ["only one"]));
  assert.throws(() => campaignTemplateComponents(config, ["one", "two", "extra"]));
});

test("accepts one email address and rejects address lists or headers", () => {
  assert.equal(normalizeCampaignEmail(" Person@example.com "), "person@example.com");
  assert.equal(normalizeCampaignEmail("a@example.com,b@example.com"), null);
  assert.equal(normalizeCampaignEmail("a@example.com\nBcc: b@example.com"), null);
});

test("reports provider acceptance, rejection and uncertain WhatsApp outcomes", async () => {
  const config = { version: "v22.0", phoneId: "123", token: "test-token" };
  const payload = { messaging_product: "whatsapp", to: "919876543210", type: "text", text: { body: "Hello" } };
  const accepted: typeof fetch = async (url, options) => {
    assert.equal(url, "https://graph.facebook.com/v22.0/123/messages");
    assert.deepEqual(JSON.parse(String(options?.body)), payload);
    return Response.json({ messages: [{ id: "message-id" }] });
  };
  assert.equal((await sendCampaignWhatsApp(config, payload, accepted)).status, "accepted");
  assert.equal((await sendCampaignWhatsApp(config, payload, async () => new Response(null, { status: 400 }))).status, "rejected");
  assert.equal((await sendCampaignWhatsApp(config, payload, async () => new Response(null, { status: 429 }))).stop, true);
  assert.equal((await sendCampaignWhatsApp(config, payload, async () => new Response(null, { status: 503 }))).status, "unknown");
  assert.equal((await sendCampaignWhatsApp(config, payload, async () => Response.json({}))).status, "unknown");
  assert.equal((await sendCampaignWhatsApp(config, payload, async () => { throw new Error("network"); })).status, "unknown");
});
