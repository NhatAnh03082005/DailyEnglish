"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type ResponseData<T> = { status: number; data: T };
type Result<T> = { data: T } | { error: string };

export function useStudyRequest<T>(request: (options: RequestInit) => Promise<ResponseData<unknown>>, success: number, enabled = true) {
  const router = useRouter();
  const [retry, setRetry] = useState(0);
  const [reply, setReply] = useState<{ request: typeof request; retry: number; result: Result<T> }>();
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]);
    function finish(result: Result<T>) {
      if (!controller.signal.aborted) setReply({ request, retry, result });
    }
    void request({ signal }).then(response => {
      if (response.status === 401 && !controller.signal.aborted) {
        const returnTo = window.location.pathname + window.location.search;
        router.replace(`/login?returnTo=${encodeURIComponent(returnTo)}`);
      } else if (response.status === success) finish({ data: response.data as T });
      else finish({ error: "Chưa tải được dữ liệu. Vui lòng thử lại." });
    }).catch(() => finish({ error: "Chưa kết nối được máy chủ. Vui lòng thử lại." }));
    return () => controller.abort();
  }, [enabled, request, retry, router, success]);

  const result = reply?.request === request && reply.retry === retry ? reply.result : undefined;
  return {
    data: result && "data" in result ? result.data : undefined,
    error: result && "error" in result ? result.error : undefined,
    retry: () => setRetry(value => value + 1),
  };
}
