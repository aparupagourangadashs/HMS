"use client";

import { useState } from "react";
import { useFieldError } from "@/components/form";

export type FreeRoom = { id: number; number: string; type: string; category: string; charge: string };

/** Cascading room type → category → bed picker that only lists free beds. */
export function RoomPicker({ rooms }: { rooms: FreeRoom[] }) {
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const error = useFieldError("roomId");

  const types = [...new Set(rooms.map((r) => r.type))];
  const categories = [...new Set(rooms.filter((r) => r.type === type).map((r) => r.category))];
  const beds = rooms.filter((r) => r.type === type && r.category === category);

  return (
    <div>
      <div className="grid gap-3 sm:grid-cols-3">
        <div>
          <label className="label" htmlFor="roomType">
            Room type
          </label>
          <select
            id="roomType"
            className="input"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setCategory("");
            }}
          >
            <option value="">Select…</option>
            {types.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="roomCategory">
            Category
          </label>
          <select id="roomCategory" className="input" value={category} disabled={!type} onChange={(e) => setCategory(e.target.value)}>
            <option value="">Select…</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="roomId">
            Bed / room no.
          </label>
          <select
            id="roomId"
            name="roomId"
            className="input"
            disabled={!category}
            key={`${type}|${category}`}
            aria-invalid={error ? true : undefined}
          >
            <option value="">Select…</option>
            {beds.map((b) => (
              <option key={b.id} value={b.id}>
                {b.number} (₹{b.charge}/day)
              </option>
            ))}
          </select>
        </div>
      </div>
      {error ? (
        <p className="mt-1 text-xs text-danger">{error}</p>
      ) : (
        <p className="mt-1 text-xs text-muted">{rooms.length} free beds available. Occupied beds are hidden.</p>
      )}
    </div>
  );
}
