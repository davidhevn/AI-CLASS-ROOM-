"use client";

import { Button, Card, Heading, Text } from "@notebooklm/ui";
import { useLocale } from "../../contexts";

export function WelcomeStep({ onContinue }: { onContinue: () => void }) {
  const { locale } = useLocale();
  const en = locale === "en";
  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <Text variant="caption" tone="muted" className="mb-3">
          {en ? "Welcome" : "Chào mừng"}
        </Text>
        <Heading
          level="h2"
          weight="medium"
          className="text-3xl sm:text-4xl md:text-5xl tracking-tighter mb-3"
        >
          {en
            ? "Local-first AI for your classrooms"
            : "Trợ lý AI chủ động cho lớp học của bạn"}
        </Heading>
        <Text
          variant="body"
          tone="secondary"
          className="text-base leading-relaxed max-w-xl"
        >
          {en
            ? "AI Class Room runs with your own course materials, your own keys, and your own machine. Nothing leaves your workspace unless you choose a cloud provider."
            : "AI Class Room vận hành trực tiếp trên học liệu, khóa API và thiết bị của bạn. Dữ liệu luôn thuộc quyền kiểm soát của bạn."}
        </Text>
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <FeatureCard
          icon="hub"
          title={en ? "AI provider" : "Nhà cung cấp AI"}
          body={
            en
              ? "Pick a chat model — cloud (Google, OpenAI, Anthropic, Groq…) or fully local with Ollama."
              : "Chọn mô hình trò chuyện — đám mây (Google, OpenAI, Anthropic, Groq…) hoặc chạy cục bộ hoàn toàn với Ollama."
          }
        />
        <FeatureCard
          icon="search"
          title="Embeddings"
          body={
            en
              ? "Bundled BGE-Small handles retrieval offline. Swap to Ollama or a cloud provider any time."
              : "Mô hình BGE-Small tích hợp sẵn hỗ trợ truy xuất ngoại tuyến. Có thể đổi sang Ollama hoặc đám mây bất cứ lúc nào."
          }
        />
        <FeatureCard
          icon="headphones"
          title={en ? "Audio overviews" : "Tổng quan âm thanh"}
          body={
            en
              ? "Optional. Two-voice audio lecture summary of your sources via the bundled Kokoro model."
              : "Tuỳ chọn. Tóm tắt bài giảng bằng hội thoại hai giọng đọc qua mô hình Kokoro tích hợp sẵn."
          }
        />
        <FeatureCard
          icon="travel_explore"
          title={en ? "Web search" : "Tìm kiếm web"}
          body={
            en
              ? "Optional. Tavily free tier is the default; add Exa as a paid fallback if you want both."
              : "Tuỳ chọn. Hỗ trợ gói miễn phí Tavily mặc định; có thể thêm Exa hoặc SearxNG làm dự phòng."
          }
        />
      </div>

      <div className="pt-2">
        <Button
          variant="primary"
          size="lg"
          onClick={onContinue}
          className="w-full sm:w-auto"
        >
          {en ? "Let's set things up" : "Bắt đầu thiết lập"}
          <span className="material-symbols-outlined text-base">
            arrow_forward
          </span>
        </Button>
      </div>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  body,
}: {
  icon: string;
  title: string;
  body: string;
}) {
  return (
    <Card variant="default" padding="sm" className="bg-accent-soft">
      <div className="flex items-center gap-2 mb-1.5">
        <span className="material-symbols-outlined text-[18px] text-fg-accent">
          {icon}
        </span>
        <h3 className="text-sm font-medium text-fg">{title}</h3>
      </div>
      <p className="text-xs text-fg-secondary leading-relaxed">{body}</p>
    </Card>
  );
}
