"use client";

import { useCallback, useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  CssVarsProvider, Alert, Button, FormControl, FormLabel,
  IconButton, Input, Modal, ModalDialog, Typography,
} from "@mui/joy";
import { Eye, EyeOff, Lock } from "lucide-react";
import { fetchWithAuth } from "../../../../../lib/fetchWithAuth"; // adjust the path

const BASE = "/api/regemployee";
const GREEN = "#123c33";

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
      if (result?.success && result.data?.mustChangePassword === true) setOpen(true);
    } catch {}
  }, []);

  useEffect(() => {
    checkFlag();
    // 2) Also open if the server blocks any call with PASSWORD_CHANGE_REQUIRED
    const onBlocked = () => setOpen(true);
    window.addEventListener("password-change-required", onBlocked);
    return () => window.removeEventListener("password-change-required", onBlocked);
  }, [checkFlag]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!pw.current || !pw.next) return setError("Fill in all fields.");
    if (pw.next.length < 6) return setError("New password must be at least 6 characters.");
    if (pw.next !== pw.confirm) return setError("Passwords do not match.");
    if (pw.next === pw.current) return setError("New password must differ from the temporary one.");

    setBusy(true);
    try {
      const res = await fetchWithAuth(`${BASE}/me/password`, {
        method: "PUT",
        body: JSON.stringify({ currentPassword: pw.current, newPassword: pw.next }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) throw new Error(result.message || "Failed to change password.");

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
    try { await fetchWithAuth("/api/auth/logout", { method: "POST" }); }
    finally { window.location.href = "/login"; }
  };

  if (!open) return null;

  return (
    <CssVarsProvider>
      {/* onClose is empty, so Esc and backdrop clicks do nothing */}
      <Modal open onClose={() => {}} sx={{ zIndex: 3000 }}>
        <ModalDialog role="alertdialog" sx={{ width: "min(440px, 92vw)", borderRadius: "16px", p: 3 }}>
          <form onSubmit={submit} style={{ display: "grid", gap: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Lock size={20} color={GREEN} />
              <Typography level="title-lg">Set a new password</Typography>
            </div>
            <Typography level="body-sm">
              You signed in with a temporary password. You must set a new one before using the app.
            </Typography>

            {error && <Alert color="danger" variant="soft">{error}</Alert>}

            <FormControl>
              <FormLabel>Temporary password</FormLabel>
              <Input
                type={show ? "text" : "password"}
                value={pw.current}
                onChange={(e) => setPw({ ...pw, current: e.target.value })}
                autoFocus
                autoComplete="current-password"
                endDecorator={
                  <IconButton variant="plain" onClick={() => setShow((s) => !s)} aria-label="Toggle visibility">
                    {show ? <EyeOff size={16} /> : <Eye size={16} />}
                  </IconButton>
                }
              />
            </FormControl>

            <FormControl>
              <FormLabel>New password</FormLabel>
              <Input
                type={show ? "text" : "password"}
                value={pw.next}
                onChange={(e) => setPw({ ...pw, next: e.target.value })}
                placeholder="Min. 6 characters"
                autoComplete="new-password"
              />
            </FormControl>

            <FormControl>
              <FormLabel>Confirm new password</FormLabel>
              <Input
                type={show ? "text" : "password"}
                value={pw.confirm}
                onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                autoComplete="new-password"
              />
            </FormControl>

            <Button type="submit" loading={busy} sx={{ bgcolor: GREEN, color: "#fff", "&:hover": { bgcolor: "#0c2b25" } }}>
              Update Password
            </Button>
            <Button variant="plain" color="neutral" size="sm" onClick={logout} disabled={busy}>
              Log out instead
            </Button>
          </form>
        </ModalDialog>
      </Modal>
    </CssVarsProvider>
  );
}