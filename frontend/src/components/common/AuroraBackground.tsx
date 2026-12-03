export function AuroraBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transform-gpu"
    >
      {/* Modern Friendly Mesh Aurora Orbs (Apple / Arc / Linear Aesthetic):
        * - Mobile (<640px): Soft pre-feathered radial gradients with ZERO CSS filter:blur overhead.
        * - Desktop (>=640px): Gentle ambient drift with soft atmospheric blur.
        */}
      <div
        className="aurora-blob-1 absolute -top-[18%] -left-[10%] h-[420px] w-[420px] rounded-full opacity-55 transform-gpu sm:h-[580px] sm:w-[580px] sm:blur-[120px] dark:opacity-30"
        style={{
          background:
            'radial-gradient(circle, rgba(45, 212, 191, 0.42) 0%, rgba(56, 189, 248, 0.22) 48%, transparent 74%)',
        }}
      />
      <div
        className="aurora-blob-2 absolute top-[14%] -right-[10%] h-[440px] w-[440px] rounded-full opacity-50 transform-gpu sm:h-[580px] sm:w-[580px] sm:blur-[130px] dark:opacity-28"
        style={{
          background:
            'radial-gradient(circle, rgba(96, 165, 250, 0.38) 0%, rgba(167, 139, 250, 0.22) 50%, transparent 74%)',
        }}
      />
      <div
        className="aurora-blob-3 hidden h-[520px] w-[520px] rounded-full opacity-45 transform-gpu sm:block sm:absolute sm:-bottom-[18%] sm:left-[24%] sm:blur-[130px] dark:opacity-24"
        style={{
          background:
            'radial-gradient(circle, rgba(52, 211, 153, 0.36) 0%, rgba(251, 191, 36, 0.16) 52%, transparent 75%)',
        }}
      />
    </div>
  );
}
