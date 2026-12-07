import Link from "next/link";
import type { ReactNode } from "react";

import { startGoogleSignIn } from "@/features/auth/actions";
import { backendAuthEnabled, googleAuthEnabled, mockAuthEnabled } from "@/shared/auth/config";
import { routes } from "@/shared/lib/routes";

import styles from "./Auth.module.css";
import { AuthSubmit } from "./AuthControls";

export type AuthScreenProps = {
  returnTo: string;
  error?: string;
};

type AuthFormProps = AuthScreenProps & {
  title: string;
  subtitle: string;
  action: (formData: FormData) => Promise<void>;
  submitLabel: string;
  googleLabel: string;
  alternatePath: string;
  alternatePrompt: string;
  alternateLabel: string;
  children: ReactNode;
};

const errorMessages: Record<string, string> = {
  invalid: "Vui lòng nhập email và mật khẩu có ít nhất 8 ký tự.",
  invalid_registration: "Nhập tên tối đa 60 ký tự, email hợp lệ và mật khẩu từ 8 đến 128 ký tự.",
  invalid_credentials: "Email hoặc mật khẩu không đúng, hoặc tài khoản tạm bị khóa.",
  email_taken: "Email đã được đăng ký.",
  auth_forbidden: "Yêu cầu đăng nhập bị từ chối.",
  backend_unavailable: "Dịch vụ đăng nhập đang tạm gián đoạn. Vui lòng thử lại.",
  email_unavailable: "Đăng nhập bằng email hiện chỉ có ở bản thử nghiệm local.",
  google_unavailable: "Google chưa được cấu hình ở môi trường này.",
};

export function AuthEmailField() {
  return (
    <label className={styles.field}>
      <span>Email</span>
      <input className={styles.input} autoComplete="email" name="email" placeholder="ban@example.com" required type="email" />
    </label>
  );
}

export function AuthForm({
  returnTo, error, title, subtitle, action, submitLabel, googleLabel,
  alternatePath, alternatePrompt, alternateLabel, children,
}: AuthFormProps) {
  const alternateHref = returnTo === routes.app
    ? alternatePath
    : `${alternatePath}?returnTo=${encodeURIComponent(returnTo)}`;
  const emailEnabled = backendAuthEnabled || mockAuthEnabled;

  return (
    <section className={styles.card} aria-labelledby="auth-title">
      <h1 id="auth-title">{title}</h1>
      <p className={styles.subtitle}>{subtitle}</p>
      {error && (
        <p className={styles.error} role="alert">
          {Object.hasOwn(errorMessages, error) ? errorMessages[error] : "Không thể đăng nhập bằng Google. Vui lòng thử lại."}
        </p>
      )}
      {emailEnabled && <form action={action} className={styles.form} aria-labelledby="auth-title">
        <input name="returnTo" type="hidden" value={returnTo} />
        {children}
        <AuthSubmit>{submitLabel}</AuthSubmit>
      </form>}
      {emailEnabled && <p className={styles.separator}>hoặc</p>}
      <form action={startGoogleSignIn} className={styles.form} aria-label={googleLabel}>
        <input name="returnTo" type="hidden" value={returnTo} />
        <AuthSubmit secondary disabled={!googleAuthEnabled && !mockAuthEnabled}>{googleLabel}</AuthSubmit>
      </form>
      {!googleAuthEnabled && <p className={styles.googleHint}>{mockAuthEnabled ? "Google mẫu · thử trên local" : "Google chưa được kết nối ở môi trường này."}</p>}
      <p className={styles.switchLink}>
        {alternatePrompt}{" "}
        <Link href={alternateHref}>{alternateLabel}</Link>
      </p>
    </section>
  );
}
