import type { Metadata } from "next";
import { NavBar } from "@/components/landing/NavBar";
import { HeroSection } from "@/components/landing/HeroSection";
import { FeaturesSection } from "@/components/landing/FeaturesSection";
import { Footer } from "@/components/landing/Footer";

export const metadata: Metadata = {
  title: "AI Class Room – Nền tảng hỗ trợ dạy và học",
  description:
    "Nền tảng hỗ trợ giảng viên và sinh viên với bài giảng số, bộ câu hỏi và công cụ học tập theo ngữ cảnh.",
};

export default function HomePage() {
  return (
    <div className="min-h-screen flex flex-col bg-white dark:bg-[#12141c] selection:bg-yellow-300 selection:text-black">
      <NavBar />
      <HeroSection />
      <FeaturesSection />
      <Footer />
    </div>
  );
}
