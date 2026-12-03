export default function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden="true">
      <rect width="128" height="128" rx="30" fill="var(--surface-2)" />
      <path
        d="M40 30h50a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H58v14h26a6 6 0 0 1 6 6v10a6 6 0 0 1-6 6H58v22a6 6 0 0 1-6 6H40a6 6 0 0 1-6-6V36a6 6 0 0 1 6-6Z"
        fill="var(--gold)"
      />
    </svg>
  );
}
