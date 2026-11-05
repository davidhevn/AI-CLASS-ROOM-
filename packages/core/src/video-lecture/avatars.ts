import type { TeacherAvatar } from "./types";

export const TEACHER_AVATAR_PRESETS: TeacherAvatar[] = [
  {
    id: "avatar-male-hoang",
    name: "Thầy Đại Hoàng",
    title: "Giảng viên CNTT & Trí tuệ nhân tạo",
    gender: "male",
    avatarUrl: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
    defaultVoice: "vi-VN-NamMinh",
    bio: "Chuyên gia trí tuệ nhân tạo, phong thái giảng dạy trực quan, thực chiến và lôi cuốn.",
  },
  {
    id: "avatar-female-mai",
    name: "Cô Thanh Mai",
    title: "Thạc sĩ Khoa học dữ liệu & Máy học",
    gender: "female",
    avatarUrl: "https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=600&q=80",
    defaultVoice: "vi-VN-NuHoaiBao",
    bio: "Giọng truyền cảm, đi sâu vào bản chất kiến thức lý thuyết và các ví dụ đời sống.",
  },
  {
    id: "avatar-prof-david",
    name: "Giáo sư David",
    title: "Nghiên cứu viên cao cấp AI Lab",
    gender: "male",
    avatarUrl: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=600&q=80",
    defaultVoice: "en-US-Guy",
    bio: "Giảng dạy song ngữ Anh - Việt, kết nối tiêu chuẩn học thuật quốc tế.",
  },
];

export function resolveTeacherAvatar(avatarId: string, customAvatarUrl?: string | null): TeacherAvatar {
  if (avatarId === "avatar-custom" && customAvatarUrl) {
    return {
      id: "avatar-custom",
      name: "Giáo viên (Tùy chỉnh)",
      title: "Giảng viên bộ môn",
      gender: "male",
      avatarUrl: customAvatarUrl,
      defaultVoice: "vi-VN-NamMinh",
      bio: "Ảnh chân dung và phong cách giảng dạy do người dùng thiết lập.",
    };
  }

  const found = TEACHER_AVATAR_PRESETS.find((a) => a.id === avatarId);
  return found ?? TEACHER_AVATAR_PRESETS[0];
}
