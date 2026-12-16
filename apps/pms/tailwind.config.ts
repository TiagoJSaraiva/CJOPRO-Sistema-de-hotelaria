import type { Config } from "tailwindcss";

// Os valores ficam em variáveis CSS em globals.css; aqui só os nomes. Veja docs/design-system.md.
const token = (name: string) => `rgb(var(--pms-${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        paper: token("paper"),
        surface: {
          DEFAULT: token("surface"),
          sunken: token("surface-sunken"),
        },
        ink: {
          DEFAULT: token("ink"),
          muted: token("ink-muted"),
        },
        line: {
          DEFAULT: token("line"),
          soft: token("line-soft"),
          strong: token("line-strong"),
        },
        lobby: {
          DEFAULT: token("lobby"),
          strong: token("lobby-strong"),
          soft: token("lobby-soft"),
        },
        brass: {
          DEFAULT: token("brass"),
          ink: token("brass-ink"),
          light: token("brass-light"),
        },
        sidebar: {
          DEFAULT: token("sidebar"),
          text: token("sidebar-text"),
          muted: token("sidebar-muted"),
        },
        ok: { DEFAULT: token("ok"), soft: token("ok-soft") },
        warn: { DEFAULT: token("warn"), soft: token("warn-soft") },
        danger: { DEFAULT: token("danger"), soft: token("danger-soft") },
        info: { DEFAULT: token("info"), soft: token("info-soft") },
        focus: token("focus"),
      },
      fontFamily: {
        sans: ["var(--font-ui)", "ui-sans-serif", "system-ui", "sans-serif"],
      },
      borderRadius: {
        control: "6px",
        panel: "10px",
      },
      boxShadow: {
        overlay:
          "0 1px 2px rgb(27 43 40 / 0.08), 0 12px 32px -8px rgb(27 43 40 / 0.28)",
      },
    },
  },
  plugins: [],
};

export default config;
