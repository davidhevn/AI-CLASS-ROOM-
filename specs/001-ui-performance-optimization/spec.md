# Feature Specification: UI/UX & Performance Optimization

**Feature Branch**: `[001-ui-performance-optimization]`

**Created**: 2026-09-15

**Status**: Draft

**Input**: User description: "giờ dùng các skill đó để cải thiện dự án phát triển hoặc cải thiện tính năng cũ hoặc giao diện hoặc tốc độ lên kế hoạch và implement"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Tối ưu hóa UI/UX Landing Page (Priority: P1)

Là một người dùng mới, tôi muốn trải nghiệm một trang Landing Page có thiết kế hiện đại, mượt mà (micro-animations) để cảm thấy tin tưởng và có hứng thú sử dụng nền tảng AI Class Room.

**Why this priority**: Ấn tượng đầu tiên rất quan trọng để thu hút sinh viên và giảng viên. Giao diện hiện tại cơ bản, cần một đợt nâng cấp giao diện (Pro Max) để trông chuyên nghiệp hơn.

**Independent Test**: Có thể kiểm thử trực quan bằng cách truy cập trang chủ `/` và kiểm tra các animation khi scroll, hover.

**Acceptance Scenarios**:
1. **Given** người dùng truy cập trang chủ, **When** cuộn trang, **Then** các khối tính năng (features) sẽ xuất hiện mượt mà (fade-in, slide-up).
2. **Given** người dùng rê chuột (hover) vào các nút CTA, **Then** nút CTA có hiệu ứng chuyển động hoặc glow effect.

---

### User Story 2 - Tối ưu hóa hiệu suất hiển thị (LCP, CLS) (Priority: P2)

Là một giảng viên/sinh viên truy cập bằng mạng yếu, tôi muốn ứng dụng tải trang nhanh chóng để không bị gián đoạn trải nghiệm học tập.

**Why this priority**: Cải thiện Core Web Vitals (đặc biệt LCP) giúp tăng trải nghiệm người dùng, đặc biệt trên thiết bị di động, và hỗ trợ SEO.

**Independent Test**: Kiểm tra điểm Lighthouse (Performance) phải tăng lên > 90.

**Acceptance Scenarios**:
1. **Given** người dùng tải trang, **When** trình duyệt render, **Then** LCP (Largest Contentful Paint) < 2.5s.
2. **Given** trang có hình ảnh/icon, **When** tải trang, **Then** không xảy ra Layout Shift (CLS < 0.1).

---

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: Hệ thống MUST tích hợp Framer Motion để tạo các hiệu ứng micro-animations mượt mà cho Frontend.
- **FR-002**: Hệ thống MUST tối ưu hóa các thành phần tĩnh (static assets) và preload các web fonts để giảm render blocking.
- **FR-003**: Giao diện MUST cải thiện theo nguyên tắc "UI/UX Pro Max" (Modern typography, glassmorphism, soft gradients) nhưng không làm hỏng layout cũ.
- **FR-004**: Code Frontend MUST được dọn dẹp (Clean Code), tách các component UI phức tạp trên `page.tsx` thành các components nhỏ trong `components/` để dễ bảo trì.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Cải thiện Lighthouse Performance Score lên trên 90 điểm.
- **SC-002**: Giảm thời gian tải trang ban đầu (Initial Load Time) thêm ít nhất 20%.
- **SC-003**: 100% các nút CTA (Call to Action) và Features section trên Landing Page đều có tương tác hover/scroll animation mượt mà.

## Assumptions

- Môi trường Next.js 16 App Router hiện tại tương thích hoàn toàn với Framer Motion.
- Việc thay đổi UI Landing Page không ảnh hưởng đến logic Authentication hiện có.
