import type { DemoOptions } from "../demo-routes";
import type { ViewTools } from "../view-helpers";
import type { MockStore } from "./store";

export type MockHost = {
  root: HTMLElement;
  screen: DemoOptions["screen"];
  viewer: NonNullable<DemoOptions["viewer"]>;
  store: MockStore;
  navigate: (href: string) => void;
  redraw: () => void;
  showToast: (message: string) => void;
  dialog: (title: string, body: string) => void;
  icon: ViewTools["icon"];
  hasLocalStorage: () => boolean;
};
