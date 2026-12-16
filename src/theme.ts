import { Platform } from "react-native";

export const colors = {
  paper: "#F6F3EC",
  card: "#FFFFFF",
  ink: "#14201B",
  muted: "#5C6B64",
  line: "#DDD8CC",
  accent: "#0F7B5F",
  accentInk: "#FFFFFF",
  danger: "#B3261E",
  dangerSoft: "#FBEAE8",
  okSoft: "#E4F2EC",
  warnSoft: "#FBF1DC",
} as const;

export const mono = Platform.select({ ios: "Menlo", default: "monospace" });

export const space = { s: 8, m: 16, l: 24, xl: 32 } as const;
