"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { normalizeCampaignEmail, normalizeCampaignPhone } from "@/lib/campaigns";
import { sendCampaignMessage } from "./actions";

type Contact = { key: string; name: string; group: string; detail: string; mobile: string | null; email: string | null };
type Outcome = { address: string; status: "accepted" | "rejected" | "unknown"; message: string };

export function CampaignForm({ contacts }: { contacts: Contact[] }) {
  const [channel, setChannel] = useState<"email" | "whatsapp">("whatsapp");
  const [mode, setMode] = useState<"text" | "template">("template");
  const [selected, setSelected] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [manual, setManual] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [parameters, setParameters] = useState("");
  const [sending, setSending] = useState(false);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [notice, setNotice] = useState("");
  const sendingRef = useRef(false);

  useEffect(() => {
    if (!sending) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ""; };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [sending]);

  const visible = contacts.filter((contact) =>
    `${contact.name} ${contact.detail} ${contact.mobile ?? ""} ${contact.email ?? ""}`.toLowerCase().includes(search.toLowerCase().trim()),
  );
  const selectedSet = new Set(selected);
  const toggleGroup = (group: string) => {
    const keys = contacts.filter((contact) => contact.group === group).map((contact) => contact.key);
    const allSelected = keys.every((key) => selectedSet.has(key));
    setSelected((previous) => allSelected ? previous.filter((key) => !keys.includes(key)) : [...new Set([...previous, ...keys])]);
  };

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sendingRef.current) return;
    setNotice("");
    setOutcomes([]);
    const normalize = channel === "email" ? normalizeCampaignEmail : normalizeCampaignPhone;
    const chosen = contacts.filter((contact) => selectedSet.has(contact.key));
    const missing = chosen.filter((contact) => !(channel === "email" ? contact.email : contact.mobile));
    const raw = [
      ...chosen.map((contact) => channel === "email" ? contact.email : contact.mobile).filter((value): value is string => Boolean(value)),
      ...manual.split(/[\n,;]+/).map((value) => value.trim()).filter(Boolean),
    ];
    const normalized = raw.map(normalize);
    if (normalized.some((value) => !value)) {
      setNotice("One or more recipient addresses are invalid. Correct them before sending.");
      return;
    }
    const addresses = [...new Set(normalized.filter((value): value is string => value !== null))];
    if (!addresses.length) {
      setNotice("Select contacts with an address for this channel or enter recipients manually.");
      return;
    }
    if (channel === "email" && (!subject.trim() || subject.length > 200 || /[\r\n]/.test(subject))) {
      setNotice("Enter a valid email subject (up to 200 characters).");
      return;
    }
    if ((channel === "email" || mode === "text") && (!message.trim() || message.length > 4096)) {
      setNotice("Enter a message of up to 4096 characters.");
      return;
    }
    const values = parameters.trim() ? parameters.split("\n").map((value) => value.trim()) : [];
    if (values.length > 20 || values.some((value) => !value || value.length > 1024)) {
      setNotice("Enter up to 20 nonempty template parameters, one per line.");
      return;
    }
    const skipped = missing.length ? ` ${missing.length} selected contact(s) without an address will be skipped.` : "";
    if (!window.confirm(`Send to ${addresses.length} unique recipient(s)?${skipped}`)) return;
    sendingRef.current = true;
    setSending(true);
    let completed = 0;
    try {
      for (const address of addresses) {
        let result: Awaited<ReturnType<typeof sendCampaignMessage>>;
        try {
          result = await sendCampaignMessage({ channel, mode, address, subject, message, parameters: values });
        } catch {
          setOutcomes((previous) => [...previous, { address, status: "unknown", message: "Connection lost. Check delivery before retrying." }]);
          setNotice(`Sending stopped. ${addresses.length - completed - 1} recipient(s) were not attempted.`);
          return;
        }
        completed += 1;
        setOutcomes((previous) => [...previous, { address, ...result }]);
        if (result.status === "unknown") {
          setNotice(`Sending stopped because delivery is uncertain. ${addresses.length - completed} recipient(s) were not attempted.`);
          return;
        }
        if (result.stop) {
          setNotice(`Sending stopped. ${addresses.length - completed} recipient(s) were not attempted.`);
          return;
        }
      }
      setNotice(`Finished attempting ${completed} recipient(s).${skipped} Provider acceptance does not confirm delivery.`);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }

  return (
    <form onSubmit={send} className="space-y-5">
      <p className="text-sm text-muted">Keep this page open while sending. Results are not saved and delivery may be interrupted if the page closes. Only contact recipients who have given the required consent; do not include sensitive medical information.</p>
      <fieldset disabled={sending} className="space-y-5 disabled:opacity-70">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm">Channel
            <select className="input mt-1" value={channel} onChange={(event) => setChannel(event.target.value as "email" | "whatsapp")}>
              <option value="whatsapp">WhatsApp</option><option value="email">Email</option>
            </select>
          </label>
          {channel === "whatsapp" && <label className="text-sm">WhatsApp message type
            <select className="input mt-1" value={mode} onChange={(event) => setMode(event.target.value as "text" | "template")}>
              <option value="template">Approved template</option><option value="text">Free-form text</option>
            </select>
          </label>}
        </div>
        {channel === "whatsapp" && <p className="text-sm text-muted">Meta requires opt-in. Business-initiated messages generally require an approved template; free-form text is limited to an open customer-service window.</p>}
        {channel === "email" && <label className="block text-sm">Subject<input className="input mt-1" value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={200} /></label>}
        {channel === "email" || mode === "text" ? (
          <label className="block text-sm">Message<textarea className="input mt-1 min-h-32" value={message} onChange={(event) => setMessage(event.target.value)} maxLength={4096} /></label>
        ) : (
          <label className="block text-sm">Template parameters, one per line
            <textarea className="input mt-1 min-h-24" value={parameters} onChange={(event) => setParameters(event.target.value)} />
            <span className="mt-1 block text-xs text-muted">The approved template name, language and component layout are configured on the server. Enter parameters in the configured order, or leave empty if none are needed.</span>
          </label>
        )}
        <div>
          <p className="text-sm font-semibold">Saved recipients ({selected.length} selected)</p>
          <div className="my-2 flex flex-wrap gap-2">
            <button type="button" className="btn btn-sm" onClick={() => toggleGroup("Patient")}>Toggle all patients</button>
            <button type="button" className="btn btn-sm" onClick={() => toggleGroup("Doctor")}>Toggle all doctors</button>
            <button type="button" className="btn btn-sm" onClick={() => setSelected([])}>Clear selection</button>
          </div>
          <input className="input" type="search" placeholder="Search name, UHID, mobile or email" value={search} onChange={(event) => setSearch(event.target.value)} aria-label="Search recipients" />
          <div className="mt-2 max-h-64 overflow-auto rounded-md border border-border">
            {visible.length === 0 && <p className="p-3 text-sm text-muted">No matching contacts.</p>}
            {visible.map((contact) => <label key={contact.key} className="flex items-start gap-2 border-b border-border p-3 text-sm last:border-0">
              <input type="checkbox" className="mt-1" checked={selectedSet.has(contact.key)} onChange={(event) => setSelected((previous) => event.target.checked ? [...previous, contact.key] : previous.filter((key) => key !== contact.key))} />
              <span>{contact.name} <span className="text-muted">({contact.group}{contact.detail ? ` · ${contact.detail}` : ""}) · {(channel === "email" ? contact.email : contact.mobile) || "No address for this channel"}</span></span>
            </label>)}
          </div>
        </div>
        <label className="block text-sm">Additional {channel === "email" ? "email addresses" : "mobile numbers"}
          <textarea className="input mt-1 min-h-24" value={manual} onChange={(event) => setManual(event.target.value)} placeholder="Separate recipients with commas or new lines" />
          {channel === "whatsapp" && <span className="mt-1 block text-xs text-muted">Indian 10-digit numbers are prefixed with 91. For other countries include the country code.</span>}
        </label>
        <button type="submit" className="btn btn-primary">{sending ? "Sending…" : "Send campaign"}</button>
      </fieldset>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {outcomes.length > 0 && <div aria-live="polite">
        <p className="text-sm font-semibold">Results: {outcomes.filter((result) => result.status === "accepted").length} accepted, {outcomes.filter((result) => result.status === "rejected").length} rejected, {outcomes.filter((result) => result.status === "unknown").length} uncertain</p>
        <ul className="mt-2 max-h-64 overflow-auto text-sm">{outcomes.map((result, index) => <li key={`${result.address}-${index}`} className="border-b border-border py-2">{result.address}: {result.message}</li>)}</ul>
      </div>}
    </form>
  );
}
