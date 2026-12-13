import type { ReactNode } from 'react';

export function AdminPageHeader({ title, meta, actions }: {
  title: string;
  meta?: string;
  actions?: ReactNode;
}) {
  return <div className="admin-page-header">
    <div>
      <h1>{title}</h1>
      {meta && <p className="admin-page-meta">{meta}</p>}
    </div>
    {actions && <div className="admin-page-actions">{actions}</div>}
  </div>;
}
