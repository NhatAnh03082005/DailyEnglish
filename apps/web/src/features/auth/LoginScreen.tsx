import { routes } from "@/shared/lib/routes";

import { loginAction } from "./actions";
import styles from "./Auth.module.css";
import { PasswordField } from "./AuthControls";
import { AuthEmailField, AuthForm, type AuthScreenProps } from "./AuthForm";

export function LoginScreen(props: AuthScreenProps) {
  return (
    <AuthForm
      {...props}
      title="Đăng nhập"
      subtitle="Tiếp tục lộ trình học của bạn."
      action={loginAction}
      submitLabel="Đăng nhập"
      googleLabel="Đăng nhập bằng Google"
      alternatePath={routes.register}
      alternatePrompt="Chưa có tài khoản?"
      alternateLabel="Đăng ký"
    >
      <AuthEmailField />
      <PasswordField register={false} />
      <label className={styles.remember}>
        <input defaultChecked name="remember" type="checkbox" />
        Duy trì đăng nhập
      </label>
    </AuthForm>
  );
}
