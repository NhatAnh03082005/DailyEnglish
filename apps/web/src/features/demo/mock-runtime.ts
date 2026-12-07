import type { DemoOptions, DemoScreen } from "./demo-routes";
import { createEtlMock } from "./mock/etl/runtime";
import type { MockHost } from "./mock/host";
import { createPracticeMock } from "./mock/practice/runtime";
import { createProfileMock } from "./mock/profile/runtime";
import { createMockStore } from "./mock/store";
import { createVocabularyMock } from "./mock/vocabulary/runtime";
import { escape, type ViewTools } from "./view-helpers";

type Bindings = Pick<MockHost, "redraw" | "showToast" | "icon">;

export function createMockRuntime(
  options: DemoOptions,
  root: HTMLElement,
  modal: HTMLElement,
  navigate: (href: string) => void,
  query: URLSearchParams,
) {
  if (!options.viewer) return undefined;
  const viewer = options.viewer;
  const store = createMockStore(viewer.userId, viewer.displayName, viewer.isMock ? 2480 : 0);
  let bindings: Bindings;
  let storageAvailable = true;

  const host: MockHost = {
    root, store, viewer, screen: options.screen, navigate, dialog,
    redraw: () => bindings.redraw(),
    showToast: (message) => bindings.showToast(message),
    icon: (name, size) => bindings.icon(name, size),
    hasLocalStorage: () => storageAvailable,
  };
  const vocabulary = createVocabularyMock(host, query);
  const practice = createPracticeMock(host, options.attemptId, vocabulary.saveWords);
  const profile = createProfileMock(host);
  const etl = createEtlMock(host);

  function dialog(title: string, body: string) {
    modal.innerHTML = `<div class="modal-backdrop" data-action="close-modal"><section class="modal setup-modal"
      data-action="modal-body" role="dialog" aria-modal="true" aria-label="${escape(title)}">
      <div class="modal-head"><h2>${escape(title)}</h2><button type="button" class="modal-close" data-action="close-modal" aria-label="Đóng">${bindings.icon("close", 18)}</button></div>
      ${body}</section></div>`;
    modal.querySelector<HTMLElement>("input, .modal-close")?.focus({ preventScroll: true });
  }

  function decorate() {
    profile.decorate();
    if (store.read().readNotifications) root.querySelector(".topbar .notice-dot")?.remove();
    vocabulary.decorate();
    practice.decorate();
  }

  function click(element: HTMLElement, event: MouseEvent) {
    if (element.hasAttribute("data-study-exit")) return vocabulary.click(element);
    if (practice.click(element)) return true;
    if (element.dataset.action === "notify") {
      store.update((data) => { data.readNotifications = true; });
      decorate();
      dialog("Thông báo", "<ul><li>Đề mẫu TOEIC Part 5 đã sẵn sàng.</li><li>Bạn có thể ôn từ đến hạn trong thư viện.</li></ul>");
      return true;
    }
    if (element.dataset.mock) event.preventDefault();
    return vocabulary.click(element) || profile.click(element) || etl.click(element);
  }

  function mount(nextBindings: Bindings) {
    bindings = nextBindings;
    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    try {
      localStorage.setItem("dailyenglish:storage-check", "1");
      localStorage.removeItem("dailyenglish:storage-check");
    } catch { storageAvailable = false; }

    for (const element of [root, modal]) {
      element.addEventListener("submit", (event) => {
        if (!(event.target instanceof HTMLFormElement) || !event.target.dataset.mockForm) return;
        event.preventDefault();
        const kind = event.target.dataset.mockForm;
        const form = new FormData(event.target);
        if (kind === "etl") etl.submit(form);
        else profile.submit(kind, form);
      }, { signal });
      element.addEventListener("change", (event) => {
        if (!(event.target instanceof HTMLSelectElement)) return;
        if (vocabulary.change(event.target) || practice.change(event.target) || profile.change(event.target)) {
          bindings.redraw();
        }
      }, { signal });
    }
    vocabulary.mount(signal);

    function tick() {
      etl.tick();
      practice.tick();
    }
    decorate();
    tick();
    const ticker = window.setInterval(tick, 1000);
    return () => { lifecycle.abort(); window.clearInterval(ticker); practice.stopAudio(); };
  }

  return {
    mount, decorate, click,
    catalog: practice.catalog,
    sampleSize: practice.sampleSize,
    navigate: practice.navigate,
    view(to: DemoScreen, tools: ViewTools) {
      return practice.view(to, tools) ?? vocabulary.view(to, tools) ?? profile.view(to, tools) ?? etl.view(to, tools);
    },
  };
}

export type MockRuntime = NonNullable<ReturnType<typeof createMockRuntime>>;
