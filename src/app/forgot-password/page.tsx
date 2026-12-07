"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { fetchWithAuth } from "../../../lib/fetchWithAuth";

import styles from "./forgot-password.module.css";

import { useRouter } from "next/navigation";

export default function ForgotPasswordPage() {
  const [identifier, setIdentifier] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const Router = useRouter();




  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim()) return toast.error("Enter your Employee ID or email.");

    setLoading(true);
    try {
      const res = await fetchWithAuth("/api/employees/forgot-password", {
        method: "POST",
        body: JSON.stringify({ identifier: identifier.trim() }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(result.message || "Request failed.");
      setSent(true);

      
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

   useEffect(() => {
    if (!sent) return;
    const t = setTimeout(() => Router.push("/login"), 5000);
    return () => clearTimeout(t); // cleanup if the user leaves earlier
  }, [sent, Router]);

  // return (
  //   <div className="auth-form" style={{ maxWidth: 420, margin: "80px auto",  }}>
  //     <h2 className="form-title">Forgot <span>Password</span></h2>

  //     {sent ? (
  //       <>
  //         <p className="form-subtitle">
  //           Your request has been sent. Please contact HR/Admin. They will give
  //           you a temporary password. Log in with it and you will be asked to
  //           set a new one.
  //         </p>
  //         <Link href="/login" className="auth-link">Back to Login</Link>
  //       </>
  //     ) : (
  //       <form onSubmit={handleSubmit}>
  //         <p className="form-subtitle"> 
  //           Enter your Email or Phone Number. HR/Admin will be notified.
  //         </p>
  //         <input
  //           className="auth-input"
  //           placeholder="Email or Phone Number"
  //           value={identifier}
  //           onChange={(e) => setIdentifier(e.target.value)}
  //           disabled={loading}
  //         />
     
  //         <button type="submit" className="auth-button" disabled={loading}>
  //           {loading ? "Sending..." : "Request Reset"}
  //         </button>
  //         <p className="auth-switch"><Link href="/login">Back to Login</Link></p>
  //       </form>
  //     )}
  //   </div>
  // );

return (
  <main className={styles.page}>
    <section className={styles.card}>
      <div className={styles.iconWrapper}>
        <svg
          viewBox="0 0 24 24"
          width="34"
          height="34"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="11" width="18" height="10" rx="2" />
          <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          <path d="M12 15v2" />
        </svg>
      </div>

      <div className={styles.heading}>
        <h1>
          Forgot <span>Password?</span>
        </h1>
        <p>
          Enter your registered email or phone
          number and we'll help you recover your account.
        </p>
      </div>

      {sent ? (
        <div className={styles.successBox}>
          <div className={styles.successIcon}>✓</div>

          <h2>Request Submitted!</h2>

          <p>
            Your password reset request has been sent successfully.
            Please contact HR/Admin for your temporary password.
          </p>

          <p className={styles.redirectText}>
            Redirecting to login in a few seconds...
          </p>

          <Link href="/login" className={styles.primaryButton}>
            Back to Login
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={styles.form}>
          <div className={styles.fieldGroup}>
            <label htmlFor="identifier">
              Registered Email or Phone Number
            </label>

            <input
              id="identifier"
              type="text"
              className={styles.input}
              placeholder="Enter your email or phone number"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              disabled={loading}
              autoComplete="username"
              required
            />

            <small>
              Use the email address or phone number associated with your
              employee account.
            </small>
          </div>

          <button
            type="submit"
            className={styles.primaryButton}
            disabled={loading}
          >
            {loading ? "Submitting Request..." : "Request Password Reset"}
          </button>

          <div className={styles.backLink}>
            <Link href="/login">
              <span>←</span> Back to Login
            </Link>
          </div>
        </form>
      )}

      <div className={styles.footer}>
        <span>© {new Date().getFullYear()} Pavion CRM</span>
        <span>Secure Account Recovery</span>
      </div>
    </section>
  </main>
);
}