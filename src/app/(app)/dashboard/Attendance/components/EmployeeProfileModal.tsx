"use client";

import { useRef, useState } from "react";
import {
  CssVarsProvider,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  Input,
  Modal,
  ModalDialog,
  Option,
  Select,
  Textarea,
  Typography,
} from "@mui/joy";
import { Camera, Pencil, Save, X } from "lucide-react";
import { fetchWithAuth } from "../../../../../../lib/fetchWithAuth";

/* ---------------- types ---------------- */

/** The member object coming from the Team page (it carries the raw API record in `raw`). */
export interface ProfileMember {
  _id?: string;
  id: string; // employeeId
  name: string;
  photoUrl?: string;
  raw?: Record<string, any>;
  [key: string]: any;
}

interface Props {
  member: ProfileMember;
  /** true for Super Admin / Admin / Hr */
  canEdit: boolean;
  departments: readonly string[];
  roles: readonly string[];
  onClose: () => void;
  /** called after a successful save so the Team page can reload its list */
  onSaved: (message: string) => void;
}

/* ---------------- design tokens ---------------- */

const GREEN = "#123c33";
const GREEN_HOVER = "#0c2b25";
const GREEN_SOFT = "#e6efec";
const PAGE_BG = "#f3f5f4";
const BORDER = "#e3e8e6";
const INK = "#14201c";
const MUTED = "#66756f";

/*
  Exact spacing (Joy unit = 8px)
  - gap between screen edge and dialog : 16px
  - header / body / footer sides       : 24px
  - header top & bottom                : 20px
  - body top & bottom                  : 24px
  - gap between fields                 : 16px
  - gap between sections               : 24px
  - footer top & bottom                : 16px
*/

const STATUSES = ["Active", "Inactive"];

const primaryBtn = {
  bgcolor: GREEN,
  color: "#fff",
  fontWeight: 600,
  borderRadius: "10px",
  px: 2.5,
  "&:hover": { bgcolor: GREEN_HOVER },
};

const twoCols = {
  display: "grid",
  gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
  gap: 2,
};

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");

/* ---------------- small pieces ---------------- */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Box>
      <Typography level="title-md" sx={{ color: INK, fontWeight: 700, mb: 1.5 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

/** Label + (grey read-only box | edit control) */
function Row({
  label,
  required,
  editing,
  view,
  children,
}: {
  label: string;
  required?: boolean;
  editing: boolean;
  view: string;
  children: React.ReactNode;
}) {
  return (
    <FormControl>
      <FormLabel sx={{ color: MUTED, fontWeight: 500 }}>
        {label}
        {required && editing && <span style={{ color: "#dc2626" }}>&nbsp;*</span>}
      </FormLabel>
      {editing ? (
        children
      ) : (
        <Box
          sx={{
            px: 1.75,
            minHeight: 44,
            borderRadius: "10px",
            bgcolor: PAGE_BG,
            display: "flex",
            alignItems: "center",
          }}
        >
          <Typography level="body-md" sx={{ color: INK, wordBreak: "break-word" }}>
            {view || "—"}
          </Typography>
        </Box>
      )}
    </FormControl>
  );
}

/* ---------------- dialog ---------------- */

function ProfileDialog({ member, canEdit, departments, roles, onClose, onSaved }: Props) {
  const raw = member.raw ?? {};

  const initial = {
    employeeId: String(raw.employeeId ?? member.id ?? ""),
    firstName: String(raw.firstName ?? member.name?.split(" ")[0] ?? ""),
    lastName: String(raw.lastName ?? member.name?.split(" ").slice(1).join(" ") ?? ""),
    email: String(raw.email ?? member.email ?? ""),
    phone: String(raw.phone ?? member.phone ?? ""),
    role: String(raw.role ?? member.role ?? ""),
    department: String(raw.department ?? member.department ?? ""),
    designation: String(raw.designation ?? member.designation ?? ""),
    status: String(raw.status ?? "Active"),
    bio: String(raw.bio ?? ""),
  };

  const [form, setForm] = useState(initial);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof typeof initial>(key: K, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    setError("");
  };

  const fullName = `${form.firstName} ${form.lastName}`.trim() || member.name || "Employee";
  const photo = preview || member.photoUrl || "";

  // make sure the current value is always selectable, even if it isn't in the standard lists
  const withCurrent = (list: readonly string[], current: string) =>
    current && !list.includes(current) ? [current, ...list] : [...list];

  const cancelEdit = () => {
    setForm(initial);
    setPhotoFile(null);
    setPreview("");
    setError("");
    setEditing(false);
  };

  const pickPhoto = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Please choose an image file (JPG, PNG, WebP).");
      return;
    }
    setPhotoFile(file);
    setPreview(URL.createObjectURL(file));
    if (fileRef.current) fileRef.current.value = "";
  };

  const validate = () => {
    if (!form.employeeId.trim()) return "Employee ID is required.";
    if (!form.firstName.trim() || !form.lastName.trim()) return "First name and last name are required.";
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) return "Please provide a valid email address.";
    if (!form.role) return "Role is required.";
    if (!form.department) return "Department is required.";
    if (!form.designation.trim()) return "Designation is required.";
    return "";
  };

  const save = async () => {
    if (!member._id) {
      setError("Employee record id is missing.");
      return;
    }
    const problem = validate();
    if (problem) {
      setError(problem);
      return;
    }

    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      fd.append("employeeId", form.employeeId.trim().toUpperCase());
      fd.append("firstName", form.firstName.trim());
      fd.append("lastName", form.lastName.trim());
      fd.append("email", form.email.trim().toLowerCase());
      fd.append("phone", form.phone.trim());
      fd.append("role", form.role);
      fd.append("department", form.department);
      fd.append("designation", form.designation.trim());
      fd.append("status", form.status);
      fd.append("bio", form.bio.trim());
      if (photoFile) fd.append("profileImage", photoFile);

      // Admin update of ANOTHER employee. Backend route must exist: PUT /api/regemployee/:id
      const res = await fetchWithAuth(`/api/regemployee/${member._id}`, { method: "PUT", body: fd });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || result.success === false) {
        throw new Error(result.message || result.error || `Failed to update (status ${res.status})`);
      }

      onSaved(result.message || `${fullName}'s profile was updated.`);
    } catch (e: any) {
      setError(e.message || "Something went wrong.");
    } finally {
      setSaving(false);
    }
  };

  const closeSafely = () => {
    if (!saving) onClose();
  };

  return (
    <Modal open onClose={closeSafely}>
      <ModalDialog
        layout="center"
        sx={{
          p: 0,
          gap: 0,
          "--ModalDialog-padding": "0px",
          width: 820,
          maxWidth: "calc(100vw - 32px)",
          maxHeight: "calc(100vh - 32px)",
          borderRadius: "18px",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 24px 60px rgba(0,0,0,.28)",
        }}
      >
        {/* ---------- header ---------- */}
        <Box
          sx={{
            flexShrink: 0,
            position: "relative",
            px: 3,
            py: 2.5,
            pr: 8,
            color: "#fff",
            display: "flex",
            alignItems: "center",
            gap: 2.5,
            background: `radial-gradient(500px 160px at 90% -30%, rgba(255,255,255,.16), transparent 60%),
                         linear-gradient(120deg, ${GREEN} 0%, #1f6b5a 100%)`,
          }}
        >
          <Box sx={{ position: "relative", flexShrink: 0 }}>
            <Avatar
              src={photo || undefined}
              alt={fullName}
              sx={{
                width: 84,
                height: 84,
                fontSize: 28,
                fontWeight: 700,
                color: GREEN,
                bgcolor: GREEN_SOFT,
                border: "3px solid rgba(255,255,255,.9)",
              }}
            >
              {initialsOf(fullName)}
            </Avatar>
            {editing && (
              <IconButton
                aria-label="Change photo"
                size="sm"
                onClick={() => fileRef.current?.click()}
                sx={{
                  position: "absolute",
                  right: -2,
                  bottom: -2,
                  borderRadius: "50%",
                  bgcolor: "#fff",
                  color: GREEN,
                  border: `2px solid ${GREEN}`,
                  "&:hover": { bgcolor: GREEN_SOFT },
                }}
              >
                <Camera size={14} />
              </IconButton>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => pickPhoto(e.target.files?.[0])}
            />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <Typography level="h3" sx={{ color: "#fff", fontWeight: 700 }}>
              {fullName}
            </Typography>
            <Typography level="body-md" sx={{ color: "rgba(255,255,255,.82)" }}>
              {form.designation || "—"}
              {form.department ? ` · ${form.department}` : ""}
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1, mt: 1.25 }}>
              <Chip size="sm" variant="soft" sx={{ bgcolor: "rgba(255,255,255,.16)", color: "#fff" }}>
                {form.employeeId || "—"}
              </Chip>
              <Chip
                size="sm"
                variant="soft"
                sx={{
                  bgcolor: form.status === "Active" ? "rgba(74,222,128,.22)" : "rgba(248,113,113,.25)",
                  color: "#fff",
                }}
              >
                {form.status}
              </Chip>
              {editing && preview && (
                <Button
                  variant="plain"
                  size="sm"
                  sx={{ p: 0, minHeight: 0, color: "#fff", textDecoration: "underline", "&:hover": { bgcolor: "transparent" } }}
                  onClick={() => {
                    setPhotoFile(null);
                    setPreview("");
                  }}
                >
                  Undo new photo
                </Button>
              )}
            </Box>
          </Box>

          <IconButton
            onClick={closeSafely}
            aria-label="Close"
            sx={{
              position: "absolute",
              top: 16,
              right: 16,
              width: 36,
              height: 36,
              borderRadius: "50%",
              color: "#fff",
              bgcolor: "rgba(255,255,255,.14)",
              "&:hover": { bgcolor: "rgba(255,255,255,.28)" },
            }}
          >
            <X size={18} />
          </IconButton>
        </Box>

        {/* ---------- body ---------- */}
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            overflowY: "auto",
            bgcolor: "#fff",
            px: 3,
            py: 3,
            display: "grid",
            gap: 3,
            alignContent: "start",
          }}
        >
          {error && (
            <Alert color="danger" variant="soft" sx={{ borderRadius: "12px" }}>
              {error}
            </Alert>
          )}

          <Section title="Identity">
            <Box sx={twoCols}>
              <Row label="Employee ID" required editing={editing} view={form.employeeId}>
                <Input
                  size="lg"
                  value={form.employeeId}
                  onChange={(e) => set("employeeId", e.target.value.toUpperCase())}
                  sx={{ borderRadius: "10px" }}
                />
              </Row>
              <Row label="Status" editing={editing} view={form.status}>
                <Select
                  size="lg"
                  value={form.status}
                  onChange={(_, v) => v && set("status", v)}
                  sx={{ borderRadius: "10px" }}
                >
                  {withCurrent(STATUSES, form.status).map((s) => (
                    <Option key={s} value={s}>
                      {s}
                    </Option>
                  ))}
                </Select>
              </Row>
            </Box>
          </Section>

          <Section title="Personal">
            <Box sx={twoCols}>
              <Row label="First name" required editing={editing} view={form.firstName}>
                <Input size="lg" value={form.firstName} onChange={(e) => set("firstName", e.target.value)} sx={{ borderRadius: "10px" }} />
              </Row>
              <Row label="Last name" required editing={editing} view={form.lastName}>
                <Input size="lg" value={form.lastName} onChange={(e) => set("lastName", e.target.value)} sx={{ borderRadius: "10px" }} />
              </Row>
              <Row label="Work email" required editing={editing} view={form.email}>
                <Input size="lg" type="email" value={form.email} onChange={(e) => set("email", e.target.value)} sx={{ borderRadius: "10px" }} />
              </Row>
              <Row label="Phone" editing={editing} view={form.phone}>
                <Input size="lg" type="tel" value={form.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 9876543210" sx={{ borderRadius: "10px" }} />
              </Row>
            </Box>
          </Section>

          <Section title="Role & assignment">
            <Box sx={twoCols}>
              <Row label="Role" required editing={editing} view={form.role}>
                <Select size="lg" value={form.role} onChange={(_, v) => v && set("role", v)} sx={{ borderRadius: "10px" }}>
                  {withCurrent(roles, form.role).map((r) => (
                    <Option key={r} value={r}>
                      {r}
                    </Option>
                  ))}
                </Select>
              </Row>
              <Row label="Department" required editing={editing} view={form.department}>
                <Select size="lg" value={form.department} onChange={(_, v) => v && set("department", v)} sx={{ borderRadius: "10px" }}>
                  {withCurrent(departments, form.department).map((d) => (
                    <Option key={d} value={d}>
                      {d}
                    </Option>
                  ))}
                </Select>
              </Row>
              <Box sx={{ gridColumn: { sm: "1 / -1" } }}>
                <Row label="Designation" required editing={editing} view={form.designation}>
                  <Input size="lg" value={form.designation} onChange={(e) => set("designation", e.target.value)} sx={{ borderRadius: "10px" }} />
                </Row>
              </Box>
            </Box>
          </Section>

          <Section title="About">
            <FormControl>
              {editing ? (
                <>
                  <Textarea
                    minRows={4}
                    maxRows={8}
                    value={form.bio}
                    onChange={(e) => set("bio", e.target.value.slice(0, 500))}
                    placeholder="Short bio…"
                    sx={{ borderRadius: "10px" }}
                  />
                  <FormHelperText sx={{ justifyContent: "flex-end" }}>{form.bio.length}/500</FormHelperText>
                </>
              ) : (
                <Box sx={{ p: 1.75, borderRadius: "10px", bgcolor: PAGE_BG, minHeight: 64 }}>
                  <Typography level="body-md" sx={{ color: INK, whiteSpace: "pre-wrap" }}>
                    {form.bio || "—"}
                  </Typography>
                </Box>
              )}
            </FormControl>
          </Section>
        </Box>

        {/* ---------- footer ---------- */}
        <Box
          sx={{
            flexShrink: 0,
            px: 3,
            py: 2,
            bgcolor: "#fff",
            borderTop: `1px solid ${BORDER}`,
            display: "flex",
            flexDirection: { xs: "column-reverse", sm: "row" },
            justifyContent: "flex-end",
            gap: 1.5,
          }}
        >
          {editing ? (
            <>
              <Button size="lg" variant="outlined" color="neutral" onClick={cancelEdit} disabled={saving} sx={{ borderRadius: "10px" }}>
                Cancel
              </Button>
              <Button size="lg" startDecorator={<Save size={16} />} onClick={save} loading={saving} sx={primaryBtn}>
                Save changes
              </Button>
            </>
          ) : (
            <>
              <Button size="lg" variant="outlined" color="neutral" onClick={closeSafely} sx={{ borderRadius: "10px" }}>
                Close
              </Button>
              {canEdit && (
                <Button size="lg" startDecorator={<Pencil size={16} />} onClick={() => setEditing(true)} sx={primaryBtn}>
                  Edit profile
                </Button>
              )}
            </>
          )}
        </Box>
      </ModalDialog>
    </Modal>
  );
}

/**
 * Render this only while a profile is open ({profileFor && <EmployeeProfileModal ... />}).
 * Because it mounts on demand, the Joy theme is never part of the server render.
 */
export default function EmployeeProfileModal(props: Props) {
  return (
    <CssVarsProvider>
      <ProfileDialog {...props} />
    </CssVarsProvider>
  );
}
