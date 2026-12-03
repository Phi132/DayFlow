# DayFlow — Project Architecture & Engineering Rules (`PROJECT_RULES.md`)

> Tài liệu này là **Sườn Kiến Trúc (Architecture Constitution)** chính thức của dự án **DayFlow** (đồng bộ với [`.cursorrules`](./.cursorrules)), định nghĩa các tiêu chuẩn bắt buộc cho cả Đội ngũ Kỹ sư và AI Agent khi bảo trì hoặc mở rộng hệ thống.

---

## 1. Tech Stack & Monorepo Architecture

DayFlow vận hành theo kiến trúc **Fullstack Monorepo** gồm 3 tầng độc lập:

| Phân hệ | Công nghệ cốt lõi | Vai trò chính |
| :--- | :--- | :--- |
| **`/frontend`** | React 19, Vite 6, TypeScript, Tailwind CSS v4, Zustand, Framer Motion, React Router v7 | Giao diện Liquid Glassmorphism, quản lý state cục bộ, code-splitting (`React.lazy`), tương tác lịch trình thời gian thực. |
| **`/backend`** | Node.js, Express 5, TypeScript, `pg` Pool, JWT (`jsonwebtoken`), `bcryptjs`, OpenAI SDK | RESTful API, xác thực JWT, thuật toán Split Recurrence, điều phối AI **Navi** kèm bộ máy Fallback ngoại tuyến (`naviFallback.ts`). |
| **`/database`** | PostgreSQL 16 (Docker Compose cổng `5433:5432`) | Lưu trữ bền vững với `users` (`preferences` JSONB), `schedules`, `tasks` (hỗ trợ lặp vô hạn), và `task_exceptions` (lưu ngoại lệ từng ngày). |

---

## 2. Design Language (Ngôn ngữ Thiết kế)

1. **Serene Natural Landscape Background:**
   - **Light Mode:** Dải màu sương sớm & mặt nước dịu mát (`from-teal-50 via-emerald-50/50 to-blue-50`).
   - **Dark Mode:** Chiều sâu rừng thẳm & đại dương đêm (`from-teal-950 via-emerald-900/40 to-[#050B14]`).
   - **Vibrant Green & Blue Accents:** Sử dụng nhất quán tông **Cyan / Teal / Emerald** (`teal-400`, `emerald-500`, `cyan-500`) cho thanh tiến độ, chấm lịch thông minh (Smart Dots), nút hoàn thành và biểu tượng Navi.
2. **Liquid Glassmorphism & Specular Borders:**
   - Không dùng nền màu đặc phẳng (flat solid cards) hay đổ bóng đen gắt (harsh shadows).
   - Mọi bề mặt dùng bo góc mềm `rounded-3xl` (`24px`), viền bắt sáng siêu mảnh (`border-white/50 dark:border-white/10`) và ánh sáng nội vi (`inset 0 1px 1px rgba(255,255,255,0.45)`).
3. **Zero-Color Hover (Bắt buộc):**
   - **Cấm tuyệt đối** đổi màu nền (`hover:bg-*`) hoặc bật spotlight/glow chói mắt khi hover vào `TaskCard`.
   - Chỉ sử dụng phản hồi vật lý tĩnh lặng: `sm:hover:scale-[1.01]` kết hợp làm rõ nhẹ viền kính (`hover:border-white/50 dark:hover:border-white/20`) với `transition-transform duration-300 ease-out`.
4. **High-Contrast Typography:**
   - Chữ chính trên mặt kính luôn dùng đen tuyền lì (`text-slate-950`) ở Light Mode và trắng tinh (`dark:text-white`) ở Dark Mode để đảm bảo độ sắc nét tối đa.

---

## 3. Performance Rules (Quy tắc Hiệu năng & Mobile-First)

1. **Cấm lạm dụng `backdrop-blur` trên danh sách cuộn Mobile (Graceful Degradation):**
   - **Trên Mobile (`< 640px` / dưới breakpoint `sm`):** Loại bỏ hoàn toàn `backdrop-blur` khỏi `.glass-card`, `TaskCard`, `.glass-ghost` và các phần tử lặp trong danh sách dài. Thay thế bằng nền bán trong suốt độ phủ cao (`bg-white/80 dark:bg-black/60`) kết hợp viền bắt sáng để giữ thẩm mỹ kính mà **tốn 0% chi phí lấy mẫu blur khi vuốt**.
   - **Trên Desktop (`>= 640px` / từ `sm` trở lên):** Khôi phục đầy đủ `sm:backdrop-blur-xl` và `sm:bg-white/40 dark:sm:bg-black/40`.
   - **Phần tử Cố định (Sticky/Fixed):** Giữ `backdrop-blur-2xl` kèm `transform-gpu` **chỉ dành riêng** cho `Header.tsx` và `MobileBottomNav.tsx` (do không phải tính toán lại layout khi cuộn danh sách).
2. **Bắt buộc Hardware Acceleration (GPU Compositing):**
   - Các thẻ `.glass-card` và thanh trượt `.liquid-glass-pill` luôn kích hoạt `transform-gpu` (`translate3d(0,0,0)`), `backface-visibility: hidden` và `will-change-transform`.
   - Tắt hiệu ứng trôi vô hạn của các khối `blur(130px)` và `bg-fixed` trên màn hình nhỏ `< 640px`.
3. **Kỷ luật Animation (Cấm `transition-all`):**
   - **Cấm tuyệt đối** sử dụng `transition-all` chung chung trên thẻ danh sách hoặc tab chuyển ngày. Chỉ animate hai thuộc tính thân thiện với GPU là `transform` và `opacity` (cùng `border-color` nhẹ khi cần).
   - Trong Framer Motion, thẻ `TaskCard` bắt buộc dùng `layout="position"` (không dùng `layout` thuần) và bọc `React.memo` kèm callback `useCallback` ổn định từ `TimelineList.tsx` để tránh re-render dây chuyền.
   - Mọi `layoutId` chia sẻ giữa cây giao diện Desktop và Mobile phải được cô lập bằng `<LayoutGroup id={useId()}>`.

---

## 4. AI Integration Philosophy ("Copilot, Not Dictator")

1. **Manual-First Structured UI (`DynamicBlueprintForm.tsx`):**
   - Mỗi Danh mục (`Category`) định nghĩa một `aiTemplate` (`checklist`, `workout`, `diet`, `pomodoro`, `custom`).
   - Người dùng luôn có toàn quyền tự nhập/sửa/xóa chi tiết công việc qua Form trực quan tương ứng với từng Blueprint ngay trong `TaskModal.tsx` và `NaviExpansionPanel.tsx`.
2. **On-Demand AI Copilot:**
   - AI (**Navi**) **không bao giờ tự ý ghi đè** dữ liệu người dùng đã nhập.
   - Navi chỉ kích hoạt khi:
     - Người dùng chủ động bấm nút **"🪄 Nhờ Navi điền giúp"** (`POST /api/navi/generate-preview`) để điền nháp vào Form;
     - Người dùng để trống hoàn toàn phần chi tiết khi lưu công việc mới; hoặc
     - Người dùng bấm **"Đổi gợi ý"** trực tiếp trên thẻ công việc.

---

## 5. Data Integrity (Bảo toàn Lịch sử — Split Recurrence)

Hệ thống lịch lặp hàng tuần (`recurrence_rule = 'weekly'`) tuân thủ nghiêm ngặt mô hình **Google Calendar Split Recurrence** trong `scheduleService.ts`:

- **Không bao giờ ghi đè quá khứ:** Mọi thao tác sửa/xóa lịch lặp ở hiện tại hoặc tương lai tuyệt đối không làm biến đổi dữ liệu các ngày trong quá khứ.
- **`this_event_only` (Chỉ sự kiện này):** Ghi nhận bản ghi ngoại lệ vào bảng `task_exceptions` theo cặp khóa `(task_id, exception_date)` (trạng thái hoàn thành, ẩn/xóa, hoặc ghi đè giờ/tiêu đề/`ai_details`).
- **`this_and_future` (Sự kiện này và các sự kiện tiếp theo):**
  - Đóng chuỗi cũ bằng cách cập nhật `end_date = occurrence_date - 1 day` trên dòng `tasks` gốc (giữ nguyên toàn bộ lịch sử trước ngày sửa).
  - Nếu là thao tác chỉnh sửa, tạo một dòng `tasks` mới bắt đầu từ `start_date = occurrence_date` mang thông tin mới.
