import localFont from "next/font/local";

// Inter 4.1 Latin subsets retain the optical size axis and ss03 alternates.
const inter = localFont({
  src: [
    { path: "./fonts/InterVariable.woff2", weight: "100 900", style: "normal" },
    {
      path: "./fonts/InterVariable-Italic.woff2",
      weight: "100 900",
      style: "italic",
    },
  ],
  display: "swap",
  variable: "--font-inter",
});

export const marketingFontVariables = inter.variable;
