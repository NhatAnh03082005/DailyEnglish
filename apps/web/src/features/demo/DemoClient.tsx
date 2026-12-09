"use client";

import { useRouter } from "next/navigation";
import { startTransition, useEffect, useRef } from "react";

import { logoutAction } from "@/features/auth/actions";

import { createDemo } from "./app";
import { demoHref, type DemoOptions } from "./demo-routes";
import { createMockRuntime } from "./mock-runtime";

export function DemoClient({ html, options }: { html: string; options: DemoOptions }) {
  const router = useRouter();
  const app = useRef<HTMLDivElement>(null);
  const modals = useRef<HTMLDivElement>(null);
  const toasts = useRef<HTMLDivElement>(null);
  const latestOptions = useRef(options);

  useEffect(() => {
    latestOptions.current = options;
  }, [options]);

  useEffect(() => {
    const root = app.current;
    if (!root || !modals.current || !toasts.current) return;

    const settings = latestOptions.current;
    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    const navigate = (href: string) => router.push(href, { scroll: false });

    root.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      if (!event.target.closest('[data-action="logout"]')) return;
      event.preventDefault();
      event.stopPropagation();
      startTransition(async () => { await logoutAction(); });
    }, { capture: true, signal });

    const query = new URLSearchParams(window.location.search);
    const mock = settings.backendHome ? undefined : createMockRuntime(settings, root, modals.current, navigate, query);
    const demo = createDemo(settings, (screen, state) => {
      if (!mock?.navigate(screen, state)) navigate(demoHref(screen, settings, state));
    }, root, modals.current, toasts.current, mock, navigate);
    const dispose = demo.mount();
    return () => {
      lifecycle.abort();
      dispose();
    };
  }, [router]);

  return <>
    <div id="app" ref={app} dangerouslySetInnerHTML={{ __html: html }} />
    <div id="modal-root" ref={modals} />
    <div id="toast-root" ref={toasts} aria-live="polite" />
  </>;
}
