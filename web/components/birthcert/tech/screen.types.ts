import type { Install } from "./useInstall";

export interface ScreenProps {
  inst: Install;
  onBack?: () => void;
  onHelp: () => void;
}
