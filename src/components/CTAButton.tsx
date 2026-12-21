import { ArrowRight } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';

export function CTAButton({ href, children, secondary = false, external = false }: { href: string; children: ReactNode; secondary?: boolean; external?: boolean }) {
  const { pathname } = useLocation();
  const { section } = useParams();
  const className = secondary ? 'cta cta-secondary' : 'cta';
  const content = <>{children}<ArrowRight size={17} aria-hidden="true" /></>;
  if (!external && href.startsWith('/')) {
    return <Link className={className} to={href} onClick={() => {
      // Returning to the current section after manually scrolling leaves the route unchanged.
      if (section && pathname === href) document.getElementById(section)?.scrollIntoView();
    }}>{content}</Link>;
  }
  return <a className={className} href={href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}>{content}</a>;
}

