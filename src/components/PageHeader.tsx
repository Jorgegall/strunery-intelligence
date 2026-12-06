type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
};

export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <header className="max-w-2xl">
      <p className="text-xs tracking-[0.24em] text-ink-500 uppercase">
        {eyebrow}
      </p>
      <h1 className="mt-5 font-display text-4xl leading-tight text-ink-100 md:text-5xl">
        {title}
      </h1>
      <p className="mt-5 text-base leading-relaxed text-ink-300">
        {description}
      </p>
    </header>
  );
}
