"use client";

import Image from "next/image";
import { useState } from "react";
import { useFormStatus } from "react-dom";

import { Icon } from "@/shared/ui/Icon";

import styles from "./Auth.module.css";

export function PasswordField({ register }: { register: boolean }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className={styles.field}>
      <label htmlFor="auth-password">Mật khẩu</label>
      <div className={styles.password}>
        <input
          id="auth-password"
          className={styles.input}
          autoComplete={register ? "new-password" : "current-password"}
          minLength={8}
          name="password"
          placeholder={register ? "Tối thiểu 8 ký tự" : "Nhập mật khẩu"}
          required
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
          className={styles.passwordToggle}
          onClick={() => setVisible((current) => !current)}
          type="button"
        >
          <Icon name={visible ? "eye-off" : "eye"} />
        </button>
      </div>
    </div>
  );
}

export function AuthSubmit({ children, disabled = false, secondary = false }: {
  children: string;
  disabled?: boolean;
  secondary?: boolean;
}) {
  const { pending } = useFormStatus();
  return (
    <button className={secondary ? styles.google : styles.submit} disabled={disabled || pending} type="submit">
      {secondary && <Image alt="" src="/google-g.png" width={18} height={18} unoptimized />}
      <span>{pending ? "Đang xử lý…" : children}</span>
    </button>
  );
}
