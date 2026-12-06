type PageHeaderProps = {
  eyebrow: string;
  title: string;
  description: string;
};

export function PageHeader({ eyebrow, title, description }: PageHeaderProps) {
  return (
    <header className="max-w-2xl">
      <p className="label-caps">
        {eyebrow}
      </p>
      <h1 className="mt-5 text-3xl leading-tight font-medium text-ink-100 md:text-4xl">
        {title}
      </h1>
      <p className="mt-5 text-ink-300">
        {description}
      </p>
    </header>
  );
}
