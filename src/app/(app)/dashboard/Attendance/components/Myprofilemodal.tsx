"use client";

import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import {
  Briefcase,
  Building2,
  Camera,
  IdCard,
  Mail,
  Pencil,
  Phone,
  Save,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { fetchWithAuth } from "../../../../../../lib/fetchWithAuth";

interface MyProfilemodalProps {
  onClose: () => void;
}

interface EmployeeProfile {
  employeeId?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  bio?: string;
  role?: string;
  department?: string;
  designation?: string;
  profileImage?: string;
  mustChangePassword?: boolean;
}

interface ProfileFormState {
  firstName: string;
  lastName: string;
  phone: string;
  bio: string;
}

interface ApiResponse<T> {
  success?: boolean;
  message?: string;
  data?: T;
}

interface InfoRowProps {
  icon: React.ReactNode;
  label: string;
  value?: string;
}

interface FieldProps {
  label: string;
  value: string;
  editing: boolean;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  icon?: React.ReactNode;
}

const BASE = "/api/regemployee";
const GREEN = "#123c33";
const GREEN_SOFT = "#e8f3f0";

const toPhotoUrl = (p?: string): string => {
  if (!p) return "";
  if (/^https?:\/\//i.test(p)) return p;
  const api = process.env.NEXT_PUBLIC_API_URL || "http://192.168.200.161:5000";
  return `${api}${p.startsWith("/") ? "" : "/"}${p.replace(/\\/g, "/")}`;
};

function InfoRow({ icon, label, value }: InfoRowProps) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: "14px",
        padding: "12px 14px",
        borderRadius: "12px",
        backgroundColor: "#f8fafc",
        border: "1px solid #e2e8f0",
      }}
    >
      <div
        style={{
          width: "38px",
          height: "38px",
          flexShrink: 0,
          borderRadius: "10px",
          backgroundColor: GREEN_SOFT,
          color: GREEN,
          display: "grid",
          placeItems: "center",
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0, flex: 1 }}>
        <div
          style={{
            fontSize: "10.5px",
            fontWeight: 700,
            textTransform: "uppercase",
            letterSpacing: "0.06em",
            color: "#64748b",
          }}
        >
          {label}
        </div>
        <div
          style={{
            marginTop: "2px",
            fontSize: "14px",
            fontWeight: 600,
            color: "#0f172a",
            wordBreak: "break-word",
          }}
        >
          {value || "—"}
        </div>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  editing,
  onChange,
  placeholder,
  required,
  icon,
}: FieldProps) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
      <label
        style={{
          fontSize: "12.5px",
          fontWeight: 600,
          color: "#334155",
        }}
      >
        {label}
        {required && editing && (
          <span style={{ color: "#dc2626", marginLeft: "4px" }}>*</span>
        )}
      </label>

      {editing ? (
        <div style={{ position: "relative", display: "flex", alignItems: "center" }}>
          {icon && (
            <span
              style={{
                position: "absolute",
                left: "12px",
                color: "#94a3b8",
                display: "flex",
                pointerEvents: "none",
              }}
            >
              {icon}
            </span>
          )}
          <input
            type="text"
            value={value}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              onChange(e.target.value)
            }
            placeholder={placeholder}
            style={{
              width: "100%",
              boxSizing: "border-box",
              padding: icon ? "10px 14px 10px 38px" : "10px 14px",
              borderRadius: "10px",
              border: "1px solid #cbd5e1",
              backgroundColor: "#ffffff",
              fontSize: "14px",
              color: "#0f172a",
              outline: "none",
            }}
          />
        </div>
      ) : (
        <div
          style={{
            minHeight: "42px",
            display: "flex",
            alignItems: "center",
            gap: "10px",
            padding: "10px 14px",
            borderRadius: "10px",
            backgroundColor: "#f8fafc",
            border: "1px solid #e2e8f0",
            fontSize: "14px",
            fontWeight: value ? 500 : 400,
            color: value ? "#0f172a" : "#94a3b8",
            wordBreak: "break-word",
          }}
        >
          {icon && <span style={{ color: "#94a3b8", display: "flex" }}>{icon}</span>}
          <span>{value || "Not provided"}</span>
        </div>
      )}
    </div>
  );
}

export default function MyProfilemodal({ onClose }: MyProfilemodalProps) {
  const [profile, setProfile] = useState<EmployeeProfile | null>(null);
  const [editing, setEditing] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [form, setForm] = useState<ProfileFormState>({
    firstName: "",
    lastName: "",
    phone: "",
    bio: "",
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string>("");
  const fileRef = useRef<HTMLInputElement | null>(null);

  const fillForm = (p: EmployeeProfile | null) =>
    setForm({
      firstName: p?.firstName ?? "",
      lastName: p?.lastName ?? "",
      phone: p?.phone ?? "",
      bio: p?.bio ?? "",
    });

  useEffect(() => {
    let ignore = false;

    const loadProfile = async () => {
      try {
        const res = await fetchWithAuth(`${BASE}/me`);
        const result = (await res.json()) as ApiResponse<EmployeeProfile>;
        if (ignore) return;

        if (result.success && result.data) {
          setProfile(result.data);
          fillForm(result.data);
        } else {
          toast.error(result.message || "Could not load profile.");
        }
      } catch {
        if (!ignore) toast.error("Network error while loading profile.");
      }
    };

    void loadProfile();

    return () => {
      ignore = true;
    };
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

      const res = await fetchWithAuth(`${BASE}/me`, {
        method: "PUT",
        body: fd,
      });
      const result = (await res
        .json()
        .catch(() => ({}))) as ApiResponse<EmployeeProfile>;

      if (!res.ok || !result.success || !result.data) {
        throw new Error(result.message || "Failed to update profile.");
      }

      const updatedData = result.data;
      setProfile((prev) => ({ ...(prev ?? {}), ...updatedData }));
      fillForm(updatedData);
      setPhotoFile(null);
      setPreview("");
      setEditing(false);
      toast.success(result.message || "Profile updated.");
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Something went wrong.";
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  if (!profile) {
    return (
      <div
        style={{
          minHeight: "60vh",
          display: "grid",
          placeItems: "center",
          padding: "24px",
          backgroundColor: "#f1f5f9",
        }}
      >
        <p style={{ fontSize: "14px", fontWeight: 500, color: "#475569" }}>
          Loading profile...
        </p>
      </div>
    );
  }

  const fullName = `${form.firstName} ${form.lastName}`.trim() || "Employee";
  const initials = fullName
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
  const photo = preview || toPhotoUrl(profile.profileImage);

  return (
    <div
      style={{
        position: "relative",
        width: "100%",
        minHeight: "100%",
        boxSizing: "border-box",
        backgroundColor: "#f1f5f9",
        paddingBottom: "48px",
      }}
    >
      <style>{`
        .pm-wrapper {
          max-width: 1040px;
          margin: -68px auto 0 auto;
          padding: 0 20px;
          position: relative;
          z-index: 2;
          box-sizing: border-box;
        }
        .pm-header-card {
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          gap: 18px;
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          padding: 24px;
          margin-bottom: 24px;
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.05);
        }
        .pm-main-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 24px;
          align-items: start;
        }
        .pm-two-cols {
          display: grid;
          grid-template-columns: 1fr;
          gap: 18px;
        }
        .pm-card {
          background: #ffffff;
          border: 1px solid #e2e8f0;
          border-radius: 18px;
          padding: 24px;
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.04);
          box-sizing: border-box;
        }
        @media (min-width: 640px) {
          .pm-wrapper {
            padding: 0 32px;
            margin-top: -76px;
          }
          .pm-header-card {
            flex-direction: row;
            text-align: left;
            padding: 28px 32px;
          }
          .pm-two-cols {
            grid-template-columns: 1fr 1fr;
          }
          .pm-card {
            padding: 28px 32px;
          }
        }
        @media (min-width: 860px) {
          .pm-wrapper {
            padding: 0 40px;
          }
          .pm-main-grid {
            grid-template-columns: 300px 1fr;
            gap: 28px;
          }
        }
      `}</style>

      {/* ---------- Banner ---------- */}
      <div
        style={{
          height: "165px",
          width: "100%",
          background: `linear-gradient(125deg, ${GREEN} 0%, #195447 60%, #237361 100%)`,
        }}
      />

      {/* ---------- Floating Close Button ---------- */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close profile"
        style={{
          position: "absolute",
          top: "18px",
          right: "22px",
          zIndex: 20,
          width: "40px",
          height: "40px",
          borderRadius: "50%",
          backgroundColor: "rgba(255, 255, 255, 0.96)",
          color: GREEN,
          border: "1px solid rgba(15, 23, 42, 0.08)",
          boxShadow: "0 4px 14px rgba(0, 0, 0, 0.16)",
          display: "grid",
          placeItems: "center",
          cursor: "pointer",
        }}
      >
        <X size={19} />
      </button>

      {/* ---------- Main Padded Container ---------- */}
      <div className="pm-wrapper">
        {/* ---------- Top Identity Card ---------- */}
        <div className="pm-header-card">
          <div style={{ position: "relative", flexShrink: 0 }}>
            {photo ? (
              <img
                src={photo}
                alt={fullName}
                style={{
                  width: "110px",
                  height: "110px",
                  borderRadius: "50%",
                  objectFit: "cover",
                  border: "4px solid #ffffff",
                  boxShadow: "0 6px 18px rgba(15, 23, 42, 0.14)",
                }}
              />
            ) : (
              <div
                style={{
                  width: "110px",
                  height: "110px",
                  borderRadius: "50%",
                  border: "4px solid #ffffff",
                  boxShadow: "0 6px 18px rgba(15, 23, 42, 0.14)",
                  backgroundColor: GREEN_SOFT,
                  color: GREEN,
                  display: "grid",
                  placeItems: "center",
                  fontSize: "34px",
                  fontWeight: 700,
                }}
              >
                {initials}
              </div>
            )}

            {editing && (
              <button
                type="button"
                aria-label="Change photo"
                onClick={() => fileRef.current?.click()}
                style={{
                  position: "absolute",
                  right: "2px",
                  bottom: "2px",
                  width: "34px",
                  height: "34px",
                  borderRadius: "50%",
                  backgroundColor: GREEN,
                  color: "#ffffff",
                  border: "2.5px solid #ffffff",
                  display: "grid",
                  placeItems: "center",
                  cursor: "pointer",
                }}
              >
                <Camera size={15} />
              </button>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                pickPhoto(e.target.files?.[0])
              }
            />
          </div>

          <div style={{ flex: 1, minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                gap: "10px",
                justifyContent: "inherit",
              }}
            >
              <h2
                style={{
                  margin: 0,
                  fontSize: "24px",
                  fontWeight: 700,
                  color: "#0f172a",
                }}
              >
                {fullName}
              </h2>
              {profile.role && (
                <span
                  style={{
                    padding: "3px 11px",
                    borderRadius: "999px",
                    backgroundColor: GREEN_SOFT,
                    color: GREEN,
                    fontSize: "11.5px",
                    fontWeight: 700,
                  }}
                >
                  {profile.role}
                </span>
              )}
            </div>

            <p
              style={{
                margin: "6px 0 0 0",
                fontSize: "14.5px",
                color: "#475569",
              }}
            >
              {[profile.designation, profile.department]
                .filter(Boolean)
                .join(" · ") || "Team Member"}
            </p>

            {editing && preview && (
              <button
                type="button"
                onClick={() => {
                  setPhotoFile(null);
                  setPreview("");
                }}
                style={{
                  marginTop: "8px",
                  background: "none",
                  border: "none",
                  padding: 0,
                  color: "#dc2626",
                  fontSize: "12.5px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Undo new photo
              </button>
            )}
          </div>

          {!editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "8px",
                padding: "11px 20px",
                borderRadius: "10px",
                border: "none",
                backgroundColor: GREEN,
                color: "#ffffff",
                fontSize: "14px",
                fontWeight: 600,
                cursor: "pointer",
                flexShrink: 0,
                boxShadow: "0 2px 8px rgba(18, 60, 51, 0.22)",
              }}
            >
              <Pencil size={15} />
              Edit Profile
            </button>
          )}
        </div>

        {/* ---------- Two-Column Content Grid ---------- */}
        <div className="pm-main-grid">
          {/* LEFT: Official Details */}
          <div className="pm-card">
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <ShieldCheck size={17} color={GREEN} />
              <span
                style={{
                  fontSize: "11.5px",
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  textTransform: "uppercase",
                  color: "#64748b",
                }}
              >
                Official Details
              </span>
            </div>
            <p
              style={{
                margin: "6px 0 0 0",
                fontSize: "12px",
                color: "#64748b",
              }}
            >
              Managed by HR/Admin. These cannot be edited.
            </p>

            <hr
              style={{
                border: "none",
                borderTop: "1px solid #e2e8f0",
                margin: "18px 0",
              }}
            />

            <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
              <InfoRow
                icon={<IdCard size={17} />}
                label="Employee ID"
                value={profile.employeeId}
              />
              <InfoRow
                icon={<ShieldCheck size={17} />}
                label="Role"
                value={profile.role}
              />
              <InfoRow
                icon={<Building2 size={17} />}
                label="Department"
                value={profile.department}
              />
              <InfoRow
                icon={<Briefcase size={17} />}
                label="Designation"
                value={profile.designation}
              />
              <InfoRow
                icon={<Mail size={17} />}
                label="Work Email"
                value={profile.email}
              />
            </div>
          </div>

          {/* RIGHT: Editable Personal Details */}
          <div className="pm-card">
            <div>
              <h3
                style={{
                  margin: 0,
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#0f172a",
                }}
              >
                Personal Details
              </h3>
              <p
                style={{
                  margin: "4px 0 0 0",
                  fontSize: "13.5px",
                  color: "#64748b",
                }}
              >
                {editing
                  ? "Update your details, then press Save Changes."
                  : "Your personal information."}
              </p>
            </div>

            <hr
              style={{
                border: "none",
                borderTop: "1px solid #e2e8f0",
                margin: "20px 0",
              }}
            />

            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#64748b",
                marginBottom: "14px",
              }}
            >
              Full Name
            </div>

            <div className="pm-two-cols">
              <Field
                label="First Name"
                required
                value={form.firstName}
                editing={editing}
                icon={<User size={15} />}
                onChange={(v: string) => setForm({ ...form, firstName: v })}
                placeholder="e.g. Riya"
              />
              <Field
                label="Last Name"
                required
                value={form.lastName}
                editing={editing}
                icon={<User size={15} />}
                onChange={(v: string) => setForm({ ...form, lastName: v })}
                placeholder="e.g. Sen"
              />
            </div>

            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#64748b",
                marginTop: "26px",
                marginBottom: "14px",
              }}
            >
              Contact Information
            </div>

            <div className="pm-two-cols">
              <Field
                label="Phone"
                value={form.phone}
                editing={editing}
                icon={<Phone size={15} />}
                onChange={(v: string) => setForm({ ...form, phone: v })}
                placeholder="+91 9876543210"
              />
            </div>

            <div
              style={{
                fontSize: "11.5px",
                fontWeight: 700,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: "#64748b",
                marginTop: "26px",
                marginBottom: "14px",
              }}
            >
              About Me
            </div>

            {editing ? (
              <div>
                <textarea
                  rows={4}
                  value={form.bio}
                  onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                    setForm({ ...form, bio: e.target.value.slice(0, 500) })
                  }
                  placeholder="Write something about yourself..."
                  style={{
                    width: "100%",
                    boxSizing: "border-box",
                    padding: "12px 14px",
                    borderRadius: "10px",
                    border: "1px solid #cbd5e1",
                    fontSize: "14px",
                    lineHeight: 1.6,
                    color: "#0f172a",
                    outline: "none",
                    resize: "vertical",
                  }}
                />
                <div
                  style={{
                    marginTop: "6px",
                    textAlign: "right",
                    fontSize: "12px",
                    color: "#64748b",
                  }}
                >
                  {form.bio.length}/500
                </div>
              </div>
            ) : (
              <div
                style={{
                  minHeight: "96px",
                  padding: "14px 16px",
                  borderRadius: "12px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  fontSize: "14px",
                  lineHeight: 1.6,
                  color: form.bio ? "#1e293b" : "#94a3b8",
                  whiteSpace: "pre-wrap",
                }}
              >
                {form.bio || "—"}
              </div>
            )}

            {editing && (
              <>
                <hr
                  style={{
                    border: "none",
                    borderTop: "1px solid #e2e8f0",
                    margin: "26px 0 20px 0",
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    justifyContent: "flex-end",
                    gap: "12px",
                  }}
                >
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={saving}
                    style={{
                      padding: "10px 20px",
                      borderRadius: "10px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: "#ffffff",
                      color: "#334155",
                      fontSize: "14px",
                      fontWeight: 600,
                      cursor: saving ? "not-allowed" : "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={() => void saveProfile()}
                    disabled={saving}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "8px",
                      padding: "10px 22px",
                      borderRadius: "10px",
                      border: "none",
                      backgroundColor: GREEN,
                      color: "#ffffff",
                      fontSize: "14px",
                      fontWeight: 600,
                      cursor: saving ? "not-allowed" : "pointer",
                      boxShadow: "0 2px 8px rgba(18, 60, 51, 0.22)",
                    }}
                  >
                    <Save size={15} />
                    {saving ? "Saving..." : "Save Changes"}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}