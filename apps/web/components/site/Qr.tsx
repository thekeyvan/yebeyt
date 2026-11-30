import QRCode from "qrcode";
import { APP_STORE_ID, WEBAPP_URL, appStoreLink } from "../../lib/config";

/** The text's QR code as one SVG path, a square for each dark module. */
export function qrPath(text: string): { size: number; path: string } {
  const { size, data } = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
  let path = "";
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (data[y * size + x]) path += `M${x} ${y}h1v1h-1z`;
  return { size, path };
}

/** The download's QR code, drawn on the server: the App Store page when there is an id, else the web app. */
export function Qr({ storeId = APP_STORE_ID }: { storeId?: string }) {
  const { size, path } = qrPath(appStoreLink(storeId) ?? WEBAPP_URL);
  return (
    <figure className="s-qr">
      <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" fill="#14112B">
        <path d={path} />
      </svg>
      <figcaption>با دوربین گوشی اسکن کن</figcaption>
    </figure>
  );
}
