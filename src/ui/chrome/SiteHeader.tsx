'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { BRAND } from '@/content/brand';
import { BrandLogo } from '../BrandLogo';
import { TrophyButton } from '../achievements/TrophyButton';
import { Icon } from '../icons';
import { isCurrent, NAV_LINKS } from './links';

/** The one header of every standalone page. On phones the links fold into a menu on the same row. */
export function SiteHeader({ tone = 'light' }: Readonly<{ tone?: 'light' | 'dark' }>) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const toggle = useRef<HTMLButtonElement>(null);

  // The toasts yield to the open menu (see achievements.css).
  useEffect(() => {
    document.documentElement.toggleAttribute('data-menu-open', open);
    return () => document.documentElement.removeAttribute('data-menu-open');
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      toggle.current?.focus();
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <>
      <a href="#contenu" className="visite__skip">
        Aller au contenu
      </a>
      <header className={`site-header site-header--${tone}`} data-open={open}>
        <div className="site-header__bar">
          <Link href="/" className="site-header__brand">
            <BrandLogo className="site-header__logo" size={40} />
            <span className="site-header__name">
              <span className="site-header__team">{BRAND.teamName}</span>
              <span className="site-header__sub">Musée 2046</span>
            </span>
          </Link>
          <button
            ref={toggle}
            type="button"
            className="site-header__toggle"
            aria-expanded={open}
            aria-controls={menuId}
            onClick={() => setOpen((v) => !v)}
          >
            <Icon name={open ? 'close' : 'menu'} size={20} />
            <span>Menu</span>
          </button>
          <nav id={menuId} aria-label="Principale" className="site-header__nav">
            <ul>
              {NAV_LINKS.map(({ href, label }) => (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={isCurrent(pathname, href) ? 'page' : undefined}
                    onClick={() => setOpen(false)}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <TrophyButton className="site-header__trophy" />
        </div>
      </header>
    </>
  );
}
