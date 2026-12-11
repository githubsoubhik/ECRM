"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bell, KeyRound, Phone, Building2, Clock } from "lucide-react";
import {
  CssVarsProvider,
  Avatar,
  Box,
  Button,
  Chip,
  Divider,
  Modal,
  ModalClose,
  ModalDialog,
  Typography,
} from "@mui/joy";
import { fetchWithAuth } from "../../../../../../lib/fetchWithAuth";
import PasswordResetModal from "./resetpasswordModal";

const BASE = "/api/regemployee";
const CAN_SEE = ["super admin", "admin", "hr"];
const POLL_MS = 5000; // how often we check for new requests
const GREEN = "#123c33";

type Req = {
  _id: string;
  employeeId: string;
  firstName: string;
  lastName: string;
  department: string;
  phone?: string;
  resetRequestedAt: string;
};

/* ---------------- notification sound (no mp3 file needed) ---------------- */

let audioCtx: AudioContext | null = null;

const getAudioCtx = () => {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as any).webkitAudioContext;
  if (!AC) return null;
  audioCtx ??= new AC();
  return audioCtx;
};

/** Two-tone chime, played twice. */
function playChime() {
  try {
    const ctx = getAudioCtx();
    if (!ctx) return;
    if (ctx.state === "suspended") ctx.resume().catch(() => {});

    const notes = [880, 1174.66, 880, 1174.66];
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.22;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    });
  } catch {
    /* sound is optional */
  }
}

const initialsOf = (r: Req) =>
  `${r.firstName?.[0] ?? ""}${r.lastName?.[0] ?? ""}`.toUpperCase() || "?";

const resetHref = (r: Req) =>
  `/dashboard/Team?reset=${encodeURIComponent(r.employeeId)}&t=${Date.now()}`;

/* ---------------- popup shown when a NEW request arrives ---------------- */

/*
  Exact spacing (Joy unit = 8px)
  - Gap from screen edge to the popup : 16px (mobile) via width calc(100vw - 32px)
  - Header / rows / footer sides      : 24px
  - Header top & bottom               : 20px
  - Each request row top & bottom     : 16px
  - Footer top & bottom               : 16px
*/
function NewRequestModal({
  items,
  onClose,
}: {
  items: Req[];
  onClose: () => void;
}) {
  return (
    <CssVarsProvider>

   


       <Modal open onClose={onClose}>
        <ModalDialog
          layout="center"
          sx={{
            // we control every padding ourselves, so switch off Joy's built-in ones
            p: 40,
            gap: 4,
            "--ModalDialog-padding": "5px",
            width: 460,
            maxWidth: "calc(100vw - 32px)",
            maxHeight: "calc(100vh - 32px)",
            borderRadius: "18px",
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            boxShadow: "0 24px 60px rgba(0,0,0,.28)",
          }}
        >
          <ModalClose
            sx={{
              top: 16,
              right: 16,
              color: "#fff",
              bgcolor: "rgba(255,255,255,.14)",
              "&:hover": { bgcolor: "rgba(255,255,255,.28)" },
              zIndex: 2,
            }}
          />

          {/* header */}
          <Box
            sx={{
              flexShrink: 0,
              px: 3,
              py: 2.5,
              pr: 7, // room for the close button
              color: "#fff",
              display: "flex",
              alignItems: "center",
              gap: 2,
              background: `linear-gradient(120deg, ${GREEN} 0%, #1f6b5a 100%)`,
            }}
          >
            <Box
              sx={{
                width: 44,
                height: 44,
                borderRadius: "12px",
                bgcolor: "rgba(255,255,255,.16)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <KeyRound size={22} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography level="title-lg" sx={{ color: "#fff", fontWeight: 700 }}>
                {items.length > 1
                  ? `${items.length} new password reset requests`
                  : "New password reset request"}
              </Typography>
              <Typography level="body-sm" sx={{ color: "rgba(255,255,255,.8)", mt: 0.25 }}>
                Someone needs your help to get back into their account.
              </Typography>
            </Box>
          </Box>

          {/* requests */}
          <Box sx={{ flex: 1, minHeight: 0, overflowY: "auto", bgcolor: "#fff" }}>
            {items.map((r, idx) => (
              <Box key={r._id}>
                {idx > 0 && <Divider />}
                <Box sx={{ px: 3, py: 2, display: "flex", gap: 2, alignItems: "flex-start" }}>
                  <Avatar
                    sx={{ width: 44, height: 44, bgcolor: "#e6efec", color: GREEN, fontWeight: 700 }}
                  >
                    {initialsOf(r)}
                  </Avatar>

                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography level="title-md" sx={{ fontWeight: 700 }}>
                      {r.firstName} {r.lastName}
                    </Typography>
                    <Chip size="sm" variant="soft" sx={{ mt: 0.75, bgcolor: "#e6efec", color: GREEN }}>
                      {r.employeeId}
                    </Chip>

                    <Box sx={{ mt: 1.5, display: "grid", gap: 0.75, color: "#64748b" }}>
                      <Typography level="body-sm" startDecorator={<Building2 size={14} />}>
                        {r.department || "—"}
                      </Typography>
                      {r.phone && (
                        <Typography level="body-sm" startDecorator={<Phone size={14} />}>
                          {r.phone}
                        </Typography>
                      )}
                      <Typography level="body-xs" startDecorator={<Clock size={13} />}>
                        {r.resetRequestedAt ? new Date(r.resetRequestedAt).toLocaleString() : "Just now"}
                      </Typography>
                    </Box>
                  </Box>

                  <Button
                    component={Link}
                    href={resetHref(r)}
                    onClick={onClose}
                    size="sm"
                    sx={{
                      flexShrink: 0,
                      bgcolor: GREEN,
                      color: "#fff",
                      borderRadius: "8px",
                      px: 2,
                      "&:hover": { bgcolor: "#0c2b25" },
                    }}
                  >
                    Reset now
                  </Button>
                </Box>
              </Box>
            ))}
          </Box>

          {/* footer */}
          <Box
            sx={{
              flexShrink: 0,
              px: 3,
              py: 2,
              bgcolor: "#fff",
              borderTop: "1px solid #e2e8f0",
              display: "flex",
              justifyContent: "flex-end",
            }}
          >
            <Button variant="outlined" color="neutral" onClick={onClose} sx={{ borderRadius: "8px", px: 2.5 }}>
              Dismiss
            </Button>
          </Box>
        </ModalDialog>
      </Modal> 
    </CssVarsProvider>
  );
}

/* ---------------- bell ---------------- */

export default function ResetRequestBell({ role }: { role: string }) {
  const [items, setItems] = useState<Req[]>([]);
  const [open, setOpen] = useState(false);
  const [error, setError] = useState("");

  const [popupItems, setPopupItems] = useState<Req[]>([]); // new requests shown in the modal
  const [ringing, setRinging] = useState(false);

  const wrapRef = useRef<HTMLDivElement>(null);
  const seenIds = useRef<Set<string>>(new Set());
  const firstLoad = useRef(true); // requests already pending on page load don't pop up

  const allowed = CAN_SEE.includes((role || "").toLowerCase().trim());

  const load = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`${BASE}/reset-requests`);
      const result = await res.json().catch(() => ({}));

      if (res.ok && result.success) {
        const data: Req[] = result.data || [];
        setItems(data);
        setError("");

        const fresh = data.filter((r) => !seenIds.current.has(r._id));
        data.forEach((r) => seenIds.current.add(r._id));

        if (firstLoad.current) {
          firstLoad.current = false;
          return;
        }

        if (fresh.length > 0) {
          playChime();
          setRinging(true);
          setTimeout(() => setRinging(false), 4000);
          // merge with anything already showing in the popup
          setPopupItems((prev) => {
            const ids = new Set(prev.map((p) => p._id));
            return [...prev, ...fresh.filter((f) => !ids.has(f._id))];
          });
        }
      } else {
        setError(result.message || `Failed to load (status ${res.status})`);
      }
    } catch {
      setError("Network error.");
    }
  }, []);

  // live checking
  useEffect(() => {
    if (!allowed) return;
    load();
    const t = setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [allowed, load]);

  // browsers block sound until the user has interacted once: unlock audio on first click/key
  useEffect(() => {
    const unlock = () => {
      const ctx = getAudioCtx();
      if (ctx?.state === "suspended") ctx.resume().catch(() => {});
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  // close dropdown on outside click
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
      <style>{`
        @keyframes bellRing {
          0%, 100% { transform: rotate(0); }
          10% { transform: rotate(18deg); }
          20% { transform: rotate(-16deg); }
          30% { transform: rotate(14deg); }
          40% { transform: rotate(-12deg); }
          50% { transform: rotate(8deg); }
          60% { transform: rotate(-6deg); }
          70% { transform: rotate(0); }
        }
        @keyframes badgePulse {
          0% { box-shadow: 0 0 0 0 rgba(220,38,38,.55); }
          100% { box-shadow: 0 0 0 10px rgba(220,38,38,0); }
        }
        .bell-ringing svg { animation: bellRing 1s ease-in-out infinite; transform-origin: 50% 0; }
        .bell-badge-pulse { animation: badgePulse 1.2s ease-out infinite; }
      `}</style>

      <button
        onClick={() => { setOpen((o) => !o); load(); }}
        aria-label="Password reset requests"
        className={ringing ? "bell-ringing" : undefined}
        style={{ position: "relative", background: "none", border: 0, cursor: "pointer", padding: 4 }}
      >
        <Bell size={22} />
        {items.length > 0 && (
          <span
            className={ringing ? "bell-badge-pulse" : undefined}
            style={{
              position: "absolute", top: -4, right: -4, minWidth: 18, height: 18,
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
            position: "absolute", right: 0, top: 38, width: 320, maxWidth: "90vw",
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
                  href={resetHref(r)}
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

      {/* Joy theme is mounted only while the popup is open, so nothing extra is rendered on the server */}
      {/* {popupItems.length > 0 && (
        <NewRequestModal items={popupItems} onClose={() => setPopupItems([])} />
      )} */}


{popupItems.length > 0 && (
  <PasswordResetModal
    open={popupItems.length > 0}
    items={popupItems}
    error={error}
    onClose={() => setPopupItems([])}
    resetHref={resetHref}
    initialsOf={initialsOf}
  />
)}
    </div>
  );
} 