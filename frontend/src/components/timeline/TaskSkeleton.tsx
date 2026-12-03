export function TaskSkeleton() {
  return (
    <div className="glass-card relative overflow-hidden border-l-[3.5px] border-l-white/60 p-4 dark:border-l-white/20">
      <div className="flex items-start gap-3 animate-pulse">
        <div className="mt-0.5 h-5 w-5 shrink-0 rounded-full bg-white/55 dark:bg-white/12" />

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex items-center gap-2">
            <div className="h-5 w-20 rounded-full bg-white/55 dark:bg-white/12" />
            <div className="h-4 w-24 rounded-md bg-white/55 dark:bg-white/12" />
          </div>

          <div className="h-4 w-3/4 rounded-md bg-white/55 dark:bg-white/12" />
          <div className="h-3 w-1/2 rounded-md bg-white/55 dark:bg-white/12" />

          <div className="flex items-center justify-between pt-1">
            <div className="h-3 w-32 rounded-md bg-white/55 dark:bg-white/12" />
            <div className="flex items-center gap-1.5">
              <div className="h-6 w-16 rounded-full bg-white/55 dark:bg-white/12" />
              <div className="h-6 w-6 rounded-full bg-white/55 dark:bg-white/12" />
              <div className="h-6 w-6 rounded-full bg-white/55 dark:bg-white/12" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function TaskSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="relative space-y-3.5 pl-4 sm:pl-6">
      <div className="absolute top-3 bottom-3 left-1.5 w-px bg-white/60 sm:left-2 dark:bg-white/12" />
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="relative">
          <span className="absolute top-5 -left-[15px] z-10 h-2.5 w-2.5 rounded-full bg-white/75 ring-2 ring-white/50 sm:-left-[20.5px] dark:bg-white/20 dark:ring-black/50" />
          <TaskSkeleton />
        </div>
      ))}
    </div>
  );
}
