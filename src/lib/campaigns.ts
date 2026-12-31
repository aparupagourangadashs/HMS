export function normalizeCampaignPhone(value: string): string | null {
  const trimmed = value.trim();
  if (!/^\+?[\d ()-]+$/.test(trimmed)) return null;
  const digits = trimmed.replace(/\D/g, "");
  const number = /^[6-9]\d{9}$/.test(digits) ? `91${digits}` : digits;
  return /^[1-9]\d{7,14}$/.test(number) ? number : null;
}

export function normalizeCampaignEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(email)) return null;
  return email;
}

export function campaignTemplateComponents(config: string | undefined, parameters: string[]): unknown[] {
  if (!config) {
    return parameters.length ? [{ type: "body", parameters: parameters.map((text) => ({ type: "text", text })) }] : [];
  }
  const parsed: unknown = JSON.parse(config);
  if (!Array.isArray(parsed) || parsed.some((item) => typeof item !== "object" || item === null || Array.isArray(item))) {
    throw new Error("Template components must be a JSON array of objects.");
  }
  const used = new Set<number>();
  const replace = (value: unknown): unknown => {
    if (typeof value === "string") {
      return value.replace(/\{\{(\d+)\}\}/g, (_match, number: string) => {
        const index = Number(number) - 1;
        if (!Number.isSafeInteger(index) || index < 0 || index >= parameters.length) throw new Error("Missing template parameter.");
        used.add(index);
        return parameters[index];
      });
    }
    if (Array.isArray(value)) return value.map(replace);
    if (value && typeof value === "object") return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, replace(item)]));
    return value;
  };
  const result = parsed.map(replace);
  if (used.size !== parameters.length) throw new Error("Unexpected template parameter.");
  return result;
}
