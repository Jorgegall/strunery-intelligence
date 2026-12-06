type EmptyStateProps = {
  title: string;
  children: React.ReactNode;
};

/** Placeholder for sections that are not built yet. Shows no data. */
export function EmptyState({ title, children }: EmptyStateProps) {
  return (
    <section className="mt-16 max-w-2xl border-t border-graphite-800 pt-10">
      <p className="text-sm text-ink-100">{title}</p>
      <div className="mt-3 text-sm leading-relaxed text-ink-500">
        {children}
      </div>
    </section>
  );
}
