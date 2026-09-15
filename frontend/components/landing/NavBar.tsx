"use client";

import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { BrandMark } from "./BrandMark";
import { motion } from "framer-motion";

export function NavBar() {
  return (
    <motion.nav 
      initial={{ y: -50, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ type: "spring", damping: 15, stiffness: 100 }}
      className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-6 py-4 bg-white dark:bg-black border-b-4 border-black dark:border-white shadow-[0px_4px_0px_#000] dark:shadow-[0px_4px_0px_#fff]"
    >
      <Link href="/" className="flex items-center gap-3 group">
        <div className="w-10 h-10 border-2 border-black dark:border-white shadow-[2px_2px_0px_#000] dark:shadow-[2px_2px_0px_#fff] bg-blue-500 flex items-center justify-center group-hover:scale-110 transition-transform">
          <BrandMark />
        </div>
        <span className="font-black text-xl tracking-tight text-black dark:text-white group-hover:underline decoration-2 underline-offset-4">AI Class Room</span>
      </Link>
      <div className="flex items-center gap-4">
        <ThemeToggle />
        <Link href="/login" className="hidden sm:inline-block font-bold text-black dark:text-white hover:underline decoration-2 underline-offset-4" id="nav-login">
          Đăng nhập
        </Link>
        <Link 
          href="/register" 
          className="bg-yellow-300 dark:bg-blue-600 text-black dark:text-white font-bold border-2 border-black dark:border-white shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] px-4 py-2 hover:-translate-y-1 hover:shadow-[6px_6px_0px_#000] dark:hover:shadow-[6px_6px_0px_#fff] active:translate-y-1 active:shadow-[0px_0px_0px_#000] transition-all" 
          id="nav-register"
        >
          Bắt đầu miễn phí
        </Link>
      </div>
    </motion.nav>
  );
}
