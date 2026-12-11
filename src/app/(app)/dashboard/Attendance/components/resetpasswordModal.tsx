// "use client";

// import React, { useEffect } from "react";
// import { createPortal } from "react-dom";
// import Link from "next/link";
// import { Building2, Clock, KeyRound, Phone, X } from "lucide-react";

// export interface ResetRequestItem {
//   _id: string;
//   firstName: string;
//   lastName: string;
//   employeeId: string;
//   department?: string;
//   phone?: string;
//   resetRequestedAt?: string;
// }

// interface PasswordResetModalProps {
//   open?: boolean;
//   onClose: () => void;
//   items: ResetRequestItem[];
//   resetHref?: (item: ResetRequestItem) => string;
//   initialsOf?: (item: ResetRequestItem) => string;
// }

// const GREEN = "#123c33";
// const GREEN_HOVER = "#0c2b25";
// const GREEN_SOFT = "#e6efec";

// const defaultInitialsOf = (r: ResetRequestItem) =>
//   `${r.firstName?.[0] ?? ""}${r.lastName?.[0] ?? ""}`.toUpperCase() || "?";

// const defaultResetHref = (r: ResetRequestItem) =>
//   `/dashboard/Team?reset=${encodeURIComponent(r.employeeId)}&t=${Date.now()}`;

// export default function PasswordResetModal({
//   open = true,
//   onClose,
//   items,
//   resetHref = defaultResetHref,
//   initialsOf = defaultInitialsOf,
// }: PasswordResetModalProps) {
//   useEffect(() => {
//     if (!open) return;

//     const prevOverflow = document.body.style.overflow;
//     document.body.style.overflow = "hidden";

//     const handleKeyDown = (e: KeyboardEvent) => {
//       if (e.key === "Escape") onClose();
//     };
//     window.addEventListener("keydown", handleKeyDown);

//     return () => {
//       document.body.style.overflow = prevOverflow;
//       window.removeEventListener("keydown", handleKeyDown);
//     };
//   }, [open, onClose]);

//   if (!open || typeof document === "undefined" || !items?.length) return null;

//   return createPortal(
//     <div
//       role="dialog"
//       aria-modal="true"
//       aria-labelledby="pw-reset-modal-title"
//       onClick={onClose}
//       style={{
//         position: "fixed",
//         inset: 0,
//         zIndex: 9999,
//         display: "flex",
//         alignItems: "center",
//         justifyContent: "center",
//         padding: "20px",
//         backgroundColor: "rgba(236, 13, 162, 0.55)",
//         backdropFilter: "blur(4px)",
//         boxSizing: "border-box",
//       }}
//     >
//       <div
//         onClick={(e) => e.stopPropagation()}
//         style={{
//           width: "100%",
//           maxWidth: "490px",
//           maxHeight: "calc(100vh - 40px)",
//           backgroundColor: "#ffffff",
//           borderRadius: "18px",
//           overflow: "hidden",
//           display: "flex",
//           flexDirection: "column",
//           boxShadow: "0 24px 60px rgba(15, 23, 42, 0.28)",
//           border: "1px solid rgba(255, 255, 255, 0.15)",
//           boxSizing: "border-box",
//         }}
//       >
//         {/* Header */}
//         <div
//           style={{
//             position: "relative",
//             flexShrink: 0,
//             padding: "22px 58px 22px 24px",
//             color: "#ffffff",
//             display: "flex",
//             alignItems: "center",
//             gap: "16px",
//             background: `linear-gradient(120deg, ${GREEN} 0%, #1f6b5a 100%)`,
//           }}
//         >
//           <div
//             style={{
//               width: "46px",
//               height: "46px",
//               borderRadius: "12px",
//               backgroundColor: "rgba(255, 255, 255, 0.16)",
//               display: "grid",
//               placeItems: "center",
//               flexShrink: 0,
//             }}
//           >
//             <KeyRound size={22} color="#ffffff" />
//           </div>

//           <div style={{ minWidth: 0 }}>
//             <h2
//               id="pw-reset-modal-title"
//               style={{
//                 margin: 0,
//                 fontSize: "17.5px",
//                 fontWeight: 700,
//                 color: "#ffffff",
//                 lineHeight: 1.3,
//               }}
//             >
//               {items.length > 1
//                 ? `${items.length} new password reset requests`
//                 : "New password reset request"}
//             </h2>
//             <p
//               style={{
//                 margin: "4px 0 0 0",
//                 fontSize: "13px",
//                 color: "rgba(255, 255, 255, 0.85)",
//                 lineHeight: 1.4,
//               }}
//             >
//               Someone needs your help to get back into their account.
//             </p>
//           </div>

//           <button
//             type="button"
//             onClick={onClose}
//             aria-label="Close modal"
//             onMouseEnter={(e) => {
//               e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.28)";
//             }}
//             onMouseLeave={(e) => {
//               e.currentTarget.style.backgroundColor = "rgba(255, 255, 255, 0.14)";
//             }}
//             style={{
//               position: "absolute",
//               top: "18px",
//               right: "18px",
//               width: "34px",
//               height: "34px",
//               borderRadius: "50%",
//               border: "none",
//               backgroundColor: "rgba(255, 255, 255, 0.14)",
//               color: "#ffffff",
//               display: "grid",
//               placeItems: "center",
//               cursor: "pointer",
//               transition: "background-color 150ms ease",
//             }}
//           >
//             <X size={18} />
//           </button>
//         </div>

//         {/* Requests List */}
//         <div
//           style={{
//             flex: 1,
//             minHeight: 0,
//             overflowY: "auto",
//             backgroundColor: "#ffffff",
//           }}
//         >
//           {items.map((r, idx) => (
//             <div
//               key={r._id}
//               style={{
//                 borderTop: idx > 0 ? "1px solid #e2e8f0" : "none",
//                 padding: "20px 24px",
//                 display: "flex",
//                 gap: "16px",
//                 alignItems: "flex-start",
//               }}
//             >
//               {/* Avatar */}
//               <div
//                 style={{
//                   width: "46px",
//                   height: "46px",
//                   borderRadius: "50%",
//                   backgroundColor: GREEN_SOFT,
//                   color: GREEN,
//                   fontWeight: 700,
//                   fontSize: "15px",
//                   display: "grid",
//                   placeItems: "center",
//                   flexShrink: 0,
//                 }}
//               >
//                 {initialsOf(r)}
//               </div>

//               {/* Employee Info */}
//               <div style={{ flex: 1, minWidth: 0 }}>
//                 <div
//                   style={{
//                     fontSize: "15.5px",
//                     fontWeight: 700,
//                     color: "#0f172a",
//                     lineHeight: 1.3,
//                   }}
//                 >
//                   {r.firstName} {r.lastName}
//                 </div>

//                 <span
//                   style={{
//                     display: "inline-block",
//                     marginTop: "6px",
//                     padding: "3px 10px",
//                     borderRadius: "999px",
//                     backgroundColor: GREEN_SOFT,
//                     color: GREEN,
//                     fontSize: "11.5px",
//                     fontWeight: 700,
//                   }}
//                 >
//                   {r.employeeId}
//                 </span>

//                 <div
//                   style={{
//                     marginTop: "12px",
//                     display: "flex",
//                     flexDirection: "column",
//                     gap: "6px",
//                     color: "#64748b",
//                     fontSize: "13px",
//                   }}
//                 >
//                   <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
//                     <Building2 size={14} style={{ flexShrink: 0 }} />
//                     <span>{r.department || "—"}</span>
//                   </div>

//                   {r.phone && (
//                     <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
//                       <Phone size={14} style={{ flexShrink: 0 }} />
//                       <span>{r.phone}</span>
//                     </div>
//                   )}

//                   <div
//                     style={{
//                       display: "flex",
//                       alignItems: "center",
//                       gap: "8px",
//                       fontSize: "12px",
//                     }}
//                   >
//                     <Clock size={13} style={{ flexShrink: 0 }} />
//                     <span>
//                       {r.resetRequestedAt
//                         ? new Date(r.resetRequestedAt).toLocaleString()
//                         : "Just now"}
//                     </span>
//                   </div>
//                 </div>
//               </div>

//               {/* Reset Action */}
//               <Link
//                 href={resetHref(r)}
//                 onClick={onClose}
//                 onMouseEnter={(e) => {
//                   e.currentTarget.style.backgroundColor = GREEN_HOVER;
//                 }}
//                 onMouseLeave={(e) => {
//                   e.currentTarget.style.backgroundColor = GREEN;
//                 }}
//                 style={{
//                   flexShrink: 0,
//                   padding: "9px 16px",
//                   borderRadius: "9px",
//                   backgroundColor: GREEN,
//                   color: "#ffffff",
//                   fontSize: "13px",
//                   fontWeight: 600,
//                   textDecoration: "none",
//                   boxShadow: "0 2px 6px rgba(18, 60, 51, 0.2)",
//                   transition: "background-color 150ms ease",
//                 }}
//               >
//                 Reset now
//               </Link>
//             </div>
//           ))}
//         </div>

//         {/* Footer */}
//         <div
//           style={{
//             flexShrink: 0,
//             padding: "16px 24px",
//             backgroundColor: "#f8fafc",
//             borderTop: "1px solid #e2e8f0",
//             display: "flex",
//             justifyContent: "flex-end",
//           }}
//         >
//           <button
//             type="button"
//             onClick={onClose}
//             onMouseEnter={(e) => {
//               e.currentTarget.style.backgroundColor = "#f1f5f9";
//             }}
//             onMouseLeave={(e) => {
//               e.currentTarget.style.backgroundColor = "#ffffff";
//             }}
//             style={{
//               padding: "9px 20px",
//               borderRadius: "9px",
//               border: "1px solid #cbd5e1",
//               backgroundColor: "#ffffff",
//               color: "#334155",
//               fontSize: "13.5px",
//               fontWeight: 600,
//               cursor: "pointer",
//               transition: "background-color 150ms ease",
//             }}
//           >
//             Dismiss
//           </button>
//         </div>
//       </div>
//     </div>,
//     document.body
//   );
// }



"use client";

import React, { useEffect } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import {
  Building2,
  Clock,
  KeyRound,
  Phone,
  X,
  ArrowUpRight,
  ShieldCheck,
} from "lucide-react";

export interface ResetRequestItem {
  _id: string;
  firstName: string;
  lastName: string;
  employeeId: string;
  department?: string;
  phone?: string;
  resetRequestedAt?: string;
}

interface PasswordResetModalProps {
  open?: boolean;
  onClose: () => void;
  items: ResetRequestItem[];
  resetHref?: (item: ResetRequestItem) => string;
  initialsOf?: (item: ResetRequestItem) => string;
}

interface PasswordResetModalProps {
  open?: boolean;
  onClose: () => void;
  items: ResetRequestItem[];
  error?: string;
  resetHref?: (item: ResetRequestItem) => string;
  initialsOf?: (item: ResetRequestItem) => string;
}

const GREEN = "#123c33";
const GREEN_HOVER = "#0c2b25";
const GREEN_SOFT = "#e8f1ed";

const defaultInitialsOf = (r: ResetRequestItem) =>
  `${r.firstName?.[0] ?? ""}${r.lastName?.[0] ?? ""}`
    .toUpperCase() || "?";

const defaultResetHref = (r: ResetRequestItem) =>
  `/dashboard/Team?reset=${encodeURIComponent(r.employeeId)}&t=${Date.now()}`;

export default function PasswordResetModal({
  open = true,
  onClose,
  items,
  error="",
  resetHref = defaultResetHref,
  initialsOf = defaultInitialsOf,
}: PasswordResetModalProps) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  if (
    !open ||
    typeof document === "undefined" ||
    !items?.length
  ) {
    return null;
  }

  return createPortal(
    <>
      <style>{`
        .reset-modal-overlay {
          position: fixed;
          inset: 0;
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          background: rgba(15, 23, 42, 0.58);
          backdrop-filter: blur(7px);
          -webkit-backdrop-filter: blur(7px);
          box-sizing: border-box;
          animation: resetFadeIn 180ms ease;
        }

        .reset-modal {
          width: 100%;
          max-width: 560px;
          max-height: min(760px, calc(100vh - 48px));
          display: flex;
          flex-direction: column;
          overflow: hidden;
          background: #ffffff;
          border: 1px solid rgba(226, 232, 240, 0.9);
          border-radius: 20px;
          box-shadow: 0 25px 80px rgba(15, 23, 42, 0.28);
          animation: resetSlideIn 220ms ease;
        }

        .reset-modal-header {
          position: relative;
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 24px 64px 24px 26px;
          flex-shrink: 0;
          color: #ffffff;
          background: linear-gradient(125deg, #123c33 0%, #1c6654 100%);
        }

        .reset-header-icon {
          width: 48px;
          height: 48px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 14px;
          color: #ffffff;
          background: rgba(255,255,255,0.14);
          border: 1px solid rgba(255,255,255,0.14);
        }

        .reset-header-title {
          margin: 0;
          font-size: 18px;
          font-weight: 750;
          line-height: 1.35;
          letter-spacing: -0.3px;
          color: #ffffff;
        }

        .reset-header-subtitle {
          margin: 5px 0 0;
          font-size: 13px;
          line-height: 1.5;
          color: rgba(255,255,255,0.78);
        }

        .reset-close {
          position: absolute;
          top: 19px;
          right: 20px;
          width: 36px;
          height: 36px;
          display: grid;
          place-items: center;
          border: 1px solid rgba(255,255,255,0.16);
          border-radius: 10px;
          background: rgba(255,255,255,0.12);
          color: #ffffff;
          cursor: pointer;
          transition: background 150ms ease;
        }

        .reset-close:hover {
          background: rgba(255,255,255,0.24);
        }

        .reset-modal-summary {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 15px 26px;
          background: #f8fafc;
          border-bottom: 1px solid #e8edf2;
          flex-shrink: 0;
        }

        .reset-summary-label {
          font-size: 12px;
          font-weight: 650;
          color: #64748b;
        }

        .reset-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 27px;
          height: 25px;
          padding: 0 8px;
          border-radius: 20px;
          background: ${GREEN_SOFT};
          color: ${GREEN};
          font-size: 12px;
          font-weight: 750;
        }



        .reset-request-list {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 18px 22px;
          display: flex;
          flex-direction: column;
          gap: 12px;
          background: #ffffff;
        }

        .reset-request-card {
          display: flex;
          align-items: flex-start;
          gap: 15px;
          padding: 18px;
          border: 1px solid #e8edf2;
          border-radius: 14px;
          background: #ffffff;
          transition: border-color 160ms ease, box-shadow 160ms ease,
            background 160ms ease;
        }

        .reset-request-card:hover {
          border-color: #c8d9d1;
          background: #fcfefd;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.045);
        }

        .reset-avatar {
          width: 46px;
          height: 46px;
          display: grid;
          place-items: center;
          flex-shrink: 0;
          border-radius: 13px;
          background: ${GREEN_SOFT};
          color: ${GREEN};
          font-size: 15px;
          font-weight: 750;
          letter-spacing: 0.3px;
        }

        .reset-employee-info {
          flex: 1;
          min-width: 0;
        }

        .reset-employee-name {
          margin: 0;
          color: #172033;
          font-size: 15px;
          font-weight: 750;
          line-height: 1.4;
          overflow-wrap: anywhere;
        }

        .reset-employee-id {
          display: inline-flex;
          align-items: center;
          margin-top: 7px;
          padding: 4px 9px;
          border-radius: 6px;
          background: #f0f5f2;
          color: ${GREEN};
          font-size: 11px;
          font-weight: 750;
          letter-spacing: 0.3px;
        }

        .reset-employee-meta {
          display: grid;
          gap: 9px;
          margin-top: 14px;
        }

        .reset-meta-row {
          display: flex;
          align-items: center;
          gap: 9px;
          min-width: 0;
          color: #64748b;
          font-size: 12.5px;
          line-height: 1.45;
        }

        .reset-meta-row svg {
          flex-shrink: 0;
          color: #84938d;
        }

        .reset-meta-row span {
          overflow-wrap: anywhere;
        }

        .reset-action {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          flex-shrink: 0;
          margin-top: 2px;
          padding: 10px 13px;
          border-radius: 9px;
          background: ${GREEN};
          color: #ffffff;
          font-size: 12px;
          font-weight: 650;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 2px 5px rgba(18,60,51,0.13);
          transition: background 150ms ease, transform 150ms ease;
        }

        .reset-action:hover {
          background: ${GREEN_HOVER};
          transform: translateY(-1px);
        }

        .reset-modal-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 16px 26px;
          flex-shrink: 0;
          background: #f8fafc;
          border-top: 1px solid #e8edf2;
        }

        .reset-footer-note {
          display: flex;
          align-items: center;
          gap: 7px;
          color: #84908d;
          font-size: 11.5px;
        }

        .reset-dismiss {
          padding: 9px 19px;
          border: 1px solid #d7e0e7;
          border-radius: 9px;
          background: #ffffff;
          color: #334155;
          font-size: 12.5px;
          font-weight: 650;
          cursor: pointer;
          transition: background 150ms ease, border-color 150ms ease;
        }

        .reset-dismiss:hover {
          background: #f1f5f9;
          border-color: #b9c7d2;
        }

        @keyframes resetFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes resetSlideIn {
          from { opacity: 0; transform: translateY(12px) scale(0.985); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        @media (max-width: 560px) {
          .reset-modal-overlay {
            padding: 12px;
            align-items: center;
          }

          .reset-modal {
            max-height: calc(100vh - 24px);
            border-radius: 16px;
          }

          .reset-modal-header {
            padding: 19px 54px 19px 18px;
            gap: 12px;
          }

          .reset-header-icon {
            width: 42px;
            height: 42px;
          }

          .reset-header-title {
            font-size: 16px;
          }

          .reset-header-subtitle {
            font-size: 12px;
          }

          .reset-close {
            top: 15px;
            right: 14px;
          }

          .reset-modal-summary {
            padding: 12px 18px;
          }

          .reset-request-list {
            padding: 13px;
            gap: 10px;
          }

          .reset-request-card {
            padding: 14px;
            gap: 11px;
            flex-wrap: wrap;
          }

          .reset-avatar {
            width: 42px;
            height: 42px;
          }

          .reset-employee-info {
            flex-basis: calc(100% - 58px);
          }

          .reset-action {
            margin-left: 53px;
            margin-top: 0;
            padding: 9px 13px;
          }

          .reset-modal-footer {
            padding: 13px 17px;
          }

          .reset-footer-note {
            font-size: 10px;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .reset-modal-overlay,
          .reset-modal {
            animation: none;
          }

          .reset-action,
          .reset-request-card,
          .reset-dismiss {
            transition: none;
          }
        }
      `}</style>

      <div
        className="reset-modal-overlay"
        role="presentation"
        onMouseDown={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div
          className="reset-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pw-reset-modal-title"
        >
          {/* Header */}
          <header className="reset-modal-header">
            <div className="reset-header-icon">
              <KeyRound size={23} />
            </div>

            <div style={{ minWidth: 0 }}>
              <h2
                id="pw-reset-modal-title"
                className="reset-header-title"
              >
                {items.length > 1
                  ? `${items.length} Password Reset Requests`
                  : "Password Reset Request"}
              </h2>

              <p className="reset-header-subtitle">
                Review employee requests and help restore account access.
              </p>
            </div>

            <button
              type="button"
              className="reset-close"
              onClick={onClose}
              aria-label="Close modal"
            >
              <X size={19} />
            </button>
          </header>

          {/* Summary */}
          <div className="reset-modal-summary">
            <span className="reset-summary-label">
              Pending password reset requests
            </span>

            <span className="reset-count">
              {items.length}
            </span>
          </div>

 {error && (
  <div
    style={{
      margin: "16px 22px 0",
      padding: "12px 14px",
      border: "1px solid #fecaca",
      borderRadius: "10px",
      background: "#fef2f2",
      color: "#b91c1c",
      fontSize: "13px",
    }}
  >
    {error}
  </div>
)}

          {/* Request list */}
          <div className="reset-request-list">
            {items.map((r) => (
              <article
                key={r._id}
                className="reset-request-card"
              >
                {/* Avatar */}
                <div className="reset-avatar">
                  {initialsOf(r)}
                </div>

                {/* Employee details */}
                <div className="reset-employee-info">
                  <h3 className="reset-employee-name">
                    {r.firstName} {r.lastName}
                  </h3>

                  <span className="reset-employee-id">
                    {r.employeeId}
                  </span>

                  <div className="reset-employee-meta">
                    <div className="reset-meta-row">
                      <Building2 size={15} />
                      <span>{r.department || "Department not assigned"}</span>
                    </div>

                    {r.phone && (
                      <div className="reset-meta-row">
                        <Phone size={15} />
                        <span>{r.phone}</span>
                      </div>
                    )}

                    <div className="reset-meta-row">
                      <Clock size={14} />
                      <span>
                        {r.resetRequestedAt
                          ? new Date(r.resetRequestedAt).toLocaleString()
                          : "Just now"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Action */}
                <Link
                  href={resetHref(r)}
                  onClick={onClose}
                  className="reset-action"
                >
                  Reset now
                  <ArrowUpRight size={14} />
                </Link>
              </article>
            ))}
          </div>

          {/* Footer */}
          <footer className="reset-modal-footer">
            <div className="reset-footer-note">
              <ShieldCheck size={15} />
              Authorized account management
            </div>

            <button
              type="button"
              className="reset-dismiss"
              onClick={onClose}
            >
              Dismiss
            </button>
          </footer>
        </div>
      </div>
    </>,
    document.body
  );
}
