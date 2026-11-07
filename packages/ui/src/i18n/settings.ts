export const SETTINGS_LOCALES = ["vi", "en"] as const;

export type SettingsLocale = (typeof SETTINGS_LOCALES)[number];

type SettingsCopy = {
  nav: {
    ariaLabel: string;
    title: string;
    groups: readonly string[];
    sections: readonly string[];
    status: { configured: string; needsAttention: string; notConfigured: string; active: string };
  };
  chrome: { library: string; signOut: string };
  pages: {
    profile: { tagline: string; title: string; description: string };
    providers: { tagline: string; title: string; description: string };
    models: { tagline: string; title: string; description: string };
    agents: { tagline: string; title: string; description: string };
    search: { tagline: string; title: string; description: string };
    appearance: { tagline: string; title: string; description: string };
  };
  common: { loading: string; saved: string; saving: string; save: string; close: string };
};

const copy: Record<SettingsLocale, SettingsCopy> = {
  vi: {
    nav: {
      ariaLabel: "Các mục cài đặt",
      title: "Cài đặt",
      groups: ["Tài khoản", "Trí tuệ nhân tạo", "Tính năng", "Không gian làm việc"],
      sections: ["Hồ sơ", "Nhà cung cấp AI", "Mô hình", "Tác nhân lập trình", "Tìm kiếm web", "Giao diện"],
      status: {
        configured: "Đã cấu hình",
        needsAttention: "Cần chú ý",
        notConfigured: "Chưa cấu hình",
        active: "Đang hoạt động",
      },
    },
    chrome: { library: "Thư viện lớp học", signOut: "Đăng xuất" },
    pages: {
      profile: {
        tagline: "Cài đặt · Hồ sơ",
        title: "Hồ sơ của bạn",
        description: "Tên hiển thị và email được dùng trong toàn bộ AI Class Room và các lớp học bạn tạo.",
      },
      providers: {
        tagline: "Cài đặt · Nhà cung cấp AI",
        title: "Nhà cung cấp AI",
        description: "Dùng khóa API của bạn. Khóa đã lưu được mã hoá khi lưu trữ và không bao giờ được gửi về trình duyệt ở dạng rõ.",
      },
      models: {
        tagline: "Cài đặt · Mô hình",
        title: "Mô hình đang sử dụng",
        description: "Chọn mô hình trò chuyện và embedding dùng cho trò chuyện, nghiên cứu sâu, truy xuất và xử lý tài liệu.",
      },
      agents: {
        tagline: "Cài đặt · Tác nhân lập trình",
        title: "Tác nhân lập trình",
        description: "Dùng CLI bạn đã cài để xử lý trò chuyện. Tác nhân tự quản lý cơ chế xác thực của mình.",
      },
      search: {
        tagline: "Cài đặt · Tìm kiếm web",
        title: "Tìm kiếm web",
        description: "Chọn nhà cung cấp dùng khi nghiên cứu sâu cần dữ liệu trên web. Kéo để đổi thứ tự dự phòng.",
      },
      appearance: {
        tagline: "Cài đặt · Giao diện",
        title: "Giao diện",
        description: "Chọn hệ thiết kế và chế độ hiển thị. Các tuỳ chọn này chỉ được lưu trên thiết bị hiện tại.",
      },
    },
    common: { loading: "Đang tải…", saved: "Đã lưu.", saving: "Đang lưu", save: "Lưu", close: "Đóng" },
  },
  en: {
    nav: {
      ariaLabel: "Settings sections",
      title: "Settings",
      groups: ["Account", "Artificial intelligence", "Capabilities", "Workspace"],
      sections: ["Profile", "AI Providers", "Models", "Coding Agents", "Web Search", "Appearance"],
      status: { configured: "Configured", needsAttention: "Needs attention", notConfigured: "Not configured", active: "Active" },
    },
    chrome: { library: "Class library", signOut: "Sign out" },
    pages: {
      profile: { tagline: "Settings · Profile", title: "Your Profile", description: "Your display name and email across AI Class Room." },
      providers: { tagline: "Settings · AI Providers", title: "AI Providers", description: "Manage the API keys used by AI Class Room." },
      models: { tagline: "Settings · Models", title: "Active Models", description: "Choose the chat and embedding models used by the app." },
      agents: { tagline: "Settings · Coding Agents", title: "Coding Agents", description: "Route chat through a CLI you already use." },
      search: { tagline: "Settings · Web Search", title: "Web Search", description: "Choose providers for web research." },
      appearance: { tagline: "Settings · Appearance", title: "Appearance", description: "Choose your design system and tone." },
    },
    common: { loading: "Loading…", saved: "Saved.", saving: "Saving", save: "Save", close: "Close" },
  },
};

/** Settings is Vietnamese-first until the app-wide locale switch is released. */
export const settingsCopy = copy.vi;

export function translateSettingsError(error: unknown): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (/network|fetch|failed to fetch/i.test(detail)) {
    return "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng rồi thử lại.";
  }
  if (/unauthorized|forbidden/i.test(detail)) {
    return "Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.";
  }
  return detail ? `Không thể hoàn tất thao tác: ${detail}` : "Không thể hoàn tất thao tác. Vui lòng thử lại.";
}
