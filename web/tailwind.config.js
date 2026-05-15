/** @type {import('tailwindcss').Config} */
import typography from "@tailwindcss/typography";

const tokenColor = (varName) => `rgb(var(--${varName}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  darkMode: "media",
  theme: {
    extend: {
      colors: {
        bg:           tokenColor("bg"),
        panel:        tokenColor("panel"),
        nav:          tokenColor("nav"),
        border:       tokenColor("border"),
        ink:          tokenColor("ink"),
        muted:        tokenColor("muted"),
        accent:       tokenColor("accent"),
        "accent-bg":  tokenColor("accent-bg"),
        "html-bg":    tokenColor("html-bg"),
        "html-fg":    tokenColor("html-fg"),
        "md-bg":      tokenColor("md-bg"),
        "md-fg":      tokenColor("md-fg"),
      },
      fontFamily: {
        serif: ['ui-serif', 'Georgia', '"Iowan Old Style"', 'serif'],
        sans:  ['ui-sans-serif', 'system-ui', '-apple-system', '"Inter var"', 'sans-serif'],
        mono:  ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      fontSize: {
        xs:   ["12px", { lineHeight: "16px" }],
        sm:   ["13px", { lineHeight: "18px" }],
        base: ["14px", { lineHeight: "20px" }],
        lg:   ["16px", { lineHeight: "22px" }],
        xl:   ["20px", { lineHeight: "28px" }],
        "2xl":["26px", { lineHeight: "32px" }],
      },
    },
  },
  plugins: [typography],
};
