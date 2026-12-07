"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { fetchWithAuth } from "../../../lib/fetchWithAuth"; // adjust the path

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

  return (
    <div className="auth-form" style={{ maxWidth: 420, margin: "80px auto" }}>
      <h2 className="form-title">Forgot <span>Password</span></h2>

      {sent ? (
        <>
          <p className="form-subtitle">
            Your request has been sent. Please contact HR/Admin. They will give
            you a temporary password. Log in with it and you will be asked to
            set a new one.
          </p>
          <Link href="/login" className="auth-link">Back to Login</Link>
        </>
      ) : (
        <form onSubmit={handleSubmit}>
          <p className="form-subtitle"> 
            Enter your Email or Phone Number. HR/Admin will be notified.
          </p>
          <input
            className="auth-input"
            placeholder="Email or Phone Number"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            disabled={loading}
          />
          <button type="submit" className="auth-button" disabled={loading}>
            {loading ? "Sending..." : "Request Reset"}
          </button>
          <p className="auth-switch"><Link href="/login">Back to Login</Link></p>
        </form>
      )}
    </div>
  );
}