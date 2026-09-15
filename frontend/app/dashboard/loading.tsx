import { HeaderActions } from "@/components/dashboard/HeaderActions";

export default function LoadingDashboard() {
  return (
    <main className="db-main animate-pulse">
      {/* Top bar Skeleton */}
      <div className="db-topbar border-b-0 pb-4">
        <div className="flex flex-col gap-2">
          <div className="h-6 w-48 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div>
          <div className="h-4 w-64 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800"></div>
        </div>
        <HeaderActions>
          <div className="h-9 w-24 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div>
        </HeaderActions>
      </div>

      {/* Content Skeleton */}
      <div className="db-content mt-6">
        {/* Stats Skeleton */}
        <div className="db-stats grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="db-stat border border-gray-200 dark:border-gray-800 p-5 bg-white dark:bg-[#0B0C12] shadow-[4px_4px_0px_#e5e7eb] dark:shadow-[4px_4px_0px_#1f2937]">
              <div className="db-stat-header flex justify-between items-center mb-4">
                <div className="h-3 w-24 bg-gray-200 dark:bg-gray-800"></div>
                <div className="h-6 w-6 rounded bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800"></div>
              </div>
              <div className="h-8 w-12 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 mb-2"></div>
              <div className="h-3 w-32 bg-gray-100 dark:bg-gray-900 mt-3"></div>
            </div>
          ))}
        </div>

        {/* Quick actions Skeleton */}
        <div className="h-5 w-32 bg-gray-200 dark:bg-gray-800 mb-4 border border-gray-300 dark:border-gray-700"></div>
        <div className="db-actions-grid grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          {[1, 2, 3].map((i) => (
            <div key={i} className="db-action border border-gray-200 dark:border-gray-800 p-5 bg-white dark:bg-[#0B0C12] shadow-[4px_4px_0px_#e5e7eb] dark:shadow-[4px_4px_0px_#1f2937]">
              <div className="h-9 w-9 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 mb-3"></div>
              <div className="h-4 w-32 bg-gray-200 dark:bg-gray-800 mb-2"></div>
              <div className="h-3 w-full bg-gray-100 dark:bg-gray-900 mb-1"></div>
              <div className="h-3 w-2/3 bg-gray-100 dark:bg-gray-900"></div>
            </div>
          ))}
        </div>

        {/* Notice Skeleton */}
        <div className="db-notice border border-gray-200 dark:border-gray-800 p-4 bg-gray-50 dark:bg-gray-900 flex gap-4">
          <div className="h-10 w-10 shrink-0 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div>
          <div className="flex-1">
            <div className="h-4 w-40 bg-gray-200 dark:bg-gray-800 mb-2"></div>
            <div className="h-3 w-full bg-gray-100 dark:bg-gray-900 mb-1"></div>
            <div className="h-3 w-3/4 bg-gray-100 dark:bg-gray-900"></div>
          </div>
        </div>
      </div>
    </main>
  );
}
