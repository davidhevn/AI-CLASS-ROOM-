"use client";

import { motion, Variants } from "framer-motion";

const features = [
  {
    id: "feat-questions",
    title: "Sinh câu hỏi tự động",
    desc: "Tạo câu hỏi trắc nghiệm và tự luận ngắn từ tài liệu bài giảng.",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="17" x2="12.01" y2="17" />
      </svg>
    ),
    color: "bg-blue-300 dark:bg-blue-600"
  },
  {
    id: "feat-rag",
    title: "Hỏi đáp theo bài học",
    desc: "Trao đổi nhanh với trợ lý học tập dựa trên nội dung đã tải lên.",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
    color: "bg-green-300 dark:bg-green-600"
  },
  {
    id: "feat-video",
    title: "Video bài giảng",
    desc: "Tạo video từ kịch bản, ảnh giảng viên và giọng đọc tự động.",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <polygon points="23 7 16 12 23 17 23 7" />
        <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
      </svg>
    ),
    color: "bg-pink-300 dark:bg-pink-600"
  },
  {
    id: "feat-quiz",
    title: "Kiểm tra và phản hồi",
    desc: "Tổ chức bài kiểm tra và xem phản hồi kết quả ngay trên hệ thống.",
    icon: (
      <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <polyline points="9 11 12 14 22 4" />
        <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
      </svg>
    ),
    color: "bg-yellow-300 dark:bg-yellow-600"
  }
];

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.15
    }
  }
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 30, scale: 0.95 },
  visible: { opacity: 1, y: 0, scale: 1, transition: { type: "spring", damping: 15, stiffness: 100 } }
};

export function FeaturesSection() {
  return (
    <section className="py-20 bg-gray-50 dark:bg-[#1a1c23] border-t-4 border-black dark:border-white w-full overflow-hidden">
      <div className="max-w-6xl mx-auto px-6">
        <div className="mb-16 text-center">
          <h2 className="text-4xl font-black text-gray-900 dark:text-white mb-4">Tính năng nổi bật</h2>
          <p className="text-gray-600 dark:text-gray-400 font-medium text-lg max-w-2xl mx-auto">
            Hệ thống cung cấp đầy đủ công cụ để giảng viên truyền tải kiến thức và sinh viên tiếp thu bài học một cách tự nhiên nhất.
          </p>
        </div>

        <motion.div 
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6" 
          aria-label="Tính năng chính"
          variants={containerVariants}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, margin: "-100px" }}
        >
          {features.map((feat) => (
            <motion.div 
              key={feat.id} 
              id={feat.id}
              variants={itemVariants}
              whileHover={{ scale: 1.05, rotate: 2, y: -5 }}
              className="group bg-white dark:bg-black border-2 border-black dark:border-white p-6 shadow-[6px_6px_0px_#000] dark:shadow-[6px_6px_0px_#fff] transition-all cursor-pointer flex flex-col"
            >
              <div className={`w-14 h-14 border-2 border-black dark:border-white shadow-[4px_4px_0px_#000] dark:shadow-[4px_4px_0px_#fff] rounded-none flex items-center justify-center mb-6 text-black dark:text-white ${feat.color}`}>
                {feat.icon}
              </div>
              <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-3 group-hover:underline decoration-2 underline-offset-4">{feat.title}</h3>
              <p className="text-gray-600 dark:text-gray-400 font-medium leading-relaxed flex-grow">
                {feat.desc}
              </p>
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
