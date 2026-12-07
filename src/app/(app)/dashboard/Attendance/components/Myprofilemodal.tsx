"use client";

import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  CssVarsProvider,
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  Divider,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  Input,
  Textarea,
  Typography,
} from "@mui/joy";
import {
  Briefcase,
  Building2,
  Camera,
  Eye,
  EyeOff,
  IdCard,
  Lock,
  Mail,
  Pencil,
  Save,
  ShieldCheck,
} from "lucide-react";
import { fetchWithAuth } from "../../../../../../lib/fetchWithAuth";
import { X } from "lucide-react";


 interface MyProfilemodalProps {
  onClose: () => void;
}


// Use the SAME prefix that works for your other calls
const BASE = "/api/regemployee";

const GREEN = "#123c33";
const GREEN_HOVER = "#0c2b25";

// Same logic as your Team page
const toPhotoUrl = (p?: string) => {
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  const api = process.env.NEXT_PUBLIC_API_URL || "http://192.168.200.161:5000";
  return `${api}${p.startsWith("/") ? "" : "/"}${p.replace(/\\/g, "/")}`;
};

const primaryBtn = {
  bgcolor: GREEN,
  color: "#fff",
  "&:hover": { bgcolor: GREEN_HOVER },
};

const sectionTitle = {
  fontSize: 12,
  fontWeight: 700,
  letterSpacing: 1,
  textTransform: "uppercase" as const,
  color: "#64748b",
  mb: 1.5,
};

const twoCols = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
  gap: 2,
};

/** Read-only row used in the "Official Details" panel */
function InfoRow({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value?: string;
}) {
  return (
    <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
      <Box
        sx={{
          width: 36,
          height: 36,
          flexShrink: 0,
          borderRadius: "10px",
          bgcolor: "#eef2f6",
          color: GREEN,
          display: "grid",
          placeItems: "center",
        }}
      >
        {icon}
      </Box>
      <Box sx={{ minWidth: 0 }}>
        <Typography level="body-xs" sx={{ textTransform: "uppercase", letterSpacing: 0.6 }}>
          {label}
        </Typography>
        <Typography level="title-sm" sx={{ wordBreak: "break-word" }}>
          {value || "—"}
        </Typography>
      </Box>
    </Box>
  );
}

/** Editable field: plain text in view mode, input in edit mode */
function Field({
  label,
  value,
  editing,
  onChange,
  placeholder,
  required,
}: {
  label: string;
  value: string;
  editing: boolean;
  onChange: (v: string) => void;
  placeholder?: string;
  required?: boolean;
}) {
  return (
    <FormControl>
      <FormLabel>
        {label}
        {required && editing && <span style={{ color: "#dc2626" }}>&nbsp;*</span>}
      </FormLabel>
      {editing ? (
        <Input size="lg" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <Typography level="body-md" sx={{ py: 1, wordBreak: "break-word" }}>
          {value || "—"}
        </Typography>
      )}
    </FormControl>
  );
}
``
function ProfileContent({onClose}: MyProfilemodalProps) {
  const [profile, setProfile] = useState<any>(null);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ firstName: "", lastName: "", phone: "", bio: "" });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const [pw, setPw] = useState({ currentPassword: "", newPassword: "", confirm: "" });
  const [showPw, setShowPw] = useState(false);
  const [pwBusy, setPwBusy] = useState(false);

  console.log("Profile modal open, profile state:", profile);

  const fillForm = (p: any) =>
    setForm({
      firstName: p.firstName ?? "",
      lastName: p.lastName ?? "",
      phone: p.phone ?? "",
      bio: p.bio ?? "",
    });

  useEffect(() => {
    (async () => {
      try {
        const res = await fetchWithAuth(`${BASE}/me`);
        const result = await res.json();
        if (result.success) {
          setProfile(result.data);
          fillForm(result.data);
        } else {
          toast.error(result.message || "Could not load profile.");
        }
      } catch {
        toast.error("Network error while loading profile.");
      }
    })();
  }, []);

  const cancelEdit = () => {
    fillForm(profile);
    setPhotoFile(null);
    setPreview("");
    setEditing(false);
  };

  const pickPhoto = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file (JPG, PNG, WebP).");
      return;
    }
    setPhotoFile(file);
    setPreview(URL.createObjectURL(file));
    if (fileRef.current) fileRef.current.value = "";
  };

  const saveProfile = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) {
      toast.error("First name and last name are required.");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("firstName", form.firstName.trim());
      fd.append("lastName", form.lastName.trim());
      fd.append("phone", form.phone.trim());
      fd.append("bio", form.bio.trim());
      if (photoFile) fd.append("profileImage", photoFile);

      const res = await fetchWithAuth(`${BASE}/me`, { method: "PUT", body: fd });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) throw new Error(result.message || "Failed to update profile.");

      setProfile((p: any) => ({ ...p, ...result.data }));
      fillForm(result.data);
      setPhotoFile(null);
      setPreview("");
      setEditing(false);
      toast.success(result.message || "Profile updated.");
    } catch (err: any) {
      toast.error(err.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const changePassword = async () => {
    if (!pw.currentPassword || !pw.newPassword) return toast.error("Fill in all password fields.");
    if (pw.newPassword.length < 6) return toast.error("Minimum 6 characters.");
    if (pw.newPassword !== pw.confirm) return toast.error("Passwords do not match.");

    setPwBusy(true);
    try {
      const res = await fetchWithAuth(`${BASE}/me/password`, {
        method: "PUT",
        body: JSON.stringify({ currentPassword: pw.currentPassword, newPassword: pw.newPassword }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) throw new Error(result.message || "Failed to change password.");

      toast.success(result.message || "Password changed.");
      setPw({ currentPassword: "", newPassword: "", confirm: "" });
      // card disappears because the flag is now false
      setProfile((p: any) => ({ ...p, mustChangePassword: false }));
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setPwBusy(false);
    }
  };

  if (!profile) {
    return (
      <Box sx={{ minHeight: "60vh", display: "grid", placeItems: "center" }}>
        <Typography>Loading profile...</Typography>
      </Box>
    );
  }

  const fullName = `${form.firstName} ${form.lastName}`.trim() || "Employee";
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join("");
  // new preview wins, otherwise the saved (previous) image
  const photo = preview || toPhotoUrl(profile.profileImage);
  const mustChange = profile.mustChangePassword === true;

  return (
    <Box sx={{ width: "100%", minHeight: "100vh", bgcolor: "#f4f6f8", pb: 6 }}>
            

      {/* ---------- Banner ---------- */}
     
      <Box
        sx={{
          height: { xs: 130, md: 170 },
          background: `linear-gradient(120deg, ${GREEN} 0%, #1f6b5a 100%)`,
        }}
      />

      {/* Professional floating close button */}
<IconButton
  onClick={onClose}
  aria-label="Close profile"
  variant="soft"
  color="neutral"
  sx={{
    position: "absolute",
    top: { xs: 16, md: 24 },
    right: { xs: 16, md: 28 },
    zIndex: 10,

    width: 42,
    height: 42,
    borderRadius: "50%",

    bgcolor: "rgba(255,255,255,0.95)",
    color: "#123c33",
    border: "1px solid rgba(255,255,255,0.7)",
    boxShadow: "0 4px 14px rgba(0,0,0,0.16)",

    transition: "all 250ms ease",

    "&:hover": {
      bgcolor: "#123c33",
      color: "#ffffff",
      transform: "rotate(90deg)",
      boxShadow: "0 6px 18px rgba(0,0,0,0.22)",
    },
  }}
>
  <X size={20} />
</IconButton>


      <Box sx={{ px: { xs: 1.5, sm: 3, lg: 5 }, mt: { xs: -9, md: -11 } }}>
        {/* ---------- Top bar: avatar + name + edit button ---------- */}
             
        <Box
          sx={{
            display: "flex",
            flexDirection: { xs: "column", sm: "row" },
            alignItems: { xs: "center", sm: "flex-end" },
            textAlign: { xs: "center", sm: "left" },
            gap: 2,
            mb: 3,
          }}
        >
              
          <Box sx={{ position: "relative" }}>
            <Avatar
              src={photo || undefined}
              alt={fullName}
              sx={{
                width: { xs: 112, md: 140 },
                height: { xs: 112, md: 140 },
                fontSize: 40,
                border: "4px solid #fff",
                boxShadow: "0 4px 14px rgba(0,0,0,.15)",
                bgcolor: "#dbe3ea",
              }}
            >
              {initials}
            </Avatar>
            {editing && (
              <IconButton
                aria-label="Change photo"
                onClick={() => fileRef.current?.click()}
                sx={{
                  position: "absolute",
                  right: 2,
                  bottom: 2,
                  borderRadius: "50%",
                  bgcolor: GREEN,
                  color: "#fff",
                  border: "2px solid #fff",
                  "&:hover": { bgcolor: GREEN_HOVER },
                }}
              >
                <Camera size={16} />
              </IconButton>
            )}
                
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pickPhoto(e.target.files?.[0])} />
          </Box>
          

          <Box sx={{ flex: 1, minWidth: 0, pb: { sm: 1 } }}>
            <Typography level="h2" sx={{ color: { xs: "#0f172a", sm: "#0f172a" } }}>
              {fullName}
            </Typography>
            <Typography level="body-md">
              {profile.designation} · {profile.department}
            </Typography>
            {editing && preview && (
              <Button
                variant="plain"
                size="sm"
                sx={{ p: 0, minHeight: 0, "&:hover": { bgcolor: "transparent" } }}
                onClick={() => {
                  setPhotoFile(null);
                  setPreview("");
                }}
              >
                Undo new photo
              </Button>
            )}
          </Box>

          {!editing && (
            <Button startDecorator={<Pencil size={16} />} onClick={() => setEditing(true)} sx={{ ...primaryBtn, mb: { sm: 1 } }}>
              Edit Profile
            </Button>
          )}
        </Box>

        {/* ---------- Temporary password alert + card (only after temp login) ---------- */}
        {mustChange && (
          <Box sx={{ display: "grid", gap: 2, mb: 3 }}>
            <Alert color="danger" variant="soft" startDecorator={<Lock size={18} />}>
              You logged in with a temporary password. Please set a new password to continue.
            </Alert>

            <Card variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "16px" }}>
              <Typography level="title-lg">Set New Password</Typography>
              <Typography level="body-sm" sx={{ mb: 2 }}>
                Enter the temporary password HR gave you as the current password.
              </Typography>

              <Box
                sx={{
                  display: "grid",
                  gridTemplateColumns: { xs: "1fr", md: "repeat(3, 1fr)" },
                  gap: 2,
                  alignItems: "end",
                }}
              >
                <FormControl>
                  <FormLabel>Temporary password</FormLabel>
                  <Input
                    size="lg"
                    type={showPw ? "text" : "password"}
                    value={pw.currentPassword}
                    onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })}
                    autoComplete="current-password"
                    endDecorator={
                      <IconButton variant="plain" onClick={() => setShowPw((s) => !s)} aria-label="Toggle visibility">
                        {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                      </IconButton>
                    }
                  />
                </FormControl>
                <FormControl>
                  <FormLabel>New password</FormLabel>
                  <Input
                    size="lg"
                    type={showPw ? "text" : "password"}
                    value={pw.newPassword}
                    onChange={(e) => setPw({ ...pw, newPassword: e.target.value })}
                    placeholder="Min. 6 characters"
                    autoComplete="new-password"
                  />
                </FormControl>
                <FormControl>
                  <FormLabel>Confirm new password</FormLabel>
                  <Input
                    size="lg"
                    type={showPw ? "text" : "password"}
                    value={pw.confirm}
                    onChange={(e) => setPw({ ...pw, confirm: e.target.value })}
                    autoComplete="new-password"
                  />
                </FormControl>
              </Box>

              <Button onClick={changePassword} loading={pwBusy} sx={{ ...primaryBtn, mt: 2, width: { xs: "100%", sm: "auto" } }}>
                Update Password
              </Button>
            </Card>
          </Box>
        )}

        {/* ---------- Main layout ---------- */}
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "340px 1fr" },
            gap: 3,
            alignItems: "start",
          }}
        >
          {/* LEFT / TOP: locked details */}
          <Card variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "16px", gap: 2 }}>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <ShieldCheck size={18} color={GREEN} />
              <Typography sx={{ ...sectionTitle, mb: 0 }}>Official Details</Typography>
            </Box>
            <Typography level="body-xs">Managed by HR/Admin. These cannot be edited.</Typography>
            <Divider />

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr 1fr", md: "1fr" },
                gap: 2,
              }}
            >
              <InfoRow icon={<IdCard size={18} />} label="Employee ID" value={profile.employeeId} />
              <InfoRow icon={<ShieldCheck size={18} />} label="Role" value={profile.role} />
              <InfoRow icon={<Building2 size={18} />} label="Department" value={profile.department} />
              <InfoRow icon={<Briefcase size={18} />} label="Designation" value={profile.designation} />
              <Box sx={{ gridColumn: "1 / -1" }}>
                <InfoRow icon={<Mail size={18} />} label="Work Email" value={profile.email} />
              </Box>
            </Box>
          </Card>

          {/* RIGHT / BOTTOM: editable details */}
          <Card variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: "16px" }}>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 1, mb: 2 }}>
              <Box>
                <Typography level="title-lg">Personal Details</Typography>
                <Typography level="body-sm">
                  {editing ? "Update your details, then press Save." : "Your personal information."}
                </Typography>
              </Box>
            </Box>

            <Typography sx={sectionTitle}>Name</Typography>
            <Box sx={twoCols}>
              <Field
                label="First Name"
                required
                value={form.firstName}
                editing={editing}
                onChange={(v) => setForm({ ...form, firstName: v })}
                placeholder="e.g. Riya"
              />
              <Field
                label="Last Name"
                required
                value={form.lastName}
                editing={editing}
                onChange={(v) => setForm({ ...form, lastName: v })}
                placeholder="e.g. Sen"
              />
            </Box>

            <Typography sx={{ ...sectionTitle, mt: 3 }}>Contact</Typography>
            <Box sx={twoCols}>
              <Field
                label="Phone"
                value={form.phone}
                editing={editing}
                onChange={(v) => setForm({ ...form, phone: v })}
                placeholder="+91 9876543210"
              />
            </Box>

            <Typography sx={{ ...sectionTitle, mt: 3 }}>About Me</Typography>
            <FormControl>
              {editing ? (
                <>
                  <Textarea
                    minRows={5}
                    maxRows={10}
                    value={form.bio}
                    onChange={(e) => setForm({ ...form, bio: e.target.value.slice(0, 500) })}
                    placeholder="Write something about yourself..."
                  />
                  <FormHelperText>{form.bio.length}/500</FormHelperText>
                </>
              ) : (
                <Typography level="body-md" sx={{ whiteSpace: "pre-wrap" }}>
                  {form.bio || "—"}
                </Typography>
              )}
            </FormControl>

            {editing && (
              <>
                <Divider sx={{ my: 3 }} />
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: { xs: "column-reverse", sm: "row" },
                    justifyContent: "flex-end",
                    gap: 1.5,
                  }}
                >
                  <Button variant="outlined" color="neutral" onClick={cancelEdit} disabled={saving}>
                    Cancel
                  </Button>
                  <Button startDecorator={<Save size={16} />} onClick={saveProfile} loading={saving} sx={primaryBtn}>
                    Save Changes
                  </Button>
                </Box>
              </>
            )}
          </Card>
        </Box>
      </Box>
    </Box>
  );
}

export default function MyProfilemodal(
 {onClose}: MyProfilemodalProps
) {
  return (
    <CssVarsProvider>
      <ProfileContent onClose={onClose} />
    </CssVarsProvider>
  );
}