export function PageSkeleton() {
  return (
    <div className="soft-gradient-bg min-h-screen px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-6 animate-pulse">
        <div className="flex items-center justify-between">
          <div className="h-9 w-36 rounded-full bg-white/40 dark:bg-white/10" />
          <div className="h-5 w-24 rounded-full bg-white/40 dark:bg-white/10" />
        </div>

        <div className="glass-panel flex items-center gap-4 p-6">
          <div className="h-13 w-13 rounded-[16px] bg-white/45 dark:bg-white/10" />
          <div className="space-y-2">
            <div className="h-5 w-40 rounded-md bg-white/45 dark:bg-white/10" />
            <div className="h-3.5 w-52 rounded-md bg-white/45 dark:bg-white/10" />
          </div>
        </div>

        <div className="glass-panel space-y-4 p-6">
          <div className="h-4 w-44 rounded-md bg-white/45 dark:bg-white/10" />
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="h-14 rounded-[14px] bg-white/45 dark:bg-white/10" />
            <div className="h-14 rounded-[14px] bg-white/45 dark:bg-white/10" />
          </div>
          <div className="h-28 rounded-[16px] bg-white/45 dark:bg-white/10" />
          <div className="ml-auto h-10 w-36 rounded-full bg-white/45 dark:bg-white/10" />
        </div>
      </div>
    </div>
  );
}
