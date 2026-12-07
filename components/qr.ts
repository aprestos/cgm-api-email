import QRCode from "qrcode";

/*
 * A ticket's QR code, made here rather than fetched from a QR service: the
 * code is the ticket, so it never leaves this server, and an image attached
 * to the email shows where a client blocks remote images (Outlook) or the
 * phone has no signal at the door.
 *
 * The quiet zone (`margin`, in modules) is part of the image, so the code
 * keeps its light surround where a client darkens the white background.
 */
const options = { errorCorrectionLevel: "M", margin: 4 } as const;

/** The PNG the server attaches to the email, at twice the size it is shown. */
export const qrPng = (code: string, size: number) =>
  QRCode.toBuffer(code, { ...options, width: size * 2 });

/**
 * The same code as an SVG data URI, for the React Email preview, which has no
 * attachments. Email clients do not show it; a sent email always has the PNG.
 */
export const qrPreviewSrc = (code: string) => {
  const { modules } = QRCode.create(code, options);
  const side = modules.size + options.margin * 2;
  let path = "";
  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) path += `M${x + options.margin} ${y + options.margin}h1v1h-1z`;
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${side} ${side}" shape-rendering="crispEdges"><rect width="${side}" height="${side}" fill="#fff"/><path d="${path}"/></svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};
