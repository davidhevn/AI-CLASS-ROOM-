"use client";

interface SkeletonProps {
  className?: string;
  count?: number;
}

export function Skeleton({ className = "", count = 1 }: SkeletonProps) {
  const items = Array.from({ length: count }, (_, i) => i);
  
  return (
    <>
      {items.map((i) => (
        <div 
          key={i} 
          className={`animate-pulse bg-neutral-700 rounded ${className}`}
          style={{ animationDelay: `${i * 100}ms` }}
        />
      ))}
    </>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 p-4 bg-neutral-800 rounded-lg">
          <Skeleton className="w-12 h-4" />
          <Skeleton className="flex-1 h-4" />
          <Skeleton className="w-20 h-4" />
          <Skeleton className="w-16 h-4" />
        </div>
      ))}
    </div>
  );
}

export function CardSkeleton() {
  return (
    <div className="bg-neutral-800 rounded-lg p-4 space-y-3">
      <Skeleton className="w-3/4 h-6" />
      <Skeleton className="w-1/2 h-4" />
      <Skeleton className="w-full h-20" />
    </div>
  );
}

export function FormSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="w-1/4 h-4" />
      <Skeleton className="w-full h-10" />
      <Skeleton className="w-1/4 h-4" />
      <Skeleton className="w-full h-10" />
      <Skeleton className="w-32 h-10" />
    </div>
  );
}