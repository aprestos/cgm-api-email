import type { EmailBrand } from "../models/email";

/*
 * The colours an email derives from its brand colour. A tenant can pick any
 * colour, a pale yellow as well as a navy, so the text colours are worked out
 * for contrast instead of assumed.
 *
 * They are inline styles, not Tailwind classes: Tailwind only knows the
 * colours it was compiled with. Their dark-mode values go in `brandCss`.
 */

const ink = "#222222";
/** The page in dark mode (`dark:bg-[#161616]` in `email-layout.tsx`). */
export const darkPage = "#161616";

const channels = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

const toHex = (rgb: number[]) =>
  `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("")}`;

/** `amount` of `other` mixed into `hex`. */
const mix = (hex: string, other: string, amount: number) => {
  const a = channels(hex);
  const b = channels(other);
  return toHex(a.map((c, i) => c + (b[i] - c) * amount));
};

const luminance = (hex: string) => {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

export const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** White or ink, whichever reads better on `fill`. */
const textOn = (fill: string) =>
  contrast(fill, "#ffffff") >= contrast(fill, ink) ? "#ffffff" : ink;

/** `hex` mixed with `toward` in 10% steps until `done` holds. */
const shift = (hex: string, toward: string, done: (c: string) => boolean) => {
  let c = hex;
  for (let amount = 0.1; !done(c); amount += 0.1) c = mix(hex, toward, amount);
  return c;
};

export function brandColors(brand: EmailBrand) {
  // without a colour of its own, a tenant gets neutral ink, not congrem's;
  // in dark mode that ink turns light, rather than a grey that looks disabled
  const brandColor = brand.theme?.brandColor;
  const neutral = !/^#[0-9a-f]{6}$/i.test(brandColor ?? "");
  const base = neutral ? ink : brandColor!;

  // the button: the brand colour, darkened only when neither white nor ink
  // reads on it (a mid pink or violet)
  const color = shift(base, ink, (c) => contrast(c, textOn(c)) >= 4.5);
  // the bar, and the button's outline: the fill, darkened until it stands
  // out from the white page, so a pale yellow keeps its fill with an edge
  const edge = shift(color, ink, (c) => contrast(c, "#ffffff") >= 3);

  // the button on the dark page keeps its fill, with a lightened outline
  // when it would sink into the page (a navy); the neutral ink turns light
  const darkFill = neutral ? "#e5e5e5" : color;
  const darkEdge = shift(darkFill, "#ffffff", (c) => contrast(c, darkPage) >= 3);

  return {
    /** The button's fill. */
    color,
    /** Text on `color`. */
    onColor: textOn(color),
    /** The bar under the title and the button's outline. */
    edge,
    /** The brand colour as text on white: a total, links. */
    text: shift(base, ink, (c) => contrast(c, "#ffffff") >= 4.5),
    /** `text` on the dark page. */
    darkText: neutral ? "#ffffff" : shift(base, "#ffffff", (c) => contrast(c, darkPage) >= 4.5),
    /** `color`, `onColor` and `edge` on the dark page. */
    darkFill,
    darkOnFill: textOn(darkFill),
    darkEdge,
  };
}

/**
 * The dark-mode brand colours, for the email's <head>: an inline style can
 * not change with the colour scheme, so the elements with the `brand-text`,
 * `brand-fill` (the button) or `brand-edge` (the bar) class get theirs from
 * here.
 */
export function brandCss(brand: EmailBrand) {
  const { darkText, darkFill, darkOnFill, darkEdge } = brandColors(brand);
  return `
  @media (prefers-color-scheme: dark) {
    .brand-text { color: ${darkText} !important; }
    .brand-fill { background-color: ${darkFill} !important; color: ${darkOnFill} !important; border-color: ${darkEdge} !important; }
    .brand-edge { background-color: ${darkEdge} !important; }
  }
`;
}
