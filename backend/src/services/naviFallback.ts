import {
  DietExpansion,
  HealthExpansion,
  NaviExpansion,
  StudyExpansion,
  TaskCategory,
  TaskDTO,
  WorkExpansion,
  WorkoutDayPlan,
} from '../types';

export interface ParsedTaskSeed {
  title: string;
  date: string;
  startTime: string;
  durationMinutes: number;
  category: TaskCategory;
  notes?: string;
}

const WEEKLY_WORKOUT_VARIANTS: WorkoutDayPlan[][] = [
  [
    {
      dayLabel: 'T2',
      dayFull: 'Thứ Hai',
      focus: 'Ngực & Tay sau (Push)',
      duration: '55 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Barbell Bench Press (Đẩy ngực ngang)', sets: 4, reps: '8–10 reps', rest: '90s' },
        { name: 'Incline Dumbbell Press (Đẩy ngực trên)', sets: 3, reps: '10–12 reps', rest: '75s' },
        { name: 'Cable Chest Fly (Ép ngực cáp)', sets: 3, reps: '12–15 reps', rest: '60s' },
        { name: 'Tricep Rope Pushdown', sets: 3, reps: '12–15 reps', rest: '60s' },
      ],
    },
    {
      dayLabel: 'T3',
      dayFull: 'Thứ Ba',
      focus: 'Lưng & Tay trước (Pull)',
      duration: '55 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Pull-ups / Lat Pulldown (Kéo xô)', sets: 4, reps: '8–12 reps', rest: '90s' },
        { name: 'Seated Cable Row', sets: 4, reps: '10–12 reps', rest: '75s' },
        { name: 'Face Pull (Vai sau)', sets: 3, reps: '15 reps', rest: '60s' },
        { name: 'EZ-Bar Bicep Curl', sets: 3, reps: '10–12 reps', rest: '60s' },
      ],
    },
    {
      dayLabel: 'T4',
      dayFull: 'Thứ Tư',
      focus: 'Chân & Mông (Legs)',
      duration: '60 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Barbell Back Squat', sets: 4, reps: '6–8 reps', rest: '120s' },
        { name: 'Romanian Deadlift (RDL)', sets: 4, reps: '10 reps', rest: '90s' },
        { name: 'Bulgarian Split Squat', sets: 3, reps: '10 reps/chân', rest: '75s' },
        { name: 'Standing Calf Raise', sets: 4, reps: '15–20 reps', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T5',
      dayFull: 'Thứ Năm',
      focus: 'Cardio & Core (Đốt mỡ)',
      duration: '40 phút',
      intensity: 'Trung bình',
      exercises: [
        { name: 'Incline Treadmill Walk (Dốc 12%)', sets: 1, reps: '20 phút', rest: '—' },
        { name: 'Hanging Leg Raise', sets: 3, reps: '12–15 reps', rest: '45s' },
        { name: 'Plank Giữ Trụ', sets: 3, reps: '60 giây', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T6',
      dayFull: 'Thứ Sáu',
      focus: 'Vai & Thân trên (Upper)',
      duration: '50 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Overhead Shoulder Press', sets: 4, reps: '8–10 reps', rest: '90s' },
        { name: 'Dumbbell Lateral Raise', sets: 4, reps: '12–15 reps', rest: '60s' },
        { name: 'Incline Dumbbell Row', sets: 3, reps: '10–12 reps', rest: '75s' },
      ],
    },
    {
      dayLabel: 'T7',
      dayFull: 'Thứ Bảy',
      focus: 'HIIT & Toàn thân',
      duration: '45 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Kettlebell Swing', sets: 4, reps: '15 reps', rest: '60s' },
        { name: 'Goblet Squat', sets: 3, reps: '12 reps', rest: '60s' },
        { name: 'Burpee Sprint Intervals', sets: 5, reps: '30s/30s', rest: '30s' },
      ],
    },
    {
      dayLabel: 'CN',
      dayFull: 'Chủ Nhật',
      focus: 'Phục hồi chủ động & Giãn cơ',
      duration: '30 phút',
      intensity: 'Nhẹ',
      exercises: [
        { name: 'Foam Rolling Toàn thân', sets: 1, reps: '10 phút', rest: '—' },
        { name: 'Yoga Flow Mở Khớp Hông & Vai', sets: 1, reps: '15 phút', rest: '—' },
      ],
    },
  ],
  [
    {
      dayLabel: 'T2',
      dayFull: 'Thứ Hai',
      focus: 'Full Body Strength A',
      duration: '50 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Dumbbell Goblet Squat', sets: 4, reps: '10–12 reps', rest: '75s' },
        { name: 'Dumbbell Bench Press', sets: 4, reps: '12 reps', rest: '60s' },
        { name: 'Single-Arm Dumbbell Row', sets: 3, reps: '12 reps/bên', rest: '60s' },
      ],
    },
    {
      dayLabel: 'T3',
      dayFull: 'Thứ Ba',
      focus: 'Zone 2 Running & Mobility',
      duration: '40 phút',
      intensity: 'Trung bình',
      exercises: [
        { name: 'Chạy bộ nhịp tim Zone 2', sets: 1, reps: '30 phút', rest: '—' },
        { name: 'Giãn cơ bắp chân & gân kheo', sets: 2, reps: '5 phút', rest: '—' },
      ],
    },
    {
      dayLabel: 'T4',
      dayFull: 'Thứ Tư',
      focus: 'Upper Body Hypertrophy',
      duration: '50 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Incline Machine Chest Press', sets: 4, reps: '10 reps', rest: '75s' },
        { name: 'Wide-Grip Lat Pulldown', sets: 4, reps: '10–12 reps', rest: '75s' },
        { name: 'Cable Lateral Raise', sets: 3, reps: '15 reps', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T5',
      dayFull: 'Thứ Năm',
      focus: 'Core & Pilates Flow',
      duration: '35 phút',
      intensity: 'Trung bình',
      exercises: [
        { name: 'Hollow Body Hold', sets: 3, reps: '40 giây', rest: '45s' },
        { name: 'Bicycle Crunch Chậm', sets: 3, reps: '20 reps', rest: '45s' },
        { name: 'Side Plank Dip', sets: 3, reps: '12 reps/bên', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T6',
      dayFull: 'Thứ Sáu',
      focus: 'Lower Body Power',
      duration: '55 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Trap Bar Deadlift', sets: 4, reps: '6–8 reps', rest: '120s' },
        { name: 'Walking Lunges', sets: 3, reps: '12 bước/chân', rest: '75s' },
        { name: 'Leg Curl Machine', sets: 3, reps: '12–15 reps', rest: '60s' },
      ],
    },
    {
      dayLabel: 'T7',
      dayFull: 'Thứ Bảy',
      focus: 'Cardio Đạp xe / Bơi lội',
      duration: '45 phút',
      intensity: 'Trung bình',
      exercises: [
        { name: 'Đạp xe kháng lực Interval', sets: 6, reps: '3p nhanh / 2p chậm', rest: '—' },
        { name: 'Cool-down & Stretching', sets: 1, reps: '10 phút', rest: '—' },
      ],
    },
    {
      dayLabel: 'CN',
      dayFull: 'Chủ Nhật',
      focus: 'Đi bộ thư giãn 8.000 bước',
      duration: '45 phút',
      intensity: 'Nhẹ',
      exercises: [
        { name: 'Đi bộ ngoài trời', sets: 1, reps: '40 phút', rest: '—' },
        { name: 'Giãn cột sống Cat-Cow', sets: 2, reps: '10 nhịp', rest: '—' },
      ],
    },
  ],
];

const MEAL_POOLS: Record<
  NonNullable<DietExpansion['mealPeriod']>,
  Omit<DietExpansion, 'type' | 'mealPeriod'>[]
> = {
  'Bữa sáng': [
    {
      mealName: 'Bánh mì nguyên cám trứng chần & bơ nghiền',
      calories: 440,
      macros: { protein: 24, carbs: 38, fat: 21 },
      prepTime: '12 phút',
      ingredients: [
        '2 lát bánh mì nguyên cám nướng giòn',
        '2 quả trứng gà ta chần lòng đào',
        '1/2 quả bơ sáp nghiền + chút tiêu đen',
        '1 ly cà phê đen không đường hoặc trà xanh',
      ],
      naviTip: 'Chất béo tốt và protein giúp giữ năng lượng ổn định suốt buổi sáng.',
    },
    {
      mealName: 'Yến mạch qua đêm sữa chua Hy Lạp & Việt quất',
      calories: 390,
      macros: { protein: 26, carbs: 48, fat: 10 },
      prepTime: '5 phút',
      ingredients: [
        '50g yến mạch cán dẹt',
        '120g sữa chua Hy Lạp không đường',
        '1 thìa hạt chia + 15g hạnh nhân lát',
        '50g việt quất hoặc chuối cắt lát',
      ],
      naviTip: 'Chất xơ Beta-glucan hỗ trợ tiêu hóa và phục hồi cơ sau buổi tập sáng.',
    },
    {
      mealName: 'Phở gà ta ức lọc ít bánh & nhiều rau thơm',
      calories: 460,
      macros: { protein: 35, carbs: 52, fat: 11 },
      prepTime: '15 phút',
      ingredients: [
        '130g ức gà ta xé phay không da',
        '120g bánh phở tươi',
        'Nước dùng xương gà trong vớt sạch váng mỡ',
        'Hành lá, ngò gai, giá trụng & chanh tươi',
      ],
      naviTip: 'Đậm đà chuẩn vị Việt với 35g Protein nạc cho cơ bắp!',
    },
  ],
  'Bữa trưa': [
    {
      mealName: 'Cơm gạo lứt cá hồi áp chảo sốt teriyaki & bông cải xanh',
      calories: 590,
      macros: { protein: 42, carbs: 55, fat: 22 },
      prepTime: '20 phút',
      ingredients: [
        '160g phi lê cá hồi Na Uy áp chảo',
        '1 bát cơm gạo lứt dẻo (150g)',
        '120g bông cải xanh & đậu cove luộc',
        '1 thìa sốt teriyaki ít đường + mè rang',
      ],
      naviTip: 'Omega-3 từ cá hồi giúp tăng cường tập trung não bộ buổi chiều.',
    },
    {
      mealName: 'Ức gà sốt mật ong mù tạt, salad bắp cải tím & khoai tây nướng',
      calories: 540,
      macros: { protein: 46, carbs: 50, fat: 15 },
      prepTime: '18 phút',
      ingredients: [
        '180g ức gà áp chảo mềm mọng',
        '150g khoai tây bi nướng rosemary',
        'Salad bắp cải tím, xà lách romain, sốt mè rang',
        '1 thìa nhỏ mù tạt mật ong',
      ],
      naviTip: '46g Protein nạc cực kỳ lý tưởng cho ngày có lịch tập nặng.',
    },
  ],
  'Bữa tối': [
    {
      mealName: 'Salad tôm sú nướng bơ tỏi & quinoa ngũ sắc',
      calories: 450,
      macros: { protein: 38, carbs: 36, fat: 16 },
      prepTime: '15 phút',
      ingredients: [
        '160g tôm sú bóc vỏ áp chảo bơ tỏi',
        '80g hạt quinoa nấu chín',
        'Xà lách xoăn, cà chua bi, dưa chuột, 1/4 quả bơ',
        'Sốt dầu olive chanh leo nhẹ nhàng',
      ],
      naviTip: 'Bữa tối thanh nhẹ, dễ tiêu hóa giúp bạn ngủ sâu giấc hơn.',
    },
    {
      mealName: 'Canh rong biển đậu phụ thịt bằm & cá thu kho gừng',
      calories: 490,
      macros: { protein: 39, carbs: 42, fat: 17 },
      prepTime: '20 phút',
      ingredients: [
        '120g cá thu Nhật áp chảo kho gừng nhạt',
        '1 bát canh rong biển đậu phụ non + 50g thịt nạc bằm',
        '1/2 bát cơm gạo lứt',
        'Rau muống luộc chấm tương tỏi',
      ],
      naviTip: 'Đậu phụ non và rong biển giàu magie giúp thư giãn hệ thần kinh buổi tối.',
    },
  ],
  'Bữa phụ': [
    {
      mealName: 'Sinh tố chuối bơ đậu phộng & hạt chia',
      calories: 260,
      macros: { protein: 12, carbs: 30, fat: 10 },
      prepTime: '5 phút',
      ingredients: [
        '1 quả chuối chín đông lạnh',
        '1 thìa bơ đậu phộng nguyên chất',
        '200ml sữa hạnh nhân không đường',
        '1 thìa cà phê hạt chia',
      ],
      naviTip: 'Nạp năng lượng sạch nhanh gọn trước khi tập luyện.',
    },
  ],
};

const JAPANESE_STUDY_VARIANTS: StudyExpansion[] = [
  {
    type: 'study',
    topic: 'Tiếng Nhật — Lộ trình Pomodoro cân bằng 3 kỹ năng',
    totalMinutes: 45,
    goal: 'Ghi nhớ 15 từ mới + 2 mẫu ngữ pháp + luyện phản xạ nghe thực tế',
    segments: [
      {
        id: 'jp-1',
        phase: 'Từ vựng & Kanji',
        durationMinutes: 15,
        description: 'Ôn 15 thẻ Anki/Flashcard theo Spaced Repetition và viết tay 3 chữ Kanji mới.',
        technique: 'Active Recall',
      },
      {
        id: 'jp-2',
        phase: 'Ngữ pháp trọng tâm',
        durationMinutes: 20,
        description: 'Học 2 cấu trúc ngữ pháp mới, tự đặt 4 câu ví dụ gắn với đời sống hàng ngày.',
        technique: 'Contextual Output',
      },
      {
        id: 'jp-3',
        phase: 'Luyện nghe & Shadowing',
        durationMinutes: 10,
        description: 'Nghe 1 đoạn hội thoại ngắn (NHK Easy / Podcast) và nhại lại theo ngữ điệu bản xứ.',
        technique: 'Shadowing',
      },
    ],
    naviTip: 'Nghỉ 5 phút sau 45 phút học, tránh mạng xã hội để não củng cố trí nhớ dài hạn!',
  },
  {
    type: 'study',
    topic: 'Tiếng Nhật — Chuyên sâu Giao tiếp (Kaiwa) & Phản xạ',
    totalMinutes: 45,
    goal: 'Tăng tốc độ phản xạ nói và nắm vững mẫu câu giao tiếp tự nhiên',
    segments: [
      {
        id: 'jp-v2-1',
        phase: 'Từ vựng giao tiếp',
        durationMinutes: 15,
        description: 'Học 10 cụm từ/aizuchi người Nhật hay dùng (なるほど, たしかに, そうですね...).',
        technique: 'Chunking',
      },
      {
        id: 'jp-v2-2',
        phase: 'Ngữ pháp nói tự nhiên',
        durationMinutes: 20,
        description: 'Chuyển đổi thể lịch sự (ます) sang thể thông thường (辞書形) qua 10 tình huống.',
        technique: 'Pattern Drill',
      },
      {
        id: 'jp-v2-3',
        phase: 'Nghe hiểu tốc độ thật',
        durationMinutes: 10,
        description: 'Nghe 1 vlog Nhật 3 phút không phụ đề, sau đó bật phụ đề Nhật đối chiếu.',
        technique: 'Immersion',
      },
    ],
    naviTip: 'Ghi âm giọng nói 2 phút cuối buổi giúp cải thiện phát âm nhanh gấp đôi!',
  },
];

const GENERAL_STUDY_VARIANTS: StudyExpansion[] = [
  {
    type: 'study',
    topic: 'Phiên học tập tập trung sâu (Pomodoro 45 phút)',
    totalMinutes: 45,
    goal: 'Nắm vững khái niệm cốt lõi và áp dụng ngay vào thực hành',
    segments: [
      {
        id: 'st-1',
        phase: 'Khởi động & Tổng quan',
        durationMinutes: 15,
        description: 'Đọc lướt mục lục, xác định 3 câu hỏi trọng tâm cần giải đáp.',
        technique: 'SQ3R Skimming',
      },
      {
        id: 'st-2',
        phase: 'Học sâu & Ghi chú',
        durationMinutes: 20,
        description: 'Tóm tắt kiến thức chính bằng ngôn từ của chính bạn theo sơ đồ tư duy.',
        technique: 'Feynman Technique',
      },
      {
        id: 'st-3',
        phase: 'Kiểm tra & Thực hành',
        durationMinutes: 10,
        description: 'Gấp tài liệu lại, tự giải nhanh 3–5 bài tập hoặc giảng lại nội dung.',
        technique: 'Active Recall',
      },
    ],
    naviTip: 'Bật chế độ Không làm phiền để đạt trạng thái Flow chỉ sau 7 phút.',
  },
];

const WORK_VARIANTS: WorkExpansion[] = [
  {
    type: 'work',
    mode: 'Deep Work — Tập trung hiệu suất cao',
    checklist: [
      'Hoàn thành 1 việc khó và quan trọng nhất trong 90 phút đầu',
      'Gom việc check email/tin nhắn vào 2 khung giờ cố định',
      'Áp dụng quy tắc 50/10: làm tập trung 50p, nghỉ đi lại 10p',
      'Tổng kết tiến độ cuối phiên trong 5 phút',
    ],
    energyTip: 'Đỉnh tập trung nhận thức thường rơi vào 9:00–11:30 sáng.',
    naviTip: 'Ghi nhanh việc phát sinh vào thanh NLP của Navi để giữ mạch tập trung!',
  },
  {
    type: 'work',
    mode: 'Time-Blocking — Quản trị thời gian linh hoạt',
    checklist: [
      'Chia công việc lớn thành khối 45 phút có đầu ra rõ ràng',
      'Tắt thông báo popup trong phiên xử lý chuyên sâu',
      'Uống đủ nước mỗi giờ để duy trì tỉnh táo',
      'Dành 10 phút chuẩn bị đầu việc cho ngày mai',
    ],
    energyTip: 'Giải quyết dứt điểm từng việc giúp tăng năng suất lên 40%.',
    naviTip: 'Nhớ áp dụng quy tắc 20-20-20 để bảo vệ mắt khi làm việc với màn hình nhé.',
  },
];

function getDayIndexMonFirst(dateISO: string): number {
  const [y, m, d] = dateISO.split('-').map(Number);
  const jsDay = new Date(y, (m || 1) - 1, d || 1).getDay();
  return jsDay === 0 ? 6 : jsDay - 1;
}

function addDaysISO(baseISO: string, days: number): string {
  const [y, m, d] = baseISO.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function getTodayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(now.getDate()).padStart(2, '0')}`;
}

export function inferCategory(title: string): TaskCategory {
  const lower = title.toLowerCase();
  if (/(gym|tập|chạy|bơi|yoga|cardio|thể dục|đạp xe|workout|plank|squat|giãn cơ)/.test(lower)) {
    return 'health';
  }
  if (/(ăn|bữa|cơm|phở|bún|trà|cà phê|uống|nấu|salad|dinh dưỡng|breakfast|lunch|dinner)/.test(lower)) {
    return 'diet';
  }
  if (/(học|tiếng nhật|tiếng anh|kanji|ngữ pháp|đọc sách|ôn thi|study|jlpt|ielts|từ vựng)/.test(lower)) {
    return 'study';
  }
  return 'work';
}

export function buildFallbackExpansion(
  title: string,
  category: TaskCategory,
  startTime: string,
  dateISO: string,
  variant = 0
): NaviExpansion {
  const lower = title.toLowerCase();

  if (category === 'health') {
    const weeklyPlan = WEEKLY_WORKOUT_VARIANTS[variant % WEEKLY_WORKOUT_VARIANTS.length];
    const activeDayIndex = (getDayIndexMonFirst(dateISO) + Math.floor(variant / 2)) % 7;
    const activeDay = weeklyPlan[activeDayIndex];
    const res: HealthExpansion = {
      type: 'health',
      summary: `Giáo án 7 ngày xoay vòng — Hôm nay: ${activeDay.focus}`,
      activeDayIndex,
      weeklyPlan,
      caloriesBurnEstimate: activeDay.intensity === 'Cao' ? 420 : activeDay.intensity === 'Trung bình' ? 290 : 140,
      naviTip:
        variant % 2 === 0
          ? 'Khởi động kỹ khớp vai & hông 5 phút trước khi tập, uống đủ 500ml nước.'
          : 'Kiểm soát nhịp thở và giữ form chuẩn thay vì cố nâng tạ quá sức.',
    };
    return res;
  }

  if (category === 'diet') {
    let period: DietExpansion['mealPeriod'] = 'Bữa tối';
    if (lower.includes('sáng')) period = 'Bữa sáng';
    else if (lower.includes('trưa')) period = 'Bữa trưa';
    else if (lower.includes('phụ')) period = 'Bữa phụ';
    else {
      const hour = Number(startTime.split(':')[0] || 12);
      if (hour < 10) period = 'Bữa sáng';
      else if (hour < 14) period = 'Bữa trưa';
      else if (hour < 17) period = 'Bữa phụ';
      else period = 'Bữa tối';
    }
    const pool = MEAL_POOLS[period];
    const meal = pool[variant % pool.length];
    return {
      type: 'diet',
      mealPeriod: period,
      ...meal,
    };
  }

  if (category === 'study') {
    const isJapanese = /(nhật|japanese|jlpt|kanji|kaiwa)/.test(lower);
    const pool = isJapanese ? JAPANESE_STUDY_VARIANTS : GENERAL_STUDY_VARIANTS;
    return pool[variant % pool.length];
  }

  return WORK_VARIANTS[variant % WORK_VARIANTS.length];
}

export function parseFallbackSchedule(
  rawInput: string,
  activeDateISO: string
): { tasks: ParsedTaskSeed[]; targetDate: string; summary: string } {
  const trimmed = rawInput.trim();
  const lowerAll = trimmed.toLowerCase();
  let targetDate = activeDateISO || getTodayISO();
  let cleaned = trimmed;

  if (/\b(ngày kia|mốt)\b/i.test(lowerAll)) {
    targetDate = addDaysISO(getTodayISO(), 2);
    cleaned = cleaned.replace(/\b(ngày kia|mốt)\b/gi, '').trim();
  } else if (/\b(ngày mai|mai)\b/i.test(lowerAll)) {
    targetDate = addDaysISO(getTodayISO(), 1);
    cleaned = cleaned.replace(/\b(ngày mai|mai)\b/gi, '').trim();
  } else if (/\b(hôm nay|nay)\b/i.test(lowerAll)) {
    targetDate = getTodayISO();
    cleaned = cleaned.replace(/\b(hôm nay|nay)\b/gi, '').trim();
  }

  cleaned = cleaned
    .replace(
      /^(nhờ\s+navi\s+|navi\s+ơi[,\s]*|navi\s+)?(lên\s+lịch|tạo\s+lịch|thêm\s+lịch|đặt\s+lịch|nhắc\s+mình|giúp\s+mình)?[:,\s-]*/i,
      ''
    )
    .trim();

  const clauses = cleaned
    .split(/[,;\n]+|\s+(?:rồi|sau đó|tiếp theo)\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const items = clauses.length > 0 ? clauses : [cleaned || trimmed];
  let fallbackHour = 8;

  const tasks: ParsedTaskSeed[] = items.map((clause) => {
    const timeRegex =
      /(?:lúc\s+)?(\d{1,2})\s*(?:h|g|:|giờ)\s*(?:(rưỡi)|(\d{1,2}))?\s*(?:p|phút)?\s*(sáng|trưa|chiều|tối|đêm|am|pm)?/i;
    const match = clause.match(timeRegex);

    let hour = fallbackHour;
    let minute = 0;
    let title = clause;

    if (match) {
      hour = parseInt(match[1], 10);
      if (match[2]) minute = 30;
      else if (match[3]) minute = parseInt(match[3], 10);

      const period = match[4]?.toLowerCase();
      if ((period === 'chiều' || period === 'tối' || period === 'đêm' || period === 'pm') && hour < 12) {
        hour += 12;
      } else if (period === 'trưa' && hour < 11) {
        hour += 12;
      }

      hour = Math.min(23, Math.max(0, hour));
      minute = Math.min(59, Math.max(0, minute));
      fallbackHour = Math.min(22, hour + 1);
      title = clause.replace(match[0], '').replace(/^[-–:,\s]+|[-–:,\s]+$/g, '').trim();
    } else {
      fallbackHour = Math.min(22, fallbackHour + 1);
    }

    if (!title) title = 'Công việc mới';
    title = title.charAt(0).toUpperCase() + title.slice(1);

    const category = inferCategory(title);
    const startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const durationMinutes =
      category === 'health' ? 60 : category === 'diet' ? 30 : category === 'study' ? 45 : 60;

    return { title, date: targetDate, startTime, durationMinutes, category };
  });

  const summary =
    tasks.length === 1
      ? `Navi đã thêm "${tasks[0].title}" lúc ${tasks[0].startTime} vào PostgreSQL!`
      : `Navi đã bóc tách và lưu ${tasks.length} hoạt động kèm gợi ý chi tiết!`;

  return { tasks, targetDate, summary };
}

export function buildFallbackChatReply(
  userMessage: string,
  todayTasks: TaskDTO[]
): { reply: string; quickActions: string[] } {
  const lower = userMessage.toLowerCase();

  if (/(tóm tắt|lịch hôm nay|tiến độ|tổng kết|còn việc gì)/.test(lower)) {
    const total = todayTasks.length;
    const done = todayTasks.filter((t) => t.completed).length;
    const next = todayTasks.find((t) => !t.completed);
    if (total === 0) {
      return {
        reply:
          'Lịch ngày này đang trống! Bạn thử nhắn **"Mai 6h chạy bộ, 7h ăn sáng, 20h học tiếng Nhật"** để Navi lên lịch tự động nhé.',
        quickActions: ['Mai 6h chạy bộ, 7h ăn sáng', 'Hôm nay 18h tập gym'],
      };
    }
    return {
      reply: `Bạn đã hoàn thành **${done}/${total}** đầu việc (${Math.round(
        (done / total) * 100
      )}%). ${
        next
          ? `Mục tiêu tiếp theo là **"${next.title}"** lúc **${next.startTime}**.`
          : 'Tuyệt vời! Bạn đã hoàn thành 100% lịch trình hôm nay 🎉'
      }`,
      quickActions: ['Gợi ý bữa tối giàu protein', 'Tối ưu lịch học tiếng Nhật'],
    };
  }

  if (/(ăn|thực đơn|calo|protein|bữa)/.test(lower)) {
    return {
      reply:
        'Navi gợi ý 2 lựa chọn giàu đạm & sạch:\n• **Cơm gạo lứt cá hồi áp chảo & bông cải xanh** (~590 kcal, 42g Protein)\n• **Salad tôm sú nướng bơ tỏi & quinoa** (~450 kcal, 38g Protein)\n\nBấm **"Navi, đổi gợi ý khác"** trong thẻ Ăn uống để xem thêm nhiều thực đơn mỗi ngày nhé!',
      quickActions: ['Thêm 19h ăn tối', 'Tóm tắt lịch hôm nay'],
    };
  }

  if (/(gym|tập|chạy|cardio|giáo án)/.test(lower)) {
    return {
      reply:
        'Giáo án 7 ngày xoay vòng của Navi phân bổ khoa học: Ngực/Tay sau → Lưng/Tay trước → Chân/Mông → Cardio/Core → Vai → HIIT → Phục hồi. Bạn mở thẻ **Tập Gym** để chọn nhanh từng ngày T2–CN nhé!',
      quickActions: ['Thêm 17h30 tập gym', 'Gợi ý bữa ăn sau tập'],
    };
  }

  return {
    reply:
      'Mình là **Navi** ✨ Bạn có thể nhờ mình lên lịch bằng câu tự nhiên (VD: *"Mai 6h chạy bộ, 7h ăn sáng"*), tóm tắt tiến độ ngày, hoặc tư vấn thực đơn & giáo án tập luyện.',
    quickActions: [
      'Tóm tắt lịch hôm nay',
      'Mai 6h chạy bộ, 7h ăn sáng',
      'Gợi ý bữa tối giàu protein',
    ],
  };
}
