import React from 'react';

interface AdminSectionHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
}

export const AdminSectionHeader: React.FC<AdminSectionHeaderProps> = ({
  title,
  description,
  eyebrow,
  actions,
}) => (
  <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {eyebrow && (
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-teal-700">
          {eyebrow}
        </p>
      )}
      <h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{title}</h2>
      {description && (
        <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600 sm:text-sm">{description}</p>
      )}
    </div>
    {actions && (
      <div className="flex shrink-0 flex-wrap items-center gap-2 self-start sm:self-auto">
        {actions}
      </div>
    )}
  </header>
);
