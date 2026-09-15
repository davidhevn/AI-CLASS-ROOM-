"use client";

import Link from "next/link";
import { BrandMark } from "./BrandMark";
import { motion, Variants } from "framer-motion";

const MotionLink = motion.create(Link);

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.2, delayChildren: 0.1 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 40, rotateX: -20 },
  visible: { 
    opacity: 1, 
    y: 0, 
    rotateX: 0,
    transition: { type: "spring", damping: 15, stiffness: 100 } 
  },
};

export function HeroSection() {
  return (
    <section className="relative overflow-hidden w-full flex justify-center pb-24 pt-32 lg:pt-48 perspective-1000">
      
      {/* Background Shapes */}
      <motion.div 
        animate={{ y: [0, -20, 0], rotate: [0, 5, 0] }} 
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        className="absolute top-20 left-[10%] w-32 h-32 bg-blue-500/20 dark:bg-blue-400/10 rounded-full blur-3xl -z-10"
      />
      <motion.div 
        animate={{ y: [0, 30, 0], rotate: [0, -10, 0] }} 
        transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
        className="absolute bottom-10 right-[15%] w-48 h-48 bg-yellow-400/20 dark:bg-yellow-400/10 rounded-full blur-3xl -z-10"
      />

      <motion.div 
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-4xl mx-auto px-6 text-center flex flex-col items-center z-10"
      >
        <motion.div variants={itemVariants} className="inline-flex items-center gap-3 bg-white dark:bg-[#12141c] border-2 border-black dark:border-white shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] px-5 py-2 mb-8">
          <BrandMark size={20} />
          <span className="font-bold uppercase tracking-wider text-sm">Dự án nghiên cứu ICTU · 2026</span>
        </motion.div>

        <motion.h1 
          variants={itemVariants}
          className="text-5xl md:text-7xl font-black mb-6 leading-tight tracking-tight text-gray-900 dark:text-white"
          style={{ textShadow: "2px 2px 0px rgba(0,0,0,0.1)" }}
        >
          Nền tảng hỗ trợ <br className="hidden md:block"/>
          <span className="relative inline-block px-4 py-1 bg-yellow-300 dark:bg-blue-600 text-black dark:text-white border-4 border-black dark:border-white shadow-[6px_6px_0px_#000] dark:shadow-[6px_6px_0px_#fff] transform -rotate-2 hover:rotate-0 transition-transform duration-300">
            dạy và học
          </span>{" "}
          hiệu quả hơn
        </motion.h1>

        <motion.p 
          variants={itemVariants}
          className="text-lg md:text-xl text-gray-600 dark:text-gray-300 mb-10 max-w-2xl font-medium leading-relaxed"
        >
          Quản lý bài giảng, tạo bộ câu hỏi tự động bằng AI, đánh giá kết quả và hỗ trợ học tập theo thời gian thực.
        </motion.p>

        <motion.div variants={itemVariants} className="flex flex-col sm:flex-row gap-4 items-center justify-center">
          <MotionLink 
            href="/register"
            whileHover={{ scale: 1.05, translateY: -2, boxShadow: "6px 6px 0px #000" }}
            whileTap={{ scale: 0.95, translateY: 2, boxShadow: "0px 0px 0px #000" }}
            className="flex items-center gap-2 bg-blue-600 border-2 border-black dark:border-white text-white dark:text-black dark:bg-white font-black text-lg px-8 py-4 shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] transition-all"
          >
            Bắt đầu miễn phí
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5l7 7-7 7" />
            </svg>
          </MotionLink>
          <MotionLink 
            href="/login"
            id="hero-login"
            whileHover={{ scale: 1.05, translateY: -2, boxShadow: "6px 6px 0px #000" }}
            whileTap={{ scale: 0.95, translateY: 2, boxShadow: "0px 0px 0px #000" }}
            className="flex items-center gap-2 bg-white dark:bg-black border-2 border-black dark:border-white text-black dark:text-white font-black text-lg px-8 py-4 shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] transition-all"
          >
            Đăng nhập
          </MotionLink>
        </motion.div>
      </motion.div>
    </section>
  );
}
