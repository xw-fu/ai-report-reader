type Props = { className?: string };

export function Skeleton({ className = "" }: Props) {
  return <div className={`animate-pulse rounded-md bg-border/60 ${className}`} />;
}
