import Image from 'next/image';
import { BRAND } from '@/content/brand';

/** The team logo from `BRAND.logoSrc`, or the dashed LOGO slot until Brandak delivers one. Decorative: the name is next to it. */
export function BrandLogo({ className, size }: Readonly<{ className: string; size: number }>) {
  if (BRAND.logoSrc) {
    return <Image src={BRAND.logoSrc} alt="" width={size} height={size} className={`${className} brand-logo`} priority unoptimized />;
  }
  return (
    <span className={className} aria-hidden="true">
      LOGO
    </span>
  );
}
