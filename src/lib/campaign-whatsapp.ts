type WhatsAppResult = { status: "accepted" | "rejected" | "unknown"; message: string; stop?: boolean };

export async function sendCampaignWhatsApp(
  config: { version: string; phoneId: string; token: string },
  payload: object,
  request: typeof fetch = fetch,
): Promise<WhatsAppResult> {
  try {
    const response = await request(`https://graph.facebook.com/${config.version}/${config.phoneId}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    });
    if (!response.ok) {
      console.error("WhatsApp campaign request failed", { status: response.status });
      if (response.status >= 500 || response.status === 408) {
        return { status: "unknown", message: `WhatsApp could not confirm delivery (HTTP ${response.status}). Check before retrying.` };
      }
      return {
        status: "rejected",
        message: `WhatsApp rejected the message (HTTP ${response.status}).`,
        stop: response.status === 401 || response.status === 403 || response.status === 429,
      };
    }
    const data: unknown = await response.json();
    if (typeof data !== "object" || data === null || !("messages" in data) || !Array.isArray(data.messages) ||
        typeof data.messages[0]?.id !== "string" || !data.messages[0].id) {
      return { status: "unknown", message: "WhatsApp response could not be confirmed. Check before retrying." };
    }
    return { status: "accepted", message: "Accepted by WhatsApp." };
  } catch (error) {
    console.error("WhatsApp campaign delivery could not be confirmed", error instanceof Error ? error.name : "Unknown error");
    return { status: "unknown", message: "WhatsApp delivery could not be confirmed. Check before retrying." };
  }
}
