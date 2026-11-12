export const SETTINGS_LOCALES = ["vi", "en"] as const;

export type SettingsLocale = (typeof SETTINGS_LOCALES)[number];

type SettingsCopy = {
  nav: {
    ariaLabel: string;
    title: string;
    groups: readonly string[];
    sections: readonly string[];
    status: {
      configured: string;
      needsAttention: string;
      notConfigured: string;
      active: string;
    };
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
  common: {
    loading: string;
    saved: string;
    saving: string;
    save: string;
    close: string;
    delete: string;
    edit: string;
    configure: string;
  };
  language: {
    title: string;
    description: string;
    vietnamese: string;
    english: string;
    saved: string;
    saveFailed: string;
  };
  appearance: {
    designSystemHeading: string;
    themeHeading: string;
    activeBadge: string;
    themes: {
      light: { label: string; description: string };
      dark: { label: string; description: string };
      system: { label: string; description: string };
    };
    designSystems: {
      saigon: { label: string; tagline: string; description: string };
      render: { label: string; tagline: string; description: string };
    };
  };
  profile: {
    unnamed: string;
    verified: string;
    unverified: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    emailLabel: string;
    emailHint: string;
    accountIdLabel: string;
    accountIdHint: string;
    saveChanges: string;
  };
  providers: {
    availableSuffix: string;
    onboardingTitle: string;
    onboardingBodyHasKey: string;
    onboardingBodyNoKey: string;
    onboardingGuideBtn: string;
    onboardingChooseModelsBtn: string;
    statusConnected: string;
    statusInvalid: string;
    statusSavedUntested: string;
    selfHostedBadge: string;
    builtInReady: string;
    addCredentials: string;
    builtInParagraph1: string;
    builtInParagraph2: (count: number, label: string) => string;
    noModelsError: string;
    saveBeforeTest: string;
    testModelLabel: string;
    confirmDelete: (label: string) => string;
    apiKeyLabel: string;
    getApiKeyLabel: string;
    docsLabel: string;
    replaceKeyPlaceholder: string;
    pasteKeyPlaceholder: string;
    baseUrlRequired: string;
    baseUrlOptional: string;
    organizationOptional: string;
    testingBtn: string;
    testConnectionBtn: string;
    connectedLatency: (ms: number) => string;
  };
  models: {
    onboardedSuffix: string;
    noCredentialsNotice: string;
    addProviderLink: string;
    chatTag: string;
    chatTitle: string;
    chatDescription: string;
    embedTag: string;
    embedTitle: string;
    embedDescription: string;
    vectorDimensions: (dim: number) => string;
    customDimensionLabel: string;
    customDimensionHint: string;
    customDimensionRequired: string;
    saveSelections: string;
    providerLabel: string;
    selectProviderOption: string;
    modelLabel: string;
    selectModelOption: string;
    deprecatedSuffix: string;
    reembedNotice: string;
    confirmReembed: string;
    maintenanceTag: string;
    reembedTitle: string;
    reembedDescription: string;
    runningBtn: string;
    startBtn: string;
    summaryDone: (succeeded: number, total: number, failed: number) => string;
    chunksCount: (count: number) => string;
    fatalErrorPrefix: string;
  };
  agents: {
    activeTaglinePrefix: string;
    recheckingBtn: string;
    recheckBtn: string;
    activeBannerTitle: (label: string) => string;
    activeBannerDescription: (label: string) => string;
    disablingBtn: string;
    useApiProviderBtn: string;
    statusActive: string;
    statusDetected: string;
    statusNotInstalled: string;
    statusUnsupported: string;
    installGuideLink: string;
    activeForChatCaption: string;
    activatingBtn: string;
    installFirstBtn: string;
    comingSoonBtn: string;
    useThisAgentBtn: string;
    items: {
      claude: { tagline: string; notes: string };
      codex: { tagline: string; notes: string };
      copilot: { tagline: string; notes: string };
    };
  };
  search: {
    dragAriaLabel: (label: string) => string;
    toggleAriaLabel: (label: string) => string;
    badgeSaved: string;
    badgeEnv: string;
    badgeNotConfigured: string;
    sampleResultPrefix: (ms: number) => string;
    testFailedTitle: string;
    testingBtn: string;
    testConnectionBtn: string;
    savingBtn: string;
    confirmDelete: (label: string) => string;
    needHelpPrefix: string;
    zeroProvidersTitle: string;
    zeroProvidersDescription: string;
    providerDescriptions: Record<string, string>;
    fieldLabels: Record<string, string>;
    fieldHints: Record<string, string>;
  };
};

const copy: Record<SettingsLocale, SettingsCopy> = {
  vi: {
    nav: {
      ariaLabel: "Các mục cài đặt",
      title: "Cài đặt",
      groups: [
        "Tài khoản",
        "Trí tuệ nhân tạo",
        "Tính năng",
        "Không gian làm việc",
      ],
      sections: [
        "Hồ sơ",
        "Nhà cung cấp AI",
        "Mô hình",
        "Tác nhân lập trình",
        "Tìm kiếm web",
        "Giao diện",
      ],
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
        description:
          "Tên hiển thị và email được dùng trong toàn bộ AI Class Room và các lớp học bạn tạo.",
      },
      providers: {
        tagline: "Cài đặt · Nhà cung cấp AI",
        title: "Nhà cung cấp AI",
        description:
          "Dùng khóa API của bạn. Khóa đã lưu được mã hoá khi lưu trữ và không bao giờ được gửi về trình duyệt ở dạng rõ.",
      },
      models: {
        tagline: "Cài đặt · Mô hình",
        title: "Mô hình đang sử dụng",
        description:
          "Chọn mô hình trò chuyện và embedding dùng cho trò chuyện, nghiên cứu sâu, truy xuất và xử lý tài liệu.",
      },
      agents: {
        tagline: "Cài đặt · Tác nhân lập trình",
        title: "Tác nhân lập trình",
        description:
          "Dùng CLI bạn đã cài để xử lý trò chuyện. Tác nhân tự quản lý cơ chế xác thực của mình.",
      },
      search: {
        tagline: "Cài đặt · Tìm kiếm web",
        title: "Tìm kiếm web",
        description:
          "Chọn nhà cung cấp dùng khi nghiên cứu sâu cần dữ liệu trên web. Kéo để đổi thứ tự dự phòng.",
      },
      appearance: {
        tagline: "Cài đặt · Giao diện",
        title: "Giao diện",
        description:
          "Chọn hệ thiết kế và chế độ hiển thị. Các tuỳ chọn này chỉ được lưu trên thiết bị hiện tại.",
      },
    },
    common: {
      loading: "Đang tải…",
      saved: "Đã lưu.",
      saving: "Đang lưu",
      save: "Lưu",
      close: "Đóng",
      delete: "Xoá",
      edit: "Chỉnh sửa",
      configure: "Cấu hình",
    },
    language: {
      title: "Ngôn ngữ",
      description:
        "Chọn ngôn ngữ hiển thị. Lựa chọn này được đồng bộ với tài khoản của bạn.",
      vietnamese: "Tiếng Việt",
      english: "English",
      saved: "Đã lưu ngôn ngữ hiển thị.",
      saveFailed: "Không thể lưu ngôn ngữ. Đã khôi phục lựa chọn trước đó.",
    },
    appearance: {
      designSystemHeading: "Hệ thiết kế",
      themeHeading: "Chế độ hiển thị",
      activeBadge: "Đang dùng",
      themes: {
        light: {
          label: "Sáng",
          description: "Sáng rõ, phù hợp cho công việc ban ngày.",
        },
        dark: {
          label: "Tối",
          description: "Dịu mắt hơn, phù hợp khi học và nghiên cứu buổi tối.",
        },
        system: {
          label: "Theo hệ thống",
          description: "Tự động theo giao diện của thiết bị.",
        },
      },
      designSystems: {
        saigon: {
          label: "AI Class Room (Chính thức)",
          tagline: "Navy & Cyan hiện đại",
          description:
            "Bộ nhận diện thương hiệu chính thức của AI Class Room: sắc xanh Navy sâu lắng kết hợp điểm nhấn Cyan/Blue năng động.",
        },
        render: {
          label: "Render",
          tagline: "Rõ nét, gọn gàng",
          description:
            "Sáng, sắc nét và giàu năng lượng. Chữ gọn, góc vuông, điểm nhấn tím → hoàng hôn — lấy cảm hứng từ Render.",
        },
      },
    },
    profile: {
      unnamed: "Chưa đặt tên",
      verified: "Đã xác minh",
      unverified: "Chưa xác minh",
      displayNameLabel: "Tên hiển thị",
      displayNamePlaceholder: "Bạn muốn được gọi là gì?",
      emailLabel: "Email",
      emailHint:
        "Dùng để đăng nhập. Hiện chưa hỗ trợ đổi email; hãy liên hệ hỗ trợ nếu cần.",
      accountIdLabel: "Mã tài khoản",
      accountIdHint: "Mã định danh nội bộ khi cần hỗ trợ.",
      saveChanges: "Lưu thay đổi",
    },
    providers: {
      availableSuffix: "khả dụng",
      onboardingTitle: "Hoàn tất thiết lập AI để sử dụng lớp học của bạn",
      onboardingBodyHasKey:
        "Bạn đã lưu khóa API. Tiếp theo, hãy chọn mô hình trò chuyện và embedding trong mục Mô hình.",
      onboardingBodyNoKey:
        "Hãy thêm khóa API bên dưới, sau đó chọn mô hình đang sử dụng trong mục Mô hình; hoặc dùng Trình hướng dẫn thiết lập.",
      onboardingGuideBtn: "Hướng dẫn thiết lập",
      onboardingChooseModelsBtn: "Chọn mô hình →",
      statusConnected: "Đã kết nối",
      statusInvalid: "Không hợp lệ",
      statusSavedUntested: "Đã lưu · chưa kiểm tra",
      selfHostedBadge: "Tự lưu trữ",
      builtInReady: "Tích hợp sẵn · không cần thiết lập",
      addCredentials: "Thêm thông tin xác thực",
      builtInParagraph1:
        "Chạy mô hình sentence-transformers ONNX ngay trong ứng dụng — không cần API key, GPU, Docker hay cài Ollama. Mô hình chỉ tải một lần khi dùng đầu tiên và sau đó được lưu cục bộ để dùng ngoại tuyến.",
      builtInParagraph2: (count, label) =>
        `Chọn một trong ${count} mô hình tích hợp ở mục Mô hình để bắt đầu dùng ${label}. Mô hình mặc định hoạt động tốt trên CPU của hầu hết máy tính xách tay.`,
      noModelsError:
        "Hãy chọn mô hình của nhà cung cấp này trong Cài đặt → Mô hình trước khi kiểm tra.",
      saveBeforeTest:
        "Hãy lưu khóa hoặc Base URL vừa thay đổi trước khi kiểm tra.",
      testModelLabel: "Mô hình dùng để kiểm tra",
      confirmDelete: (label) => `Xoá thông tin xác thực của ${label}?`,
      apiKeyLabel: "API Key",
      getApiKeyLabel: "Lấy khóa API",
      docsLabel: "Tài liệu",
      replaceKeyPlaceholder: "•••••••••••••••• — nhập khóa mới để thay thế",
      pasteKeyPlaceholder: "Dán khóa API của bạn",
      baseUrlRequired: "Base URL — bắt buộc",
      baseUrlOptional: "Base URL — không bắt buộc",
      organizationOptional: "Tổ chức — không bắt buộc",
      testingBtn: "Đang kiểm tra",
      testConnectionBtn: "Kiểm tra kết nối",
      connectedLatency: (ms) => `✓ Kết nối thành công · ${ms}ms`,
    },
    models: {
      onboardedSuffix: " · Đã thiết lập",
      noCredentialsNotice:
        "Bạn chưa thêm thông tin xác thực cho nhà cung cấp AI nào.",
      addProviderLink: "Thêm nhà cung cấp →",
      chatTag: "Trò chuyện",
      chatTitle: "Mô hình trò chuyện",
      chatDescription:
        "Dùng cho trả lời hội thoại, mở rộng truy vấn, xếp hạng lại, đặt tiêu đề tự động và mọi học liệu Studio.",
      embedTag: "Embedding",
      embedTitle: "Mô hình embedding",
      embedDescription:
        "Dùng để vector hoá học liệu phục vụ truy xuất. Khi đổi mô hình, bạn cần embedding lại các nguồn hiện có một lần.",
      vectorDimensions: (dim) => `Số chiều vector · ${dim}`,
      customDimensionLabel: "Số chiều vector",
      customDimensionHint:
        "Nhập số chiều do nhà cung cấp trả về (FPT Vietnamese_Embedding: 1024).",
      customDimensionRequired:
        "Vui lòng nhập số chiều vector hợp lệ cho mô hình embedding tùy biến.",
      saveSelections: "Lưu lựa chọn",
      providerLabel: "Nhà cung cấp",
      selectProviderOption: "— Chọn nhà cung cấp —",
      modelLabel: "Mô hình",
      selectModelOption: "— Chọn mô hình —",
      deprecatedSuffix: " (đã lỗi thời)",
      reembedNotice:
        "Bạn đang đổi mô hình embedding. Sau khi lưu, hãy chạy embedding lại bên dưới để truy xuất được các nguồn hiện có. Vector cũ vẫn được giữ để có thể quay lại ngay.",
      confirmReembed:
        "Thao tác này sẽ embedding lại mọi nguồn trong mọi lớp học bằng mô hình hiện tại và có thể mất vài phút. Bạn có muốn tiếp tục không?",
      maintenanceTag: "Bảo trì",
      reembedTitle: "Embedding lại toàn bộ nguồn",
      reembedDescription:
        "Xử lý lại mọi nguồn hiện có bằng mô hình embedding hiện tại. Vector cũ vẫn được giữ để bạn có thể quay lại ngay.",
      runningBtn: "Đang chạy",
      startBtn: "Bắt đầu",
      summaryDone: (succeeded, total, failed) =>
        `Hoàn tất · ${succeeded}/${total} thành công${failed > 0 ? ` · ${failed} thất bại` : ""}`,
      chunksCount: (count) => `${count} đoạn`,
      fatalErrorPrefix: "Lỗi nghiêm trọng",
    },
    agents: {
      activeTaglinePrefix: "Đang dùng",
      recheckingBtn: "Đang dò tìm",
      recheckBtn: "Dò tìm lại",
      activeBannerTitle: (label) => `Đang dùng ${label} cho trò chuyện`,
      activeBannerDescription: (label) =>
        `Tin nhắn trò chuyện đi qua runtime cục bộ của ${label}. Học liệu Studio và nghiên cứu sâu vẫn sử dụng nhà cung cấp AI đã lưu.`,
      disablingBtn: "Đang tắt",
      useApiProviderBtn: "Dùng nhà cung cấp API",
      statusActive: "Đang dùng",
      statusDetected: "Đã phát hiện",
      statusNotInstalled: "Chưa cài đặt",
      statusUnsupported: "Chưa hỗ trợ",
      installGuideLink: "Hướng dẫn cài đặt →",
      activeForChatCaption: "Đang dùng cho trò chuyện",
      activatingBtn: "Đang kích hoạt",
      installFirstBtn: "Cài đặt trước",
      comingSoonBtn: "Sắp ra mắt",
      useThisAgentBtn: "Dùng tác nhân này",
      items: {
        claude: {
          tagline:
            "Tác nhân lập trình của Anthropic — dùng xác thực CLI hiện có",
          notes:
            "Hỗ trợ đầy đủ trò chuyện, nghiên cứu và Studio qua Claude Agent SDK. Cần đăng nhập CLI `claude` trên máy này.",
        },
        codex: {
          tagline: "Codex CLI qua @openai/codex-sdk — trò chuyện trong sandbox",
          notes:
            "Truyền phản hồi qua Codex SDK chính thức, trong sandbox và không tương tác. Studio và nghiên cứu dùng AI SDK dự phòng.",
        },
        copilot: {
          tagline: "`gh copilot` — sẽ có ở bản phát hành sau",
          notes:
            "Chưa hỗ trợ. Hiện `gh copilot` chỉ gợi ý lệnh shell; trò chuyện sẽ được tích hợp khi `gh copilot chat` ổn định.",
        },
      },
    },
    search: {
      dragAriaLabel: (label) => `Kéo ${label} để đổi thứ tự`,
      toggleAriaLabel: (label) => `Bật hoặc tắt ${label}`,
      badgeSaved: "Đã lưu",
      badgeEnv: "Biến môi trường",
      badgeNotConfigured: "Chưa cấu hình",
      sampleResultPrefix: (ms) => `✓ ${ms}ms — kết quả mẫu:`,
      testFailedTitle: "✗ Kiểm tra thất bại",
      testingBtn: "Đang kiểm tra…",
      testConnectionBtn: "Kiểm tra kết nối",
      savingBtn: "Đang lưu…",
      confirmDelete: (label) => `Xoá thông tin xác thực đã lưu của ${label}?`,
      needHelpPrefix: "Cần trợ giúp?",
      zeroProvidersTitle:
        "Chưa có nhà cung cấp tìm kiếm web nào đang hoạt động",
      zeroProvidersDescription:
        "Nghiên cứu sâu cần ít nhất một nhà cung cấp để lấy nguồn từ web. Hãy bật một nhà cung cấp bên dưới và thêm khóa API, hoặc tự lưu trữ SearxNG rồi nhập URL máy chủ.",
      providerDescriptions: {
        tavily: "API tìm kiếm được tối ưu cho tác nhân AI và nghiên cứu sâu.",
        exa: "Tìm kiếm ngữ nghĩa neural cho bài báo, tài liệu nghiên cứu và trang web.",
        searxng:
          "Máy chủ tìm kiếm tổng hợp tự lưu trữ — không cần khóa API bên thứ ba.",
      },
      fieldLabels: {
        apiKey: "API Key",
        baseUrl: "URL máy chủ",
      },
      fieldHints: {
        tavily_apiKey: "Lấy khóa tại app.tavily.com. Bắt đầu bằng tvly-...",
        exa_apiKey: "Lấy khóa tại dashboard.exa.ai.",
        searxng_baseUrl:
          "Bật định dạng đầu ra JSON trong settings.yml của SearxNG.",
      },
    },
  },
  en: {
    nav: {
      ariaLabel: "Settings sections",
      title: "Settings",
      groups: [
        "Account",
        "Artificial intelligence",
        "Capabilities",
        "Workspace",
      ],
      sections: [
        "Profile",
        "AI Providers",
        "Models",
        "Coding Agents",
        "Web Search",
        "Appearance",
      ],
      status: {
        configured: "Configured",
        needsAttention: "Needs attention",
        notConfigured: "Not configured",
        active: "Active",
      },
    },
    chrome: { library: "Class library", signOut: "Sign out" },
    pages: {
      profile: {
        tagline: "Settings · Profile",
        title: "Your Profile",
        description:
          "Your display name and email used across AI Class Room and the classes you create.",
      },
      providers: {
        tagline: "Settings · AI Providers",
        title: "AI Providers",
        description:
          "Bring your own API keys. Saved keys are encrypted at rest and never sent back to the browser in plaintext.",
      },
      models: {
        tagline: "Settings · Models",
        title: "Active Models",
        description:
          "Choose the chat and embedding models used for chat, deep research, retrieval, and document processing.",
      },
      agents: {
        tagline: "Settings · Coding Agents",
        title: "Coding Agents",
        description:
          "Route chat through a CLI you already have installed. Agents manage their own authentication.",
      },
      search: {
        tagline: "Settings · Web Search",
        title: "Web Search",
        description:
          "Choose providers used when deep research needs live web data. Drag to reorder the fallback chain.",
      },
      appearance: {
        tagline: "Settings · Appearance",
        title: "Appearance",
        description:
          "Choose your design system and display mode. These visual preferences are stored on this device.",
      },
    },
    common: {
      loading: "Loading…",
      saved: "Saved.",
      saving: "Saving",
      save: "Save",
      close: "Close",
      delete: "Delete",
      edit: "Edit",
      configure: "Configure",
    },
    language: {
      title: "Language",
      description:
        "Choose the display language. This preference syncs with your account.",
      vietnamese: "Tiếng Việt",
      english: "English",
      saved: "Display language saved.",
      saveFailed:
        "Couldn't save the language. Your previous choice was restored.",
    },
    appearance: {
      designSystemHeading: "Design system",
      themeHeading: "Display mode",
      activeBadge: "Active",
      themes: {
        light: {
          label: "Light",
          description:
            "Bright and crisp, ideal for daytime study and teaching.",
        },
        dark: {
          label: "Dark",
          description:
            "Easier on the eyes for evening study and research sessions.",
        },
        system: {
          label: "System",
          description:
            "Automatically matches your device's appearance setting.",
        },
      },
      designSystems: {
        saigon: {
          label: "AI Class Room (Official)",
          tagline: "Modern Navy & Cyan",
          description:
            "The official AI Class Room brand identity: deep Navy surfaces paired with vibrant Cyan/Blue accents.",
        },
        render: {
          label: "Render",
          tagline: "Crisp & minimal",
          description:
            "Bright, sharp, and energetic. Compact type, square corners, and violet-to-sunset accents inspired by Render.",
        },
      },
    },
    profile: {
      unnamed: "Unnamed user",
      verified: "Verified",
      unverified: "Unverified",
      displayNameLabel: "Display name",
      displayNamePlaceholder: "How would you like to be called?",
      emailLabel: "Email",
      emailHint:
        "Used for signing in. Changing email isn't supported yet; contact support if needed.",
      accountIdLabel: "Account ID",
      accountIdHint: "Internal identifier used when contacting support.",
      saveChanges: "Save changes",
    },
    providers: {
      availableSuffix: "available",
      onboardingTitle: "Finish AI setup to start using your classrooms",
      onboardingBodyHasKey:
        "You've saved an API key. Next, choose your active chat and embedding models in Models.",
      onboardingBodyNoKey:
        "Add an API key below, then select your active models in Models — or use the Setup Wizard.",
      onboardingGuideBtn: "Setup wizard",
      onboardingChooseModelsBtn: "Choose models →",
      statusConnected: "Connected",
      statusInvalid: "Invalid",
      statusSavedUntested: "Saved · untested",
      selfHostedBadge: "Self-hosted",
      builtInReady: "Built-in · zero setup",
      addCredentials: "Add credentials",
      builtInParagraph1:
        "Runs an ONNX sentence-transformers model right inside the app — no API key, GPU, Docker, or Ollama required. The model downloads once on first use and is cached locally for offline use.",
      builtInParagraph2: (count, label) =>
        `Pick one of the ${count} built-in models in the Models tab to start using ${label}. The default model runs smoothly on most laptop CPUs.`,
      noModelsError:
        "Choose a model for this provider in Settings → Models before testing.",
      saveBeforeTest: "Save the updated API key or base URL before testing.",
      testModelLabel: "Model used for testing",
      confirmDelete: (label) => `Delete saved credentials for ${label}?`,
      apiKeyLabel: "API Key",
      getApiKeyLabel: "Get API key",
      docsLabel: "Docs",
      replaceKeyPlaceholder: "•••••••••••••••• — enter a new key to replace",
      pasteKeyPlaceholder: "Paste your API key",
      baseUrlRequired: "Base URL — required",
      baseUrlOptional: "Base URL — optional",
      organizationOptional: "Organization — optional",
      testingBtn: "Testing",
      testConnectionBtn: "Test connection",
      connectedLatency: (ms) => `✓ Connected · ${ms}ms`,
    },
    models: {
      onboardedSuffix: " · Onboarded",
      noCredentialsNotice:
        "You haven't added credentials for any AI provider yet.",
      addProviderLink: "Add a provider →",
      chatTag: "Chat",
      chatTitle: "Chat model",
      chatDescription:
        "Used for conversational answers, query expansion, reranking, auto-titling, and all Studio learning artifacts.",
      embedTag: "Embedding",
      embedTitle: "Embedding model",
      embedDescription:
        "Used to vectorize course materials for retrieval. When you change models, re-embed existing sources once.",
      vectorDimensions: (dim) => `Vector dimensions · ${dim}`,
      customDimensionLabel: "Vector dimensions",
      customDimensionHint:
        "Enter the dimensions returned by your provider (FPT Vietnamese_Embedding: 1024).",
      customDimensionRequired:
        "Enter a valid vector dimension for the custom embedding model.",
      saveSelections: "Save selections",
      providerLabel: "Provider",
      selectProviderOption: "— Select provider —",
      modelLabel: "Model",
      selectModelOption: "— Select model —",
      deprecatedSuffix: " (deprecated)",
      reembedNotice:
        "You are changing the embedding model. After saving, run re-embedding below so existing sources can be retrieved. Previous vectors are kept so you can switch back anytime.",
      confirmReembed:
        "This will re-embed all sources across every classroom using the current model and may take a few minutes. Continue?",
      maintenanceTag: "Maintenance",
      reembedTitle: "Re-embed all sources",
      reembedDescription:
        "Reprocess all existing sources with the current embedding model. Old vectors are preserved so you can switch back immediately.",
      runningBtn: "Running",
      startBtn: "Start",
      summaryDone: (succeeded, total, failed) =>
        `Done · ${succeeded}/${total} succeeded${failed > 0 ? ` · ${failed} failed` : ""}`,
      chunksCount: (count) => `${count} chunks`,
      fatalErrorPrefix: "Fatal error",
    },
    agents: {
      activeTaglinePrefix: "Active",
      recheckingBtn: "Checking",
      recheckBtn: "Check again",
      activeBannerTitle: (label) => `Using ${label} for chat`,
      activeBannerDescription: (label) =>
        `Chat messages route through your local ${label} runtime. Studio artifacts and deep research still use your saved AI provider.`,
      disablingBtn: "Disabling",
      useApiProviderBtn: "Use API provider",
      statusActive: "Active",
      statusDetected: "Detected",
      statusNotInstalled: "Not installed",
      statusUnsupported: "Unsupported",
      installGuideLink: "Installation guide →",
      activeForChatCaption: "Active for chat",
      activatingBtn: "Activating",
      installFirstBtn: "Install first",
      comingSoonBtn: "Coming soon",
      useThisAgentBtn: "Use this agent",
      items: {
        claude: {
          tagline: "Anthropic's coding agent — reuses your existing CLI auth",
          notes:
            "Full support for chat, research, and Studio via the Claude Agent SDK. Requires `claude` CLI login on this machine.",
        },
        codex: {
          tagline: "Codex CLI via @openai/codex-sdk — sandboxed chat",
          notes:
            "Streams responses through the official Codex SDK in a non-interactive sandbox. Studio and research fall back to the AI SDK.",
        },
        copilot: {
          tagline: "`gh copilot` — coming in a future release",
          notes:
            "Not yet supported. `gh copilot` currently only suggests shell commands; chat will be integrated once `gh copilot chat` stabilizes.",
        },
      },
    },
    search: {
      dragAriaLabel: (label) => `Drag ${label} to reorder`,
      toggleAriaLabel: (label) => `Toggle ${label}`,
      badgeSaved: "Saved",
      badgeEnv: "Env var",
      badgeNotConfigured: "Not configured",
      sampleResultPrefix: (ms) => `✓ ${ms}ms — sample result:`,
      testFailedTitle: "✗ Connection test failed",
      testingBtn: "Testing…",
      testConnectionBtn: "Test connection",
      savingBtn: "Saving…",
      confirmDelete: (label) => `Remove the saved credential for ${label}?`,
      needHelpPrefix: "Need help?",
      zeroProvidersTitle: "No active web search providers",
      zeroProvidersDescription:
        "Deep research needs at least one provider to fetch live sources from the web. Enable a provider below and add an API key, or self-host SearxNG and enter its instance URL.",
      providerDescriptions: {
        tavily: "Search API purpose-built for AI agents and deep research.",
        exa: "Neural semantic search for articles, research papers, and web pages.",
        searxng:
          "Self-hosted metasearch engine — no third-party API key required.",
      },
      fieldLabels: {
        apiKey: "API Key",
        baseUrl: "Instance URL",
      },
      fieldHints: {
        tavily_apiKey: "Get a key at app.tavily.com. Starts with tvly-...",
        exa_apiKey: "Get a key at dashboard.exa.ai.",
        searxng_baseUrl:
          "Enable the JSON output format in SearxNG's settings.yml.",
      },
    },
  },
};

export function getSettingsCopy(locale: SettingsLocale): SettingsCopy {
  return copy[locale] ?? copy.vi;
}

/** @deprecated Use getSettingsCopy(useLocale().locale) in UI components. */
export const settingsCopy = copy.vi;

export function translateSettingsError(
  error: unknown,
  locale: SettingsLocale = "vi",
): string {
  const detail = error instanceof Error ? error.message : String(error);
  if (/network|fetch|failed to fetch/i.test(detail)) {
    return locale === "en"
      ? "Couldn't connect to the server. Check your network and try again."
      : "Không thể kết nối đến máy chủ. Vui lòng kiểm tra mạng rồi thử lại.";
  }
  if (/unauthorized|forbidden/i.test(detail)) {
    return locale === "en"
      ? "Your session has expired. Please sign in again."
      : "Phiên đăng nhập không còn hiệu lực. Vui lòng đăng nhập lại.";
  }
  if (
    /CREDENTIAL_DECRYPT_FAILED|unable to authenticate data|unsupported state/i.test(
      detail,
    )
  ) {
    return locale === "en"
      ? "The saved API key could not be read. Save the key again in Providers."
      : "Không thể đọc khóa API đã lưu. Vui lòng lưu lại khóa trong Nhà cung cấp AI.";
  }
  if (locale === "en") {
    return detail
      ? `Couldn't complete the action: ${detail}`
      : "Couldn't complete the action. Please try again.";
  }
  return detail
    ? `Không thể hoàn tất thao tác: ${detail}`
    : "Không thể hoàn tất thao tác. Vui lòng thử lại.";
}
