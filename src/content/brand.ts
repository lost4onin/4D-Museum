/**
 * Brand hooks for Brandak. Put the files in `public/brand/` and set their paths here; the colours are the two
 * variables `--accent` and `--accent-2` in `src/styles/tokens.css`.
 */
export type Brand = {
  teamName: string;
  /** Square logo, e.g. '/brand/logo.svg'. Empty: the dashed LOGO slot shows. */
  logoSrc: string;
  /** QR code to the site, e.g. '/brand/qr.svg'. Empty: the generated placeholder shows. */
  qrSrc: string;
};

export const BRAND: Brand = {
  teamName: 'lablabi lab',
  logoSrc: '',
  qrSrc: '',
};
