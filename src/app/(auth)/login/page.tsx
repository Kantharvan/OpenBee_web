"use client";
import { homePath, workshopOnly } from "@/lib/catalog";

import {ReturnCard} from "@/components/workshop-extras";
import {updateUserProfile} from "@/lib/api/users";
import { InfoLinks } from "@/components/ui/info-links";
import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { studioReturnPath } from "@/lib/booking/return-path";
import { GoogleLogin } from "@react-oauth/google";
import { useFeatures } from "@/context/FeatureContext";
import { AuthShell } from "@/components/auth/auth-shell";
import { t } from "@/styles/tokens";
import { sendOTP, googleAuth } from "@/lib/api/auth";
import { useAuth } from "@/context/AuthContext";

function rememberWorkshop(path:string){
  try{sessionStorage.setItem("openbee.join."+path.split("/")[2],String(Date.now()+600000))}catch{}
}
function LoginContent() {
  const next = studioReturnPath(useSearchParams().get("next"));
  const workshop = next?.startsWith("/workshops/") ? next.split("?")[0] : undefined;
  const feedback = workshop && next?.endsWith("?feedback=1");
  const googleContainer = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(280);
  useEffect(() => {
    if (!workshop || !googleContainer.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width) setWidth(Math.floor(entry.contentRect.width));
    });
    observer.observe(googleContainer.current);
    return () => observer.disconnect();
  }, [workshop]);
  const [phone, setPhone] = useState("");
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const router = useRouter();
  const { setUser } = useAuth();
  const { otpLogin, resolved } = useFeatures();
  const isReady = otpLogin && /^[6-9]\d{9}$/.test(phone);
  // Google Sign-In is origin-restricted; Vercel preview URLs aren't whitelisted in Google Cloud Console.
  const showGoogle =
    !!process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID &&
    process.env.NEXT_PUBLIC_VERCEL_ENV !== "preview";

  async function handleSendOTP(e: React.FormEvent) {
    e.preventDefault();
    if (!isReady || isSending) return;
    setIsSending(true);
    setOtpError(null);
    try {
      await sendOTP(phone);
      sessionStorage.setItem("openbee.pendingPhone", phone);
      router.push(
        `/verify-otp${next ? `?next=${encodeURIComponent(next)}` : ""}`,
      );
    } catch (err) {
      setOtpError(
        err instanceof Error
          ? err.message
          : "Failed to send OTP. Please try again.",
      );
      setIsSending(false);
    }
  }

  async function handleGoogleSuccess(credentialResponse: {
    credential?: string;
  }) {
    if (!credentialResponse.credential) {
      setGoogleError("Google sign-in failed. Please try again.");
      return;
    }
    setGoogleError(null);
    try {
      const { user, isNewUser } = await googleAuth(
        credentialResponse.credential,
      );
      if (!feedback && next?.startsWith("/workshops/")) {
        rememberWorkshop(next);
        const name=user.name?.trim();
        if(!user.role && name && name!=="User" && name.length<=100){
          try{
            const profile=await updateUserProfile(user.id,{role:"student",name});
            if(profile.id===user.id && profile.role==="student"){
              setUser(profile);
              router.replace(next);
              return;
            }
          }catch{ /* Manual onboarding remains available. */ }
        }
      }
      setUser(user);
      if (isNewUser || !user.role) {
        router.push(
          `/onboarding${next ? `?next=${encodeURIComponent(next)}` : ""}`,
        );
      } else if (next && (workshopOnly || user.role !== "studio_owner" || next.startsWith("/workshops/"))) {
        router.push(next);
      } else if (user.role === "student") {
        router.push(homePath);
      } else if (user.role === "admin") {
        router.push("/dashboard/admin");
      } else {
        router.push(workshopOnly ? homePath : "/dashboard");
      }
    } catch (err) {
      setGoogleError(
        err instanceof Error ? err.message : "Google sign-in failed.",
      );
    }
  }

  return (
    <AuthShell
      workshop={workshop}
      title={feedback ? "Workshop feedback" : next?.startsWith("/workshops/") ? "Join the workshop" : workshopOnly ? "Sign in to OpenBee" : "A space is waiting for you"}
      description={
        feedback ? "Sign in with the account you used to check in. You’ll return directly to feedback." :
        next?.startsWith("/workshops/") ? "Sign in to review your registration." : next?.startsWith("/studios/")
          ? "Sign in to continue your booking. Your selected time will be checked again."
          : workshopOnly ? "Find workshops and open your passes." : "Sign in to book spaces and manage your sessions."
      }
    >
      {!feedback&&next?.startsWith("/workshops/")&&<ReturnCard path={next}/>}
      {otpLogin && (
      <form onSubmit={handleSendOTP} className="flex flex-col gap-4 text-left">
        <div
          className={`flex items-center gap-2 ${t.input} border ${t.borderInput} rounded-xl px-4 h-12 focus-within:border-brand transition-colors`}
        >
          <span className={`${t.textSecondary} text-sm font-medium shrink-0`}>
            +91
          </span>
          <div className="w-px h-5 bg-border-input" />
          <input
            aria-label="Phone number"
            autoComplete="tel-national"
            inputMode="numeric"
            disabled={isSending}
            type="tel"
            placeholder="Enter your phone number"
            value={phone}
            onChange={(e) =>
              setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
            className={`min-w-0 flex-1 bg-transparent ${t.textPrimary} placeholder:text-text-muted text-sm outline-none`}
          />
        </div>
        <p className={`${t.textSecondary} text-sm`}>
          {phone.length === 10 && !isReady ? "Enter a valid Indian mobile number." : "We’ll text you a sign-in code. Already use Google? Continue with Google to keep your account."}
        </p>
        {otpError && (
          <p className="text-red-400 text-sm text-center">{otpError}</p>
        )}
        <button
          type="submit"
          disabled={!isReady || isSending}
          className={`w-full h-12 ${t.btnPrimary}`}
        >
          {isSending ? "Sending…" : "Send OTP"}
        </button>
      </form>
      )}
      {!showGoogle && resolved && !otpLogin && (
        <p role="status">Sign-in is unavailable here. Please try again on the main OpenBee site.</p>
      )}

      {/* Divider + Google — hidden on Vercel preview (unregistered origin) */}
      {showGoogle && (
        <>
          {otpLogin && <div className="flex items-center gap-3 my-5">
            <div className={t.dividerLine} />
            <span className={`${t.textMuted} text-xs`}>OR</span>
            <div className={t.dividerLine} />
          </div>}
          {googleError && (
            <p className="text-red-400 text-sm text-center mb-3">
              {googleError}
            </p>
          )}
          <div ref={googleContainer} className="google-signin">
            <GoogleLogin
              key={workshop ? width : "default"}
              onSuccess={handleGoogleSuccess}
              onError={() =>
                setGoogleError("Google sign-in was cancelled or failed.")
              }
              // The GIS API supports outline_dark; this wrapper’s theme union predates it.
              theme={"outline_dark" as "filled_black"}
              shape="pill"
              size="large"
              text="continue_with"
              width={workshop ? width : 280}
            />
          </div>
        </>
      )}
      {!workshop && <>
      <Link href={next && !next.startsWith("/dashboard") ? next : homePath} className="back-link mt-6">
        ← {next?.startsWith("/studios/") ? "Back to your studio" : next ? "Go back" : workshopOnly ? "Browse workshops" : "Explore studios first"}
      </Link>
      <InfoLinks />
      </>}
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginContent />
    </Suspense>
  );
}
