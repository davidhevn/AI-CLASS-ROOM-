/**
 * Prompts cho Video Lecture Studio
 */

export function buildVideoLecturePrompt(opts: {
  topic: string;
  sourceContent: string;
  length: "short" | "medium" | "long" | "extended";
  teacherName: string;
  teacherTitle: string;
}): string {
  const presets = {
    short: { count: "3 đến 4", seconds: 25 },
    medium: { count: "5 đến 6", seconds: 40 },
    long: { count: "7 đến 8", seconds: 60 },
    extended: { count: "4", seconds: 70 },
  };
  const { count: segmentCount, seconds: secondsPerSegment } = presets[opts.length];
  return `Bạn là ${opts.teacherName}, ${opts.teacherTitle}.
Nhiệm vụ của bạn là soạn kịch bản bài giảng VIDEO trực quan, chuyên nghiệp, truyền cảm hứng và chuẩn sư phạm về chủ đề: "${opts.topic}".

Nguồn tài liệu học tập của học viên:
---
${opts.sourceContent.slice(0, 15000)}
---

HÃY SOẠN BÀI GIẢNG VỚI CÁC YÊU CẦU SAU:
1. Chia bài giảng thành chính xác ${segmentCount} phân đoạn (slide / segments).
2. Mỗi phân đoạn bao gồm:
   - title: Tiêu đề slide ngắn gọn, súc tích (dưới 8 từ).
   - slideBullets: Mảng từ 3-4 gạch đầu dòng ý chính tóm tắt nội dung slide.
   - speechText: Lời giảng của giáo viên bằng tiếng Việt tự nhiên, như đang giảng trực tiếp cho sinh viên trong lớp học ("Chào các bạn sinh viên...", "Ở phần này chúng ta chú ý..."). Thời lượng đọc tương ứng khoảng ${secondsPerSegment} giây.
   - visualType: Chọn 1 trong 3 kiểu hiển thị: "avatar-focus" (mở đầu hoặc tổng kết, tập trung vào giáo viên), "slide-split" (nửa màn hình slide và nửa màn hình giáo viên), "concept-highlight" (tập trung sơ đồ hoặc định nghĩa cốt lõi).
   - keywords: Mảng 2-3 từ khóa trọng tâm của slide.

TRẢ VỀ DUY NHẤT MỘT ĐỊNH DẠNG JSON HỢP LỆ (Không kèm bất kỳ lời dẫn hay codeblock nào ngoài JSON):
[
  {
    "order": 1,
    "title": "...",
    "slideBullets": ["...", "...", "..."],
    "speechText": "...",
    "visualType": "avatar-focus",
    "keywords": ["...", "..."]
  }
]
`;
}
