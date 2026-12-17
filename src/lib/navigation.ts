// Lets any screen ask the main shell to switch the bottom-navigation section.
import type { Screen } from "@/contexts/FinanceContext";

export const CUBE_NAVIGATE_EVENT = "cube-navigate";

export const navigateToScreen = (screen: Screen) => {
  window.dispatchEvent(new CustomEvent<Screen>(CUBE_NAVIGATE_EVENT, { detail: screen }));
};

/** Fired when the user taps "Home" in the bottom navigation, so the overview can close what is open on top of it. */
export const CUBE_HOME_EVENT = "cube-home";
