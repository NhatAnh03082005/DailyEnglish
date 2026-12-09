import Link from "next/link";
import { backendAuthEnabled } from "@/shared/auth/config";
import { routes } from "@/shared/lib/routes";

import { loginAction } from "./actions";
import styles from "./Auth.module.css";
import { AuthEmailField, PasswordField } from "./AuthControls";
import { AuthForm, type AuthScreenProps } from "./AuthForm";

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
      <div className={styles.formOptions}>
        <label className={styles.remember}>
          <input defaultChecked name="remember" type="checkbox" />
          Duy trì đăng nhập
        </label>
        {backendAuthEnabled && <Link className={styles.recoveryLink} href={props.returnTo === routes.app ? routes.forgotPassword :
          `${routes.forgotPassword}?returnTo=${encodeURIComponent(props.returnTo)}`}>Quên mật khẩu?</Link>}
      </div>
    </AuthForm>
  );
}
