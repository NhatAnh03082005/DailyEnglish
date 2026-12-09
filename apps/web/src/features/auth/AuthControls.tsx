"use client";

import Image from "next/image";
import { useState } from "react";
import { useFormStatus } from "react-dom";

import { Icon } from "@/shared/ui/Icon";

import styles from "./Auth.module.css";

export function AuthEmailField() {
  return <label className={styles.field}>
    <span>Email</span>
    <input className={styles.input} autoComplete="email" name="email" placeholder="ban@example.com" maxLength={254} required type="email" />
  </label>;
}

export function PasswordField({ register, name = "password", label = "Mật khẩu" }: { register: boolean; name?: string; label?: string }) {
  const [visible, setVisible] = useState(false);
  const id = `auth-${name}`;
  const toggleLabel = name === "password" ? "mật khẩu" : label.toLowerCase();

  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      <div className={styles.password}>
        <input
          id={id}
          className={styles.input}
          autoComplete={register ? "new-password" : "current-password"}
          minLength={8}
          maxLength={128}
          name={name}
          placeholder={register ? "Tối thiểu 8 ký tự" : "Nhập mật khẩu"}
          required
          type={visible ? "text" : "password"}
        />
        <button
          aria-label={`${visible ? "Ẩn" : "Hiện"} ${toggleLabel}`}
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
