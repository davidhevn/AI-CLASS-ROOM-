"use client";

import { BrandMark } from "./BrandMark";

export function Footer() {
  return (
    <footer className="border-t-4 border-black dark:border-white bg-white dark:bg-[#12141c] py-8 px-6 w-full flex flex-col md:flex-row items-center justify-between gap-4 font-bold text-black dark:text-white mt-auto z-10 relative">
      <div className="flex items-center gap-3">
        <div className="bg-blue-500 w-8 h-8 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] flex items-center justify-center">
          <BrandMark size={14} />
        </div>
        <span className="tracking-tight">AI Class Room · ICTU 2026</span>
      </div>
      <div className="flex items-center gap-2 text-sm">
        <span className="inline-flex items-center gap-1 bg-yellow-300 dark:bg-blue-600 text-black dark:text-white px-2 py-1 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff]">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <polyline points="20 6 9 17 4 12" />
          </svg>
          Chi phí thấp
        </span>
        <span className="text-gray-600 dark:text-gray-400">· Hạ tầng triển khai linh hoạt</span>
      </div>
    </footer>
  );
}
