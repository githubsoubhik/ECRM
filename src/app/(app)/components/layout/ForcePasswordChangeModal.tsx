"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { AlertCircle, Eye, EyeOff, Lock, LogOut } from "lucide-react";
import { fetchWithAuth } from "../../../../../lib/fetchWithAuth"; // adjust the path

const BASE = "/api/regemployee";
const GREEN = "#123c33";
const GREEN_HOVER = "#0c2b25";
const GREEN_SOFT = "#e8f3f0";

export default function ForcePasswordChangeModal() {
  const [open, setOpen] = useState(false);
  const [pw, setPw] = useState({ current: "", next: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // 1) Check the flag from /me
  const checkFlag = useCallback(async () => {
    try {
      const res = await fetchWithAuth(`${BASE}/me`);
      const result = await res.json().catch(() => ({}));
      if (result?.success && result.data?.mustChangePassword === true) {
        setOpen(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    checkFlag();
    // 2) Also open if the server blocks any call with PASSWORD_CHANGE_REQUIRED
    const onBlocked = () => setOpen(true);
    window.addEventListener("password-change-required", onBlocked);
    return () => window.removeEventListener("password-change-required", onBlocked);
  }, [checkFlag]);

  // Lock background scroll and block Escape key while open
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const blockEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    window.addEventListener("keydown", blockEsc, true);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", blockEsc, true);
    };
  }, [open]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!pw.current || !pw.next) return setError("Fill in all fields.");
    if (pw.next.length < 6) {
      return setError("New password must be at least 6 characters.");
    }
    if (pw.next !== pw.confirm) return setError("Passwords do not match.");
    if (pw.next === pw.current) {
      return setError("New password must differ from the temporary one.");
    }

    setBusy(true);
    try {
      const res = await fetchWithAuth(`${BASE}/me/password`, {
        method: "PUT",
        body: JSON.stringify({
          currentPassword: pw.current,
          newPassword: pw.next,
        }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        throw new Error(result.message || "Failed to change password.");
      }

      toast.success("Password changed.");
      setPw({ current: "", next: "", confirm: "" });
      setOpen(false); // the only way it closes
    } catch (err: any) {
      setError(err.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  const logout = async () => {
    try {
      await fetchWithAuth("/api/auth/logout", { method: "POST" });
    } finally {
      window.location.href = "/login";
    }
  };

  if (!open || typeof document === "undefined") return null;

  const inputStyle: React.CSSProperties = {
    width: "100%",
    boxSizing: "border-box",
    padding: "11px 14px",
    borderRadius: "10px",
    border: "1px solid #cbd5e1",
    backgroundColor: "#ffffff",
    fontSize: "14px",
    color: "#0f172a",
    outline: "none",
    transition: "border-color 150ms ease, box-shadow 150ms ease",
  };

  const labelStyle: React.CSSProperties = {
    display: "block",
    fontSize: "13px",
    fontWeight: 600,
    color: "#334155",
    marginBottom: "6px",
  };

  return createPortal(
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="force-pw-title"
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 9999,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "20px",
        backgroundColor: "rgba(15, 23, 42, 0.55)",
        backdropFilter: "blur(4px)",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: "450px",
          backgroundColor: "#ffffff",
          borderRadius: "18px",
          border: "1px solid #e2e8f0",
          boxShadow: "0 20px 45px rgba(15, 23, 42, 0.22)",
          padding: "28px 30px",
          boxSizing: "border-box",
        }}
      >
        <form
          onSubmit={submit}
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            margin: 0,
          }}
        >
          {/* Header */}
          <div style={{ display: "flex", alignItems: "flex-start", gap: "14px" }}>
            <div
              style={{
                width: "42px",
                height: "42px",
                borderRadius: "12px",
                backgroundColor: GREEN_SOFT,
                color: GREEN,
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <Lock size={20} />
            </div>
            <div>
              <h2
                id="force-pw-title"
                style={{
                  margin: 0,
                  fontSize: "19px",
                  fontWeight: 700,
                  color: "#0f172a",
                  lineHeight: 1.25,
                }}
              >
                Set a new password
              </h2>
              <p
                style={{
                  margin: "5px 0 0 0",
                  fontSize: "13.5px",
                  lineHeight: 1.5,
                  color: "#64748b",
                }}
              >
                You signed in with a temporary password. You must set a new one
                before using the app.
              </p>
            </div>
          </div>

          {/* Error Alert */}
          {error && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "10px",
                padding: "12px 14px",
                borderRadius: "10px",
                backgroundColor: "#fef2f2",
                border: "1px solid #fecaca",
                color: "#b91c1c",
                fontSize: "13.5px",
                fontWeight: 500,
              }}
            >
              <AlertCircle size={17} style={{ flexShrink: 0 }} />
              <span>{error}</span>
            </div>
          )}

          {/* Temporary Password */}
          <div>
            <label style={labelStyle}>Temporary password</label>
            <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
              <input
                type={show ? "text" : "password"}
                value={pw.current}
                onChange={(e) => setPw({ ...pw, current: e.target.value })}
                autoFocus
                autoComplete="current-password"
                style={{ ...inputStyle, paddingRight: "42px" }}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                aria-label="Toggle visibility"
                style={{
                  position: "absolute",
                  right: "10px",
                  background: "none",
                  border: "none",
                  padding: "4px",
                  color: "#64748b",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                }}
              >
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </div>

          {/* New Password */}
          <div>
            <label style={labelStyle}>New password</label>
            <input
              type={show ? "text" : "password"}
              value={pw.next}
              onChange={(e) => setPw({ ...pw, next: e.target.value })}
              placeholder="Min. 6 characters"
              autoComplete="new-password"
              style={inputStyle}
            />
          </div>

          {/* Confirm Password */}
          <div>
            <label style={labelStyle}>Confirm new password</label>
            <input
              type={show ? "text" : "password"}
              value={pw.confirm}
              onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
              autoComplete="new-password"
              style={inputStyle}
            />
          </div>

          {/* Actions */}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
              marginTop: "4px",
            }}
          >
            <button
              type="submit"
              disabled={busy}
              onMouseEnter={(e) => {
                if (!busy) e.currentTarget.style.backgroundColor = GREEN_HOVER;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = GREEN;
              }}
              style={{
                width: "100%",
                padding: "12px 18px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: GREEN,
                color: "#ffffff",
                fontSize: "14.5px",
                fontWeight: 600,
                cursor: busy ? "not-allowed" : "pointer",
                opacity: busy ? 0.75 : 1,
                boxShadow: "0 2px 8px rgba(18, 60, 51, 0.22)",
                transition: "background-color 150ms ease",
              }}
            >
              {busy ? "Updating Password..." : "Update Password"}
            </button>

            <button
              type="button"
              onClick={logout}
              disabled={busy}
              style={{
                width: "100%",
                padding: "10px 16px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: "transparent",
                color: "#64748b",
                fontSize: "13.5px",
                fontWeight: 600,
                cursor: busy ? "not-allowed" : "pointer",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              <LogOut size={15} />
              Log out instead
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}