import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";

interface PageHeaderProps {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  breadcrumbs?: { href: string; label: string }[];
}

export function PageHeader({ title, description, actions, breadcrumbs }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="page-header__text">
        {breadcrumbs && (
          <nav className="breadcrumbs" aria-label="경로">
            {breadcrumbs.map((b) => (
              <span key={b.href}>
                <Link href={b.href}>{b.label}</Link>
                <ChevronRight size={13} aria-hidden />
              </span>
            ))}
          </nav>
        )}
        <h1 className="page-title">{title}</h1>
        {description && <p className="page-desc">{description}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </div>
  );
}
