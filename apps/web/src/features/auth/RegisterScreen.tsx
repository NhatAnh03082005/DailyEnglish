import { routes } from "@/shared/lib/routes";

import { registerAction } from "./actions";
import styles from "./Auth.module.css";
import { AuthEmailField, PasswordField } from "./AuthControls";
import { AuthForm, type AuthScreenProps } from "./AuthForm";

export function RegisterScreen(props: AuthScreenProps) {
  return (
    <AuthForm
      {...props}
      title="Đăng ký"
      subtitle="Bắt đầu học cùng DailyEnglish."
      action={registerAction}
      submitLabel="Tạo tài khoản"
      googleLabel="Đăng ký bằng Google"
      alternatePath={routes.login}
      alternatePrompt="Đã có tài khoản?"
      alternateLabel="Đăng nhập"
    >
      <label className={styles.field}>
        <span>Họ và tên</span>
        <input className={styles.input} autoComplete="name" name="displayName" placeholder="Nhập họ và tên" required />
      </label>
      <AuthEmailField />
      <PasswordField register />
    </AuthForm>
  );
}
