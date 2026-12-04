import Image from 'next/image';

type Props = Readonly<{ src: string; size: number; className?: string; alt?: string; eager?: boolean }>;

/** A square Brandak illustration. Decorative unless given alt text; `eager` for the main image above the fold. */
export function Illustration({ src, size, className, alt = '', eager = false }: Props) {
  return (
    <Image src={src} alt={alt} width={size} height={size} className={className} loading={eager ? 'eager' : undefined} unoptimized />
  );
}
