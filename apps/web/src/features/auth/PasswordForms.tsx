"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { changePassword, forgotPassword, resetPassword } from "@/shared/api/generated/dailyEnglish";
import { routes } from "@/shared/lib/routes";
import { AuthEmailField, AuthSubmit, PasswordField } from "./AuthControls";
import styles from "./Auth.module.css";

const unavailable = "Dịch vụ mật khẩu đang tạm gián đoạn. Vui lòng thử lại.";
const invalidLink = "Liên kết đặt lại mật khẩu không hợp lệ, đã hết hạn hoặc đã được sử dụng.";
const loginAfterUpdate = `${routes.login}?password=updated`;

export function ForgotPasswordForm({ returnTo }: { returnTo: string }) {
  const [error, setError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const login = returnTo === routes.app ? routes.login : `${routes.login}?returnTo=${encodeURIComponent(returnTo)}`;

  async function sendLink(form: FormData) {
    setError(undefined);
    try {
      const response = await forgotPassword({ email: String(form.get("email") ?? "").trim() }, { signal: AbortSignal.timeout(8000) });
      if (response.status === 202) setNotice(response.data.message);
      else setError(response.status === 400 || response.status === 503 ? response.data.message : unavailable);
    } catch {
      setError(unavailable);
    }
  }

  return <section className={styles.card} aria-labelledby="forgot-title">
    <h1 id="forgot-title">Quên mật khẩu</h1>
    <p className={styles.subtitle}>Nhập email dùng để đăng ký DailyEnglish.</p>
    {notice ? <p className={styles.notice} role="status">{notice}</p> : <form className={styles.form} action={sendLink}>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <AuthEmailField />
      <AuthSubmit>Gửi liên kết đặt lại</AuthSubmit>
    </form>}
    <p className={styles.switchLink}><Link href={login}>Về đăng nhập</Link></p>
  </section>;
}

function subscribeToHash(update: () => void) {
  window.addEventListener("hashchange", update);
  return () => window.removeEventListener("hashchange", update);
}

function readResetToken() {
  const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
  return token && /^[0-9a-f]{64}$/.test(token) ? token : null;
}

export function ResetPasswordForm() {
  const token = useSyncExternalStore(subscribeToHash, readResetToken, () => undefined);
  return <UpdatePasswordForm key={token ?? "reset"} mode="reset" token={token} />;
}

export function ChangePasswordForm() {
  return <UpdatePasswordForm mode="change" />;
}

function UpdatePasswordForm({ mode, token }: { mode: "reset" | "change"; token?: string | null }) {
  const [error, setError] = useState<string>();
  const [invalid, setInvalid] = useState(false);
  const isReset = mode === "reset";
  const heading = isReset ? "Đặt lại mật khẩu" : "Đổi mật khẩu";

  async function update(form: FormData) {
    const newPassword = String(form.get("newPassword") ?? "");
    if (newPassword !== form.get("confirmPassword")) {
      setError("Hai mật khẩu mới chưa khớp.");
      return;
    }
    if (isReset && !token) return;
    setError(undefined);
    try {
      const options = { signal: AbortSignal.timeout(8000) };
      const response = isReset
        ? await resetPassword({ token: token!, newPassword }, options)
        : await changePassword({ currentPassword: String(form.get("currentPassword") ?? ""), newPassword }, options);
      if (response.status === 204) window.location.replace(loginAfterUpdate);
      else if (response.status === 401) window.location.replace(`${routes.login}?returnTo=${encodeURIComponent(routes.changePassword)}`);
      else if (response.status === 400) {
        if (response.data.code === "invalid_reset_token") setInvalid(true);
        else setError(response.data.message || unavailable);
      } else setError(unavailable);
    } catch {
      setError(unavailable);
    }
  }

  return <section className={`${styles.card} ${isReset ? "" : styles.securityCard}`} aria-labelledby="password-title">
    <h1 id="password-title">{heading}</h1>
    <p className={styles.subtitle}>{isReset ? "Chọn mật khẩu mới từ 8 đến 128 ký tự." : "Sau khi đổi mật khẩu, hãy đăng nhập lại trên các thiết bị của bạn."}</p>
    {isReset && !token ? token === undefined ? <p role="status">Đang đọc liên kết đặt lại…</p> : <p className={styles.error} role="alert">{invalidLink}</p> :
      invalid ? <p className={styles.error} role="alert">{invalidLink}</p> : <form className={styles.form} action={update}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!isReset && <PasswordField register={false} name="currentPassword" label="Mật khẩu hiện tại" />}
        <PasswordField register name="newPassword" label="Mật khẩu mới" />
        <PasswordField register name="confirmPassword" label="Nhập lại mật khẩu mới" />
        <AuthSubmit>{heading}</AuthSubmit>
      </form>}
    <p className={styles.switchLink}>
      {isReset ? <Link href={routes.forgotPassword}>Yêu cầu liên kết mới</Link> : <Link href={routes.progress}>Về Tiến bộ</Link>}
    </p>
  </section>;
}
