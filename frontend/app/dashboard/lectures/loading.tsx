import { HeaderActions } from "@/components/dashboard/HeaderActions";

export default function LoadingLectures() {
  // Skeleton loader matching the Editorial Tech aesthetic
  return (
    <div className="db-main animate-pulse">
      {/* Topbar Skeleton */}
      <div className="db-topbar border-b-0 pb-4">
        <div className="flex flex-col gap-2">
          <div className="h-6 w-32 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div>
          <div className="h-4 w-48 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800"></div>
        </div>
        <HeaderActions>
          <div className="h-9 w-32 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div>
        </HeaderActions>
      </div>

      <div className="db-content mt-6">
        <div className="lec-grid">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="lec-card border border-gray-200 dark:border-gray-800 p-5 bg-white dark:bg-[#0B0C12] shadow-[4px_4px_0px_#e5e7eb] dark:shadow-[4px_4px_0px_#1f2937]">
              <div className="lec-card-header mb-4 flex justify-between">
                <div className="w-9 h-9 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700"></div>
                <div className="w-20 h-5 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800"></div>
              </div>
              <div className="h-5 w-3/4 bg-gray-200 dark:bg-gray-800 border border-gray-300 dark:border-gray-700 mb-2"></div>
              <div className="h-4 w-full bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 mb-1"></div>
              <div className="h-4 w-2/3 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 mb-4"></div>
              
              <div className="lec-card-footer pt-3 mt-auto flex justify-between border-t border-gray-100 dark:border-gray-800">
                <div className="h-3 w-16 bg-gray-200 dark:bg-gray-800"></div>
                <div className="h-3 w-20 bg-gray-200 dark:bg-gray-800"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
