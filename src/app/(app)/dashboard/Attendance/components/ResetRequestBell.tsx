"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { fetchWithAuth } from "../../../../../../lib/fetchWithAuth";

const BASE = "/api/regemployee";
const CAN_SEE = ["super admin", "admin", "hr"];

type Req = {
  _id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  department: string;
  phone?: string;
  resetRequestedAt: string;
};

export default function ResetRequestBell({ role }: { role: string }) {
  const [items, setItems] = useState<Req[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");
  const wrapRef = useRef<HTMLDivElement>(null);

  const allowed = CAN_SEE.includes((role || "").toLowerCase().trim());

  // Remove this log once it works
  console.log("bell role:", role, "allowed:", allowed);

  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`${BASE}/reset-requests`);
      const result = await res.json().catch(() => ({}));
      console.log("reset-requests:", res.status, result);

      if (res.ok && result.success) {
        setItems(result.data);
        setError("");
      } else {
        setError(result.message || `Failed to load (status ${res.status})`);
      }
    } catch (e) {
      console.error("reset-requests failed", e);
      setError("Network error.");
    }
  }, []);

  useEffect(() => {
    if (!allowed) return;
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 30000);
    return () => clearInterval(t);
  }, [allowed, load]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  if (!allowed) return null;

  return (
    <div ref={wrapRef} style={{ position: "relative" }}>
      <button
        onClick={() => { setOpen((o) => !o); load(); }}
        aria-label="Password reset requests"
        style={{ position: "relative", background: "none", border: 0, cursor: "pointer" }}
      >
        <Bell size={22} />
        {items.length > 0 && (
          <span
            style={{
              position: "absolute", top: -6, right: -6, minWidth: 18, height: 18,
              borderRadius: 9, background: "#dc2626", color: "#fff",
              fontSize: 11, display: "grid", placeItems: "center", padding: "0 4px",
            }}
          >
            {items.length}
          </span>
        )}
      </button>

      {open && (
        <div
          style={{
            position: "absolute", right: 0, top: 34, width: 320, maxWidth: "90vw",
            background: "#fff", border: "1px solid #e2e8f0", borderRadius: 12,
            boxShadow: "0 8px 24px rgba(0,0,0,.12)", zIndex: 1000, overflow: "hidden",
          }}
        >
          <div style={{ padding: "10px 14px", fontWeight: 600, borderBottom: "1px solid #eef2f6" }}>
            Password reset requests
          </div>

          {error ? (
            <p style={{ padding: 14, margin: 0, color: "#b91c1c" }}>{error}</p>
          ) : items.length === 0 ? (
            <p style={{ padding: 14, margin: 0, color: "#64748b" }}>No pending requests.</p>
          ) : (
            <div style={{ maxHeight: 320, overflowY: "auto" }}>
              {items.map((r) => (
                <Link
                  key={r._id}
                  href={`/dashboard/Team?reset=${encodeURIComponent(r.employeeId)}&t=${Date.now()}`}
                  onClick={() => setOpen(false)}
                  style={{ display: "block", padding: "10px 14px", borderBottom: "1px solid #f1f5f9", color: "inherit", textDecoration: "none" }}
                >
                  <strong>{r.firstName} {r.lastName}</strong> ({r.employeeId})
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    {r.department}{r.phone ? ` · ${r.phone}` : ""} ·{" "}
                    {r.resetRequestedAt ? new Date(r.resetRequestedAt).toLocaleString() : ""}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}