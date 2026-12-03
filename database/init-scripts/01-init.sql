-- ============================================================================
-- DayFlow PostgreSQL Schema — Stage 4: History-Preserving Recurrence (Google Calendar Style)
-- Run fresh: docker compose down -v && docker compose up -d
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. USERS TABLE
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name VARCHAR(120) NOT NULL,
  preferences JSONB NOT NULL DEFAULT '{
    "workStart": "08:30",
    "workEnd": "18:00",
    "interests": ["Tập thể dục", "Đọc sách", "Học tiếng Nhật", "Ẩm thực Healthy"],
    "bio": "Nhân viên văn phòng yêu thích sống tối giản và cân bằng công việc - sức khỏe.",
    "categories": [
      { "id": "work", "name": "Công việc", "color": "#3B82F6", "icon": "Briefcase", "aiTemplate": "checklist" },
      { "id": "health", "name": "Sức khỏe", "color": "#10B981", "icon": "Heart", "aiTemplate": "workout" },
      { "id": "diet", "name": "Ăn uống", "color": "#F59E0B", "icon": "Utensils", "aiTemplate": "diet" },
      { "id": "study", "name": "Học tập", "color": "#8B5CF6", "icon": "BookOpen", "aiTemplate": "pomodoro" }
    ]
  }'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. SCHEDULES TABLE (Logical day container)
CREATE TABLE IF NOT EXISTS schedules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_schedules_user_date UNIQUE (user_id, date)
);

-- 3. TASKS TABLE (Supports start_date -> end_date recurring series)
CREATE TABLE IF NOT EXISTS tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  schedule_id UUID NULL REFERENCES schedules(id) ON DELETE SET NULL,
  start_date DATE NOT NULL,
  end_date DATE NULL, -- NULL = repeats infinitely when recurrence_rule = 'weekly'
  time VARCHAR(10) NOT NULL,
  duration_minutes INT NOT NULL DEFAULT 45,
  title VARCHAR(255) NOT NULL,
  category VARCHAR(64) NOT NULL CHECK (length(trim(category)) > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed')),
  notes TEXT,
  recurrence_rule VARCHAR(32) NOT NULL DEFAULT 'none' CHECK (recurrence_rule IN ('none', 'weekly')),
  navi_variant INT NOT NULL DEFAULT 0,
  ai_details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. TASK_EXCEPTIONS TABLE (Single-day cancellations, overrides & per-occurrence completion)
CREATE TABLE IF NOT EXISTS task_exceptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  exception_date DATE NOT NULL,
  is_cancelled BOOLEAN NOT NULL DEFAULT true,
  override_task_id UUID NULL REFERENCES tasks(id) ON DELETE SET NULL,
  completed_override BOOLEAN NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_task_exception_date UNIQUE (task_id, exception_date)
);

-- PERFORMANCE INDEXES
CREATE INDEX IF NOT EXISTS idx_tasks_user_dates ON tasks (user_id, start_date, end_date);
CREATE INDEX IF NOT EXISTS idx_tasks_recurrence ON tasks (user_id, recurrence_rule);
CREATE INDEX IF NOT EXISTS idx_task_exceptions_lookup ON task_exceptions (task_id, exception_date);
CREATE INDEX IF NOT EXISTS idx_tasks_ai_details_gin ON tasks USING GIN (ai_details);

-- ============================================================================
-- SEED 7-DAY RECURRING OFFICE WORKER SCHEDULE (Starts 2 weeks ago -> Infinite)
-- Demo Account: demo@dayflow.app / dayflow123
-- ============================================================================

DO $$
DECLARE
  v_user_id UUID;
  -- Start recurring series 2 weeks before current week's Monday so past weeks have history!
  v_series_monday DATE := (date_trunc('week', CURRENT_DATE)::date - INTERVAL '14 days')::date;
  v_day_offset INT;
  v_start_dt DATE;
  v_breakfast_json JSONB;
  v_workout_json JSONB;
  v_study_json JSONB;
  v_morning_json JSONB;
  v_work_json JSONB;
  v_commute_json JSONB;
BEGIN
  DELETE FROM users WHERE email = 'demo@dayflow.app';

  INSERT INTO users (email, password_hash, name, preferences)
  VALUES (
    'demo@dayflow.app',
    crypt('dayflow123', gen_salt('bf', 10)),
    'Thành Phi',
    '{
      "workStart": "08:30",
      "workEnd": "18:00",
      "interests": ["Gym & Chạy bộ", "Học tiếng Nhật", "Nấu ăn Healthy", "Đọc sách công nghệ"],
      "bio": "Nhân viên văn phòng theo đuổi lối sống tối giản và hiệu suất cao.",
      "categories": [
        { "id": "work", "name": "Công việc", "color": "#3B82F6", "icon": "Briefcase", "aiTemplate": "checklist" },
        { "id": "health", "name": "Sức khỏe", "color": "#10B981", "icon": "Heart", "aiTemplate": "workout" },
        { "id": "diet", "name": "Ăn uống", "color": "#F59E0B", "icon": "Utensils", "aiTemplate": "diet" },
        { "id": "study", "name": "Học tập", "color": "#8B5CF6", "icon": "BookOpen", "aiTemplate": "pomodoro" }
      ]
    }'::jsonb
  )
  RETURNING id INTO v_user_id;

  v_morning_json := '{
    "type": "work",
    "mode": "Morning Ritual — Khởi động tỉnh táo",
    "checklist": [
      "Uống 350ml nước lọc ấm ngay sau khi thức dậy",
      "Vệ sinh cá nhân & skincare tối giản 5 phút",
      "Đón ánh sáng tự nhiên và giãn nhẹ vai gáy",
      "Rà soát 3 ưu tiên quan trọng nhất trong ngày trên DayFlow"
    ],
    "energyTip": "Tránh cầm điện thoại lướt tin tức trong 15 phút đầu ngày.",
    "naviTip": "Một buổi sáng có trật tự giúp hiệu suất cả ngày tăng hơn 30%."
  }'::jsonb;

  v_work_json := '{
    "type": "work",
    "mode": "Deep Work Văn phòng (08:30 – 18:00)",
    "checklist": [
      "08:30 – 10:30: Xử lý đầu việc quan trọng & khó nhất",
      "10:30 – 12:00: Họp team, trả lời email & đồng bộ tiến độ",
      "13:30 – 16:00: Phiên tập trung sâu buổi chiều",
      "16:00 – 18:00: Review công việc, tổng kết báo cáo & dọn inbox"
    ],
    "energyTip": "Đứng dậy đi lại 5 phút sau mỗi 60 phút ngồi máy tính.",
    "naviTip": "Áp dụng quy tắc 20-20-20 bảo vệ mắt và uống đủ 2 lít nước."
  }'::jsonb;

  v_commute_json := '{
    "type": "work",
    "mode": "Shutdown Ritual — Tan làm & Tái tạo năng lượng",
    "checklist": [
      "Đóng các tab công việc và ghi lại việc còn dang dở cho ngày mai",
      "Nghe podcast hoặc playlist nhạc nhẹ trên đường về",
      "Thay đồ thoải mái và uống 1 ly nước lọc để chuyển chế độ nghỉ ngơi"
    ],
    "energyTip": "Tách biệt ranh giới công việc sau 18:00 giúp giảm stress rõ rệt.",
    "naviTip": "Bạn đã hoàn thành ngày làm việc — giờ là thời gian cho bản thân."
  }'::jsonb;

  -- Create infinite weekly recurring series for each day of the week (T2 -> CN)
  FOR v_day_offset IN 0..6 LOOP
    v_start_dt := v_series_monday + v_day_offset;

    v_breakfast_json := CASE v_day_offset
      WHEN 0 THEN '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Bánh mì nguyên cám trứng chần & bơ nghiền","calories":440,"macros":{"protein":24,"carbs":38,"fat":21},"prepTime":"10 phút","ingredients":["2 lát bánh mì nguyên cám nướng","2 quả trứng chần lòng đào","1/2 quả bơ sáp nghiền tiêu đen","1 ly cà phê đen không đường"],"naviTip":"Khởi đầu Thứ 2 giàu chất béo tốt giúp não bộ minh mẫn."}'::jsonb
      WHEN 1 THEN '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Yến mạch qua đêm sữa chua Hy Lạp & Việt quất","calories":395,"macros":{"protein":26,"carbs":46,"fat":11},"prepTime":"5 phút","ingredients":["50g yến mạch cán dẹt","120g sữa chua Hy Lạp không đường","1 thìa hạt chia & hạnh nhân lát","50g việt quất tươi"],"naviTip":"Nhanh gọn 5 phút, giàu chất xơ no lâu tới trưa."}'::jsonb
      WHEN 2 THEN '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Phở gà ta ức lọc ít bánh & nhiều rau thơm","calories":460,"macros":{"protein":35,"carbs":52,"fat":10},"prepTime":"15 phút","ingredients":["130g ức gà ta xé phay không da","120g bánh phở tươi","Nước dùng trong vớt sạch mỡ","Hành lá, giá trụng & chanh tươi"],"naviTip":"Đậm đà chuẩn vị Việt với 35g Protein nạc."}'::jsonb
      WHEN 3 THEN '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Trứng cuộn rau chân vịt & khoai lang mật hấp","calories":410,"macros":{"protein":25,"carbs":42,"fat":15},"prepTime":"10 phút","ingredients":["3 quả trứng gà","1 nắm cải bó xôi & nấm đùi gà","1 củ khoai lang mật nhỏ (150g)","5 quả cà chua bi"],"naviTip":"Tinh bột chậm giúp ổn định đường huyết suốt buổi sáng."}'::jsonb
      WHEN 4 THEN '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Sandwich cá ngừ áp chảo & salad xà lách giòn","calories":450,"macros":{"protein":32,"carbs":40,"fat":16},"prepTime":"10 phút","ingredients":["2 lát bánh mì đen","100g cá ngừ ngâm nước lọc","Xà lách romain, dưa chuột, cà chua","1 thìa sốt sữa chua mù tạt"],"naviTip":"Bổ sung Omega-3 cho Thứ 6 tràn đầy năng lượng."}'::jsonb
      WHEN 5 THEN '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Bún bò Huế thanh nhẹ ít mỡ & nhiều rau sống","calories":510,"macros":{"protein":34,"carbs":58,"fat":14},"prepTime":"15 phút","ingredients":["120g thịt bắp bò thái mỏng","150g bún sợi vừa","Rau muống chẻ, hoa chuối, giá sống","Nước dùng sả thanh nhẹ"],"naviTip":"Cuối tuần thưởng thức một bát bún đậm vị mà vẫn cân đối."}'::jsonb
      ELSE '{"type":"diet","mealPeriod":"Bữa sáng","mealName":"Pancake chuối yến mạch mật ong & trà hoa cúc","calories":420,"macros":{"protein":20,"carbs":54,"fat":12},"prepTime":"15 phút","ingredients":["1 quả chuối chín nghiền","45g bột yến mạch + 2 quả trứng","1 thìa mật ong rừng & dâu tây","1 tách trà hoa cúc ấm"],"naviTip":"Bữa sáng Chủ Nhật thư thái, ngọt tự nhiên."}'::jsonb
    END;

    v_workout_json := jsonb_build_object(
      'type', 'health',
      'summary', 'Giáo án 7 ngày xoay vòng chuẩn văn phòng',
      'activeDayIndex', v_day_offset,
      'caloriesBurnEstimate', CASE WHEN v_day_offset = 6 THEN 160 WHEN v_day_offset = 3 THEN 310 ELSE 410 END,
      'naviTip', 'Khởi động kỹ khớp vai và hông 5 phút trước khi tập để giải tỏa căng cơ văn phòng.',
      'weeklyPlan', '[
        {"dayLabel":"T2","dayFull":"Thứ Hai","focus":"Ngực & Tay sau (Push)","duration":"45 phút","intensity":"Cao","exercises":[{"name":"Barbell / Dumbbell Bench Press","sets":4,"reps":"8–10 reps","rest":"90s"},{"name":"Incline Dumbbell Press","sets":3,"reps":"10–12 reps","rest":"75s"},{"name":"Cable Chest Fly","sets":3,"reps":"12–15 reps","rest":"60s"},{"name":"Tricep Rope Pushdown","sets":3,"reps":"12–15 reps","rest":"60s"}]},
        {"dayLabel":"T3","dayFull":"Thứ Ba","focus":"Lưng & Tay trước (Pull)","duration":"45 phút","intensity":"Cao","exercises":[{"name":"Lat Pulldown / Pull-ups","sets":4,"reps":"10–12 reps","rest":"90s"},{"name":"Seated Cable Row","sets":4,"reps":"10–12 reps","rest":"75s"},{"name":"Face Pull (Mở vai gù)","sets":3,"reps":"15 reps","rest":"60s"},{"name":"Dumbbell Bicep Curl","sets":3,"reps":"12 reps","rest":"60s"}]},
        {"dayLabel":"T4","dayFull":"Thứ Tư","focus":"Chân & Mông (Legs)","duration":"50 phút","intensity":"Cao","exercises":[{"name":"Goblet / Barbell Squat","sets":4,"reps":"8–10 reps","rest":"90s"},{"name":"Romanian Deadlift (RDL)","sets":4,"reps":"10 reps","rest":"90s"},{"name":"Walking Lunges","sets":3,"reps":"12 bước/chân","rest":"75s"},{"name":"Standing Calf Raise","sets":3,"reps":"15–20 reps","rest":"45s"}]},
        {"dayLabel":"T5","dayFull":"Thứ Năm","focus":"Cardio & Core","duration":"40 phút","intensity":"Trung bình","exercises":[{"name":"Chạy bộ Zone 2 / Đi bộ dốc 12%","sets":1,"reps":"25 phút","rest":"—"},{"name":"Plank Giữ Trụ","sets":3,"reps":"60 giây","rest":"45s"},{"name":"Dead Bug Core Stability","sets":3,"reps":"16 reps","rest":"45s"}]},
        {"dayLabel":"T6","dayFull":"Thứ Sáu","focus":"Vai & Thân trên","duration":"45 phút","intensity":"Cao","exercises":[{"name":"Overhead Shoulder Press","sets":4,"reps":"8–10 reps","rest":"90s"},{"name":"Dumbbell Lateral Raise","sets":4,"reps":"12–15 reps","rest":"60s"},{"name":"Single-Arm Dumbbell Row","sets":3,"reps":"12 reps/bên","rest":"60s"}]},
        {"dayLabel":"T7","dayFull":"Thứ Bảy","focus":"HIIT & Vận động ngoài trời","duration":"45 phút","intensity":"Cao","exercises":[{"name":"Chạy bộ công viên 5km","sets":1,"reps":"30 phút","rest":"—"},{"name":"Kettlebell Swing / Push-up","sets":3,"reps":"15 reps","rest":"60s"},{"name":"Giãn cơ toàn thân","sets":1,"reps":"10 phút","rest":"—"}]},
        {"dayLabel":"CN","dayFull":"Chủ Nhật","focus":"Phục hồi & Yoga","duration":"35 phút","intensity":"Nhẹ","exercises":[{"name":"Foam Rolling Lưng & Đùi","sets":1,"reps":"10 phút","rest":"—"},{"name":"Yoga Flow Mở Khớp","sets":1,"reps":"20 phút","rest":"—"},{"name":"Box Breathing (4-4-4-4)","sets":5,"reps":"5 nhịp","rest":"—"}]}
      ]'::jsonb
    );

    v_study_json := CASE
      WHEN v_day_offset IN (0, 2, 4) THEN '{"type":"study","topic":"Học tiếng Nhật — Pomodoro 45 phút","totalMinutes":45,"goal":"15 từ mới + 2 mẫu ngữ pháp + luyện nghe","segments":[{"id":"jp-1","phase":"Từ vựng & Kanji","durationMinutes":15,"description":"Ôn 15 thẻ Flashcard theo Spaced Repetition và viết 3 chữ Kanji mới.","technique":"Active Recall"},{"id":"jp-2","phase":"Ngữ pháp trọng tâm","durationMinutes":20,"description":"Học 2 mẫu ngữ pháp mới và đặt 4 câu ví dụ thực tế.","technique":"Contextual Output"},{"id":"jp-3","phase":"Luyện nghe Shadowing","durationMinutes":10,"description":"Nghe 1 đoạn hội thoại NHK Easy và nhại theo ngữ điệu bản xứ.","technique":"Shadowing"}],"naviTip":"Nghỉ 5 phút sau 45 phút học để não củng cố trí nhớ dài hạn."}'::jsonb
      WHEN v_day_offset IN (1, 3) THEN '{"type":"study","topic":"Đọc sách chuyên môn & Thư giãn","totalMinutes":45,"goal":"Đọc 20 trang sách và đúc kết 3 bài học","segments":[{"id":"rd-1","phase":"Đọc tập trung","durationMinutes":25,"description":"Đọc 1 chương sách kỹ năng chuyên môn không gián đoạn.","technique":"Deep Reading"},{"id":"rd-2","phase":"Ghi chú Feynman","durationMinutes":10,"description":"Tóm tắt 3 ý quan trọng nhất bằng ngôn từ của bạn.","technique":"Feynman Note"},{"id":"rd-3","phase":"Wind Down","durationMinutes":10,"description":"Thả lỏng mắt, nghe nhạc nhẹ chuẩn bị giấc ngủ sâu.","technique":"Wind Down"}],"naviTip":"Ánh sáng ấm buổi tối giúp dễ ngủ hơn."}'::jsonb
      ELSE '{"type":"study","topic":"Cuối tuần: Giải trí & Weekly Review","totalMinutes":60,"goal":"Tái tạo năng lượng và lên kế hoạch tuần mới","segments":[{"id":"wk-1","phase":"Hobby yêu thích","durationMinutes":35,"description":"Xem phim, chơi nhạc hoặc trò chuyện cùng người thân.","technique":"Mindful Leisure"},{"id":"wk-2","phase":"Weekly Review","durationMinutes":15,"description":"Nhìn lại tuần qua trên DayFlow và tinh chỉnh lịch tuần tới.","technique":"Weekly Reset"},{"id":"wk-3","phase":"Chuẩn bị không gian","durationMinutes":10,"description":"Dọn góc làm việc gọn gàng cho sáng Thứ 2.","technique":"Mise en place"}],"naviTip":"15 phút Weekly Review giúp giảm 50% áp lực đầu tuần."}'::jsonb
    END;

    IF v_day_offset <= 4 THEN
      INSERT INTO tasks (user_id, start_date, end_date, time, duration_minutes, title, category, status, notes, recurrence_rule, navi_variant, ai_details)
      VALUES
        (v_user_id, v_start_dt, NULL, '06:30', 30, 'Vệ sinh cá nhân & Khởi động', 'work', 'pending', 'Uống nước ấm, đón nắng và sẵn sàng ngày mới', 'weekly', 0, v_morning_json),
        (v_user_id, v_start_dt, NULL, '07:00', 30, 'Ăn sáng lành mạnh', 'diet', 'pending', 'Thực đơn đa dạng mỗi ngày', 'weekly', v_day_offset, v_breakfast_json),
        (v_user_id, v_start_dt, NULL, '08:30', 570, 'Đi làm — Phiên Deep Work', 'work', 'pending', 'Khung giờ hành chính 08:30 – 18:00 (T2–T6)', 'weekly', 0, v_work_json),
        (v_user_id, v_start_dt, NULL, '18:00', 45, 'Tan làm & Thư giãn chuyển ca', 'work', 'pending', 'Khép lại công việc, di chuyển về nhà', 'weekly', 0, v_commute_json),
        (v_user_id, v_start_dt, NULL, '19:30', 50, 'Tập thể dục — Giáo án xoay vòng', 'health', 'pending', 'Giáo án 7 ngày xoay vòng T2–CN', 'weekly', 0, v_workout_json),
        (v_user_id, v_start_dt, NULL, '20:30', 60, 'Học tập & Giải trí buổi tối', 'study', 'pending', 'Pomodoro tập trung & thư giãn', 'weekly', 0, v_study_json);
    ELSE
      INSERT INTO tasks (user_id, start_date, end_date, time, duration_minutes, title, category, status, notes, recurrence_rule, navi_variant, ai_details)
      VALUES
        (v_user_id, v_start_dt, NULL, '07:30', 30, 'Vệ sinh cá nhân & Thư giãn sáng', 'work', 'pending', 'Buổi sáng cuối tuần thong thả', 'weekly', 0, v_morning_json),
        (v_user_id, v_start_dt, NULL, '08:00', 45, 'Ăn sáng cuối tuần & Cà phê', 'diet', 'pending', 'Bữa sáng cuối tuần chất lượng', 'weekly', v_day_offset, v_breakfast_json),
        (v_user_id, v_start_dt, NULL, '17:00', 50, 'Tập thể dục / Phục hồi cuối tuần', 'health', 'pending', 'Vận động ngoài trời & giãn cơ', 'weekly', 0, v_workout_json),
        (v_user_id, v_start_dt, NULL, '20:30', 60, 'Giải trí & Chuẩn bị tuần mới', 'study', 'pending', 'Hobby & Weekly Review', 'weekly', 0, v_study_json);
    END IF;
  END LOOP;
END $$;
