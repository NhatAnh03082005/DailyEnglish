import type { DemoOptions, DemoScreen, DemoState } from "./demo-routes";
import type { MockRuntime } from "./mock-runtime";

export function createDemo(
  options: DemoOptions,
  navigate?: (screen: DemoScreen, state: DemoState) => void,
  app?: HTMLElement,
  modalRoot?: HTMLElement,
  toastRoot?: HTMLElement,
  mock?: MockRuntime,
  navigatePath?: (href: string) => void,
): {
  markup(): string;
  mount(): () => void;
};
