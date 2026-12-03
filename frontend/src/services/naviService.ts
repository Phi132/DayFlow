import {
  DietExpansion,
  HealthExpansion,
  NaviExpansion,
  ParsedScheduleResult,
  StudyExpansion,
  Task,
  TaskCategory,
  WorkExpansion,
  WorkoutDayPlan,
} from '../types';
import {
  addDaysISO,
  getDayOfWeekIndexMonFirst,
  getTodayISO,
  timeToMinutes,
} from '../utils/dateUtils';

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// ============================================================================
// 1. 7-DAY ROTATING WORKOUT PLANS (GYM / HEALTH)
// ============================================================================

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
        { name: 'Tricep Rope Pushdown (Kéo cáp tay sau)', sets: 3, reps: '12–15 reps', rest: '60s' },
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
        { name: 'Seated Cable Row (Chèo cáp ngồi)', sets: 4, reps: '10–12 reps', rest: '75s' },
        { name: 'Face Pull (Kéo dây vai sau)', sets: 3, reps: '15 reps', rest: '60s' },
        { name: 'EZ-Bar Bicep Curl (Cuốn tay trước)', sets: 3, reps: '10–12 reps', rest: '60s' },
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
        { name: 'Standing Calf Raise (Nhón bắp chân)', sets: 4, reps: '15–20 reps', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T5',
      dayFull: 'Thứ Năm',
      focus: 'Cardio & Core (Đốt mỡ)',
      duration: '40 phút',
      intensity: 'Trung bình',
      exercises: [
        { name: 'Incline Treadmill Walk (Đi bộ dốc 12%)', sets: 1, reps: '20 phút', rest: '—' },
        { name: 'Hanging Leg Raise (Đá chân treo xà)', sets: 3, reps: '12–15 reps', rest: '45s' },
        { name: 'Plank Giữ Trụ', sets: 3, reps: '60 giây', rest: '45s' },
        { name: 'Russian Twist (Vặn hông tạ đơn)', sets: 3, reps: '20 reps', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T6',
      dayFull: 'Thứ Sáu',
      focus: 'Vai & Thân trên (Upper)',
      duration: '50 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Overhead Shoulder Press (Đẩy vai)', sets: 4, reps: '8–10 reps', rest: '90s' },
        { name: 'Dumbbell Lateral Raise (Bay vai giữa)', sets: 4, reps: '12–15 reps', rest: '60s' },
        { name: 'Incline Dumbbell Row', sets: 3, reps: '10–12 reps', rest: '75s' },
        { name: 'Hammer Curl & Dip Superset', sets: 3, reps: '12 reps', rest: '60s' },
      ],
    },
    {
      dayLabel: 'T7',
      dayFull: 'Thứ Bảy',
      focus: 'HIIT & Toàn thân (Athletic)',
      duration: '45 phút',
      intensity: 'Cao',
      exercises: [
        { name: 'Kettlebell Swing', sets: 4, reps: '15 reps', rest: '60s' },
        { name: 'Goblet Squat', sets: 3, reps: '12 reps', rest: '60s' },
        { name: 'Push-up to Renegade Row', sets: 3, reps: '10 reps', rest: '60s' },
        { name: 'Burpee Sprint Intervals', sets: 5, reps: '30s làm / 30s nghỉ', rest: '30s' },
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
        { name: 'Hít thở sâu Box Breathing (4-4-4-4)', sets: 5, reps: '5 nhịp', rest: '—' },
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
        { name: 'Push-ups / Dumbbell Bench', sets: 4, reps: '12 reps', rest: '60s' },
        { name: 'Single-Arm Dumbbell Row', sets: 3, reps: '12 reps/bên', rest: '60s' },
        { name: 'Dead Bug Core Stability', sets: 3, reps: '16 reps', rest: '45s' },
      ],
    },
    {
      dayLabel: 'T3',
      dayFull: 'Thứ Ba',
      focus: 'Zone 2 Running & Mobility',
      duration: '40 phút',
      intensity: 'Trung bình',
      exercises: [
        { name: 'Chạy bộ nhịp tim Zone 2 (65–75% HRmax)', sets: 1, reps: '30 phút', rest: '—' },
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
        { name: 'Overhead Tricep Extension', sets: 3, reps: '12 reps', rest: '60s' },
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
        { name: 'Đi bộ ngoài trời hít thở không khí', sets: 1, reps: '40 phút', rest: '—' },
        { name: 'Giãn cột sống Cat-Cow', sets: 2, reps: '10 nhịp', rest: '—' },
      ],
    },
  ],
];

// ============================================================================
// 2. DIVERSE MEAL PLANS (DIET / FOOD)
// ============================================================================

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
      naviTip: 'Bữa sáng giàu chất béo tốt và protein giúp giữ năng lượng ổn định suốt buổi sáng mà không bị tụt đường huyết.',
    },
    {
      mealName: 'Yến mạch qua đêm (Overnight Oats) sữa chua Hy Lạp & Việt quất',
      calories: 390,
      macros: { protein: 26, carbs: 48, fat: 10 },
      prepTime: '5 phút',
      ingredients: [
        '50g yến mạch cán dẹt',
        '120g sữa chua Hy Lạp không đường',
        '1 thìa hạt chia + 15g hạnh nhân lát',
        '50g việt quất hoặc chuối cắt lát',
      ],
      naviTip: 'Chất xơ hòa tan Beta-glucan trong yến mạch rất tốt cho hệ tiêu hóa và hỗ trợ phục hồi sau buổi tập sáng.',
    },
    {
      mealName: 'Phở gà ta ức lọc ít bánh & nhiều rau thơm',
      calories: 460,
      macros: { protein: 35, carbs: 52, fat: 11 },
      prepTime: '15 phút',
      ingredients: [
        '130g ức gà ta xé phay không da',
        '120g bánh phở tươi',
        'Nước dùng xương gà trong, vớt sạch váng mỡ',
        'Hành lá, ngò gai, giá trụng & lát chanh tươi',
      ],
      naviTip: 'Lựa chọn đậm đà chuẩn vị Việt nhưng vẫn đảm bảo 35g Protein nạc cho cơ bắp!',
    },
    {
      mealName: 'Trứng cuộn rau chân vịt & khoai lang mật hấp',
      calories: 410,
      macros: { protein: 25, carbs: 42, fat: 15 },
      prepTime: '10 phút',
      ingredients: [
        '3 quả trứng gà (2 nguyên quả + 1 lòng trắng)',
        '1 nắm rau cải bó xôi & nấm đùi gà thái lát',
        '1 củ khoai lang mật nhỏ (150g) hấp chín',
        '5 quả cà chua bi ăn kèm',
      ],
      naviTip: 'Tinh bột chậm từ khoai lang giúp bạn no lâu tới tận giờ ăn trưa.',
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
      naviTip: 'Omega-3 từ cá hồi giúp tăng cường tập trung não bộ cho phiên làm việc buổi chiều.',
    },
    {
      mealName: 'Bún thịt nướng nạc vai kèm rau sống & nước mắm tỏi ớt',
      calories: 560,
      macros: { protein: 36, carbs: 64, fat: 16 },
      prepTime: '15 phút',
      ingredients: [
        '140g thịt nạc vai ướp sả nướng nồi chiên không dầu',
        '150g bún tươi',
        'Xà lách, dưa leo, đồ chua cà rốt củ cải',
        '2 thìa nước mắm chua ngọt pha loãng + lạc rang',
      ],
      naviTip: 'Ăn nhiều rau sống trước khi ăn bún giúp làm chậm hấp thu tinh bột và tránh buồn ngủ sau ăn trưa.',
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
      naviTip: 'Hàm lượng protein cao (46g) cực kỳ lý tưởng cho ngày bạn có lịch tập nặng.',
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
      naviTip: 'Bữa tối thanh nhẹ, dễ tiêu hóa giúp bạn có giấc ngủ sâu hơn vào ban đêm.',
    },
    {
      mealName: 'Canh rong biển đậu phụ thịt bằm & cá thu kho gừng',
      calories: 490,
      macros: { protein: 39, carbs: 42, fat: 17 },
      prepTime: '20 phút',
      ingredients: [
        '120g cá thu Nhật áp chảo kho gừng nhạt',
        '1 bát canh rong biển đậu phụ non + 50g thịt nạc bằm',
        '1/2 bát cơm trắng hoặc gạo lứt',
        'Rau muống luộc chấm tương tỏi',
      ],
      naviTip: 'Đậu phụ non và rong biển giàu khoáng chất magie giúp thư giãn hệ thần kinh buổi tối.',
    },
    {
      mealName: 'Bò xào ớt chuông nấm hương & súp bí đỏ kem nhẹ',
      calories: 510,
      macros: { protein: 40, carbs: 38, fat: 19 },
      prepTime: '18 phút',
      ingredients: [
        '150g thăn bò thái mỏng xào lửa lớn',
        'Ớt chuông đỏ vàng + nấm hương tươi',
        '1 chén súp bí đỏ nghiền mịn',
        'Rắc hạt bí xanh tăng chất chống oxy hóa',
      ],
      naviTip: 'Vitamin C trong ớt chuông hỗ trợ cơ thể hấp thu sắt từ thịt bò tối đa.',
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
      naviTip: 'Nạp năng lượng sạch nhanh gọn trước khi tập hoặc giữa buổi chiều.',
    },
    {
      mealName: 'Sữa chua Hy Lạp mật ong & táo xanh giòn',
      calories: 210,
      macros: { protein: 16, carbs: 26, fat: 4 },
      prepTime: '3 phút',
      ingredients: [
        '1 hũ sữa chua Hy Lạp (120g)',
        '1 quả táo xanh thái múi cau',
        '1 thìa nhỏ mật ong rừng & chút bột quế',
      ],
      naviTip: 'Giảm cảm giác thèm ngọt buổi chiều mà vẫn giữ dáng cực tốt.',
    },
  ],
};

// ============================================================================
// 3. STUDY / LANGUAGE POMODORO PLANS
// ============================================================================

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
        description: 'Ôn 15 thẻ Anki/Flashcard theo phương pháp Spaced Repetition và viết tay 3 chữ Kanji mới.',
        technique: 'Active Recall',
      },
      {
        id: 'jp-2',
        phase: 'Ngữ pháp trọng tâm',
        durationMinutes: 20,
        description: 'Học 2 cấu trúc ngữ pháp mới, tự đặt 4 câu ví dụ gắn với đời sống hàng ngày của bạn.',
        technique: 'Contextual Output',
      },
      {
        id: 'jp-3',
        phase: 'Luyện nghe & Shadowing',
        durationMinutes: 10,
        description: 'Nghe 1 đoạn hội thoại ngắn (NHK Easy / Podcast) và nhại lại theo đúng ngữ điệu bản xứ.',
        technique: 'Shadowing',
      },
    ],
    naviTip: 'Nghỉ giải lao 5 phút sau 45 phút học, tuyệt đối không lướt mạng xã hội để não bộ củng cố trí nhớ dài hạn!',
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
        description: 'Học 10 cụm từ/aizuchi người Nhật hay dùng khi trò chuyện (なるほど, たしかに, そうですね...).',
        technique: 'Chunking',
      },
      {
        id: 'jp-v2-2',
        phase: 'Ngữ pháp nói tự nhiên',
        durationMinutes: 20,
        description: 'Chuyển đổi thể lịch sự (ます) sang thể thông thường (辞書形) qua 10 câu tình huống.',
        technique: 'Pattern Drill',
      },
      {
        id: 'jp-v2-3',
        phase: 'Nghe hiểu tốc độ thật',
        durationMinutes: 10,
        description: 'Nghe 1 video vlog Nhật Bản 3 phút không phụ đề, sau đó bật phụ đề Nhật để kiểm tra lại.',
        technique: 'Immersion',
      },
    ],
    naviTip: 'Ghi âm giọng nói của chính bạn 2 phút cuối buổi sẽ giúp cải thiện phát âm nhanh gấp đôi!',
  },
  {
    type: 'study',
    topic: 'Tiếng Nhật — Luyện Đọc hiểu (Dokkai) & Kanji N3/N4',
    totalMinutes: 45,
    goal: 'Đọc nhanh nắm ý chính không dịch từng từ sang tiếng Việt',
    segments: [
      {
        id: 'jp-v3-1',
        phase: 'Từ vựng & Hán tự theo bộ thủ',
        durationMinutes: 15,
        description: 'Nhóm 8 chữ Kanji có chung bộ thủ và luyện đọc âm On/Kun qua từ ghép thực tế.',
        technique: 'Radical Mapping',
      },
      {
        id: 'jp-v3-2',
        phase: 'Ngữ pháp nối câu',
        durationMinutes: 20,
        description: 'Phân tích liên từ và mệnh đề quan hệ trong 1 bài đọc ngắn (khoảng 250–300 chữ).',
        technique: 'Sentence Breakdown',
      },
      {
        id: 'jp-v3-3',
        phase: 'Nghe lại bài đọc',
        durationMinutes: 10,
        description: 'Nghe audio của bài đọc vừa học ở tốc độ 1.0x rồi 1.2x để tăng tốc xử lý não bộ.',
        technique: 'Speed Listening',
      },
    ],
    naviTip: 'Khi đọc bài, hãy khoanh tròn các từ nối (しかし, だから, つまり) để bắt trọn mạch logic của tác giả.',
  },
];

const GENERAL_STUDY_VARIANTS: StudyExpansion[] = [
  {
    type: 'study',
    topic: 'Phiên học tập tập trung sâu (Pomodoro 45 phút)',
    totalMinutes: 45,
    goal: 'Nắm vững khái niệm cốt lõi và áp dụng được ngay vào thực hành',
    segments: [
      {
        id: 'st-1',
        phase: 'Khởi động & Tổng quan',
        durationMinutes: 15,
        description: 'Đọc lướt mục lục, xác định 3 câu hỏi quan trọng nhất cần trả lời trong buổi học.',
        technique: 'SQ3R Skimming',
      },
      {
        id: 'st-2',
        phase: 'Học sâu & Ghi chú',
        durationMinutes: 20,
        description: 'Nghiên cứu tài liệu chính, tóm tắt bằng ngôn từ của chính bạn theo sơ đồ tư duy.',
        technique: 'Feynman Technique',
      },
      {
        id: 'st-3',
        phase: 'Kiểm tra & Thực hành',
        durationMinutes: 10,
        description: 'Gấp tài liệu lại, làm nhanh 3–5 bài tập hoặc tự giảng lại nội dung vừa học.',
        technique: 'Active Recall',
      },
    ],
    naviTip: 'Đặt điện thoại ở chế độ Không làm phiền (Do Not Disturb) để đạt trạng thái Flow chỉ sau 7 phút.',
  },
  {
    type: 'study',
    topic: 'Ôn tập chủ động & Thực hành dự án',
    totalMinutes: 45,
    goal: 'Chuyển kiến thức lý thuyết thành kỹ năng thực chiến',
    segments: [
      {
        id: 'st-v2-1',
        phase: 'Ôn nhanh kiến thức cũ',
        durationMinutes: 10,
        description: 'Xem lại ghi chú buổi trước và đánh dấu phần còn mơ hồ.',
        technique: 'Spaced Review',
      },
      {
        id: 'st-v2-2',
        phase: 'Thực hành chuyên sâu',
        durationMinutes: 25,
        description: 'Giải quyết 1 bài toán hoặc mini-exercise hoàn chỉnh không xem lời giải.',
        technique: 'Deliberate Practice',
      },
      {
        id: 'st-v2-3',
        phase: 'Đúc kết lỗi sai',
        durationMinutes: 10,
        description: 'Ghi lại 2 bài học rút ra để không lặp lại lỗi sai tương tự.',
        technique: 'Reflection Log',
      },
    ],
    naviTip: 'Học ít nhưng làm thật sẽ giúp tỷ lệ ghi nhớ tăng từ 20% lên 75%!',
  },
];

// ============================================================================
// 4. WORK / ROUTINE PLANS
// ============================================================================

const MORNING_ROUTINE_VARIANTS: WorkExpansion[] = [
  {
    type: 'work',
    mode: 'Khởi động ngày mới (Morning Ritual)',
    checklist: [
      'Uống ngay 350ml nước lọc ấm để đánh thức trao đổi chất',
      'Đón ánh sáng tự nhiên 5–10 phút giúp điều chỉnh nhịp sinh học Cortisol',
      'Tránh cầm điện thoại lướt mạng trong 20 phút đầu tiên',
      'Xem nhanh 3 mục tiêu quan trọng nhất (MITs) hôm nay trên DayFlow',
    ],
    energyTip: 'Nhịp sinh học ổn định giúp bạn tỉnh táo tự nhiên mà không phụ thuộc quá nhiều vào caffeine.',
    naviTip: 'Chào buổi sáng! Khởi đầu chậm rãi và chủ động sẽ tạo đà tích cực cho cả 16 tiếng tiếp theo.',
  },
  {
    type: 'work',
    mode: 'Đánh thức năng lượng nhanh (Energize Flow)',
    checklist: [
      'Uống 1 ly nước lọc pha vài giọt chanh tươi',
      'Giãn cơ cổ, vai, lưng 5 phút ngay cạnh giường',
      'Rửa mặt bằng nước mát & nghe 1 bản nhạc nhẹ truyền cảm hứng',
      'Viết nhanh 1 điều bạn biết ơn hoặc hào hứng hôm nay',
    ],
    energyTip: 'Vận động nhẹ ngay sau khi thức dậy tăng lưu thông máu lên não thêm 25%.',
    naviTip: 'Hôm nay bạn có một lịch trình rất cân bằng — Navi sẽ đồng hành cùng bạn từng mốc giờ nhé!',
  },
];

const WORK_FOCUS_VARIANTS: WorkExpansion[] = [
  {
    type: 'work',
    mode: 'Deep Work — Tập trung hiệu suất cao',
    checklist: [
      'Hoàn thành 1 việc khó và quan trọng nhất (Eat The Frog) trong 90 phút đầu',
      'Gom việc check email/tin nhắn vào 2 khung giờ cố định (11:30 & 16:30)',
      'Áp dụng quy tắc 50/10: làm việc tập trung 50p, đứng dậy đi lại 10p',
      'Tổng kết tiến độ cuối ngày trong 5 phút trước khi đóng máy',
    ],
    energyTip: 'Đỉnh tập trung nhận thức của não thường rơi vào 9:00–11:30 sáng — hãy bảo vệ khung giờ này!',
    naviTip: 'Nếu có việc đột xuất, hãy ghi nhanh vào thanh nhập liệu của Navi để không làm đứt mạch tập trung.',
  },
  {
    type: 'work',
    mode: 'Time-Blocking — Quản trị thời gian linh hoạt',
    checklist: [
      'Chia công việc lớn thành các khối nhỏ 45 phút có đầu ra rõ ràng',
      'Tắt thông báo popup trên máy tính trong các phiên xử lý chuyên sâu',
      'Uống đủ nước (mỗi giờ 1 ngụm lớn) để tránh đau đầu và mệt mỏi chiều',
      'Dành 15 phút cuối buổi dọn dẹp bàn làm việc & chuẩn bị cho ngày mai',
    ],
    energyTip: 'Đa nhiệm (multitasking) làm giảm tới 40% năng suất — hãy giải quyết dứt điểm từng việc một.',
    naviTip: 'Bạn đang làm rất tốt! Nhớ nghỉ mắt theo quy tắc 20-20-20 mỗi khi nhìn màn hình lâu nhé.',
  },
];

// ============================================================================
// HELPER: DETECT MEAL PERIOD & CATEGORY
// ============================================================================

export function detectMealPeriod(
  title: string,
  startTime: string
): NonNullable<DietExpansion['mealPeriod']> {
  const lower = title.toLowerCase();
  if (lower.includes('sáng') || lower.includes('breakfast')) return 'Bữa sáng';
  if (lower.includes('trưa') || lower.includes('lunch')) return 'Bữa trưa';
  if (lower.includes('tối') || lower.includes('chiều') || lower.includes('dinner'))
    return 'Bữa tối';
  if (lower.includes('phụ') || lower.includes('nhẹ') || lower.includes('snack'))
    return 'Bữa phụ';

  const mins = timeToMinutes(startTime);
  if (mins < 10 * 60 + 30) return 'Bữa sáng';
  if (mins < 14 * 60 + 30) return 'Bữa trưa';
  if (mins < 17 * 60 + 30) return 'Bữa phụ';
  return 'Bữa tối';
}

export function inferCategory(title: string): TaskCategory {
  const lower = title.toLowerCase();
  if (
    /(gym|tập|chạy|bơi|yoga|cardio|thể dục|đạp xe|workout|thể thao|cầu lông|bóng|plank|squat|giãn cơ)/.test(
      lower
    )
  ) {
    return 'health';
  }
  if (
    /(ăn|bữa|cơm|phở|bún|trà|cà phê|uống|nấu|salad|dinh dưỡng|breakfast|lunch|dinner|snack)/.test(
      lower
    )
  ) {
    return 'diet';
  }
  if (
    /(học|tiếng nhật|tiếng anh|kanji|ngữ pháp|đọc sách|ôn thi|khóa học|study|japanese|english|ielts|jlpt|luyện nghe|từ vựng)/.test(
      lower
    )
  ) {
    return 'study';
  }
  return 'work';
}

// ============================================================================
// CORE SYNC GENERATOR (USED FOR INITIAL DATA & INSTANT FALLBACK)
// ============================================================================

export function buildNaviExpansionSync(
  title: string,
  category: TaskCategory,
  startTime: string,
  dateISO: string,
  variant = 0
): NaviExpansion {
  const lower = title.toLowerCase();

  if (category === 'health') {
    const planVariant =
      WEEKLY_WORKOUT_VARIANTS[variant % WEEKLY_WORKOUT_VARIANTS.length];
    const baseDayIdx = getDayOfWeekIndexMonFirst(dateISO);
    const activeDayIndex = (baseDayIdx + Math.floor(variant / WEEKLY_WORKOUT_VARIANTS.length)) % 7;
    const activeDay = planVariant[activeDayIndex];

    const expansion: HealthExpansion = {
      type: 'health',
      summary: `Giáo án 7 ngày xoay vòng — Hôm nay: ${activeDay.focus}`,
      activeDayIndex,
      weeklyPlan: planVariant,
      caloriesBurnEstimate: activeDay.intensity === 'Cao' ? 420 : activeDay.intensity === 'Trung bình' ? 290 : 140,
      naviTip:
        variant % 2 === 0
          ? 'Khởi động kỹ khớp vai & hông 5 phút trước khi vào bài chính, uống đủ 500ml nước trong suốt buổi tập.'
          : 'Tập trung kiểm soát nhịp thở (hít vào khi hạ tạ, thở ra khi đẩy) và giữ form chuẩn thay vì cố nâng quá nặng.',
    };
    return expansion;
  }

  if (category === 'diet') {
    const period = detectMealPeriod(title, startTime);
    const pool = MEAL_POOLS[period];
    const chosen = pool[variant % pool.length];
    return {
      type: 'diet',
      mealPeriod: period,
      ...chosen,
    };
  }

  if (category === 'study') {
    const isJapanese = /(nhật|japanese|jlpt|kanji|kaiwa|minna)/.test(lower);
    const pool = isJapanese ? JAPANESE_STUDY_VARIANTS : GENERAL_STUDY_VARIANTS;
    return pool[variant % pool.length];
  }

  // Work / Morning Routine
  const isWakeUp = /(thức dậy|dậy|buổi sáng|morning|ngủ dậy)/.test(lower);
  const pool = isWakeUp ? MORNING_ROUTINE_VARIANTS : WORK_FOCUS_VARIANTS;
  return pool[variant % pool.length];
}

// ============================================================================
// SIMULATED ASYNC LLM API CALLS
// ============================================================================

export async function regenerateNaviExpansion(task: Task): Promise<{
  naviVariant: number;
  naviExpansion: NaviExpansion;
}> {
  await delay(650);
  const nextVariant = task.naviVariant + 1;
  const naviExpansion = buildNaviExpansionSync(
    task.title,
    task.category,
    task.startTime,
    task.date,
    nextVariant
  );
  return { naviVariant: nextVariant, naviExpansion };
}

export async function generateNaviExpansionAsync(
  title: string,
  category: TaskCategory,
  startTime: string,
  dateISO: string
): Promise<NaviExpansion> {
  await delay(450);
  return buildNaviExpansionSync(title, category, startTime, dateISO, 0);
}

/**
 * NLP Quick Input Parser:
 * Parses Vietnamese natural language such as:
 * "Mai 6h chạy bộ, 7h ăn sáng"
 * "Hôm nay 12h30 ăn trưa, 18h tập gym, 20h học tiếng Nhật"
 */
export async function parseNaturalLanguageSchedule(
  rawInput: string,
  activeDateISO: string
): Promise<ParsedScheduleResult> {
  await delay(750);

  const trimmed = rawInput.trim();
  const lowerAll = trimmed.toLowerCase();

  // 1. Detect target date from keywords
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

  // Strip polite prefixes like "Nhờ Navi lên lịch", "lên lịch giúp mình", "thêm lịch"
  cleaned = cleaned
    .replace(
      /^(nhờ\s+navi\s+|navi\s+ơi[,\s]*|navi\s+)?(lên\s+lịch|tạo\s+lịch|thêm\s+lịch|đặt\s+lịch|nhắc\s+mình|giúp\s+mình)?[:,\s-]*/i,
      ''
    )
    .trim();

  // 2. Split into clauses by comma, semicolon, newline, or " rồi " / " sau đó "
  const rawClauses = cleaned
    .split(/[,;\n]+|\s+(?:rồi|sau đó|tiếp theo)\s+/i)
    .map((c) => c.trim())
    .filter(Boolean);

  const clauses = rawClauses.length > 0 ? rawClauses : [cleaned || trimmed];

  // 3. Extract time + title per clause
  const tasks: Task[] = [];
  let fallbackHour = 8;

  clauses.forEach((clause, idx) => {
    // Match patterns: "6h", "6h30", "06:30", "19g15", "7 giờ 30", "7 giờ rưỡi", "7h sáng", "7h tối"
    const timeRegex =
      /(?:lúc\s+)?(\d{1,2})\s*(?:h|g|:|giờ)\s*(?:(rưỡi)|(\d{1,2}))?\s*(?:p|phút)?\s*(sáng|trưa|chiều|tối|đêm|am|pm)?/i;
    const match = clause.match(timeRegex);

    let hour = fallbackHour;
    let minute = 0;
    let title = clause;

    if (match) {
      hour = parseInt(match[1], 10);
      if (match[2]) {
        minute = 30;
      } else if (match[3]) {
        minute = parseInt(match[3], 10);
      }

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

    if (!title) {
      title = 'Công việc mới';
    }

    // Capitalize first letter nicely
    title = title.charAt(0).toUpperCase() + title.slice(1);

    const startTime = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    const category = inferCategory(title);
    const durationMinutes =
      category === 'health'
        ? 60
        : category === 'diet'
        ? 30
        : category === 'study'
        ? 45
        : 60;

    const naviExpansion = buildNaviExpansionSync(
      title,
      category,
      startTime,
      targetDate,
      idx
    );

    tasks.push({
      id: `task-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      title,
      date: targetDate,
      startTime,
      durationMinutes,
      category,
      completed: false,
      naviVariant: idx,
      naviExpansion,
      createdAt: new Date().toISOString(),
    });
  });

  const summary =
    tasks.length === 1
      ? `Navi đã thêm "${tasks[0].title}" lúc ${tasks[0].startTime} kèm gợi ý chi tiết!`
      : `Navi đã bóc tách và lên lịch ${tasks.length} hoạt động kèm giáo án/gợi ý chi tiết cho bạn!`;

  return { tasks, summary, targetDate };
}

/**
 * Interactive Navi Chat Companion AI Responder
 */
export async function chatWithNavi(
  userMessage: string,
  todayTasks: Task[],
  activeDateISO: string
): Promise<{
  reply: string;
  newTasks?: Task[];
  targetDate?: string;
  quickActions?: string[];
}> {
  await delay(900);

  const lower = userMessage.toLowerCase();

  // Check if the user is asking to schedule something with a time in chat
  const hasTimePattern = /\b\d{1,2}\s*(h|g|:|giờ)\b/i.test(lower);
  if (hasTimePattern) {
    const parsed = await parseNaturalLanguageSchedule(userMessage, activeDateISO);
    const listText = parsed.tasks
      .map((t) => `• **${t.startTime}** — ${t.title}`)
      .join('\n');
    return {
      reply: `Mình đã hiểu ý bạn! Navi vừa thêm ngay vào dòng thời gian:\n${listText}\n\nBạn bấm vào từng thẻ để xem giáo án / thực đơn / lộ trình Pomodoro mà mình đã thiết kế sẵn nhé ✨`,
      newTasks: parsed.tasks,
      targetDate: parsed.targetDate,
      quickActions: ['Tóm tắt lịch hôm nay', 'Gợi ý bữa tối ít calo'],
    };
  }

  // Schedule summary
  if (/(tóm tắt|lịch hôm nay|còn việc gì|tiến độ|tổng kết)/.test(lower)) {
    const total = todayTasks.length;
    const done = todayTasks.filter((t) => t.completed).length;
    const remaining = todayTasks.filter((t) => !t.completed);
    if (total === 0) {
      return {
        reply:
          'Lịch ngày đang chọn hiện đang trống! Bạn thử nhắn kiểu **"Mai 6h chạy bộ, 7h ăn sáng, 20h học tiếng Nhật"** để mình tự động lên lịch kèm giáo án chi tiết nhé.',
        quickActions: ['Mai 6h chạy bộ, 7h ăn sáng', 'Hôm nay 18h tập gym, 20h học tiếng Nhật'],
      };
    }
    const nextTask = remaining[0];
    return {
      reply: `Bạn đã hoàn thành **${done}/${total}** đầu việc (${Math.round(
        (done / total) * 100
      )}%). ${
        nextTask
          ? `Mục tiêu tiếp theo cần chú ý là **"${nextTask.title}"** lúc **${nextTask.startTime}**.`
          : 'Tuyệt vời! Bạn đã chinh phục trọn vẹn 100% lịch trình hôm nay 🎉'
      }\n\nHãy giữ nhịp độ này và nhớ uống đủ nước nhé!`,
      quickActions: ['Gợi ý bữa ăn giàu protein', 'Tối ưu buổi học tiếng Nhật'],
    };
  }

  // Diet / Meal advice
  if (/(ăn gì|thực đơn|món ăn|calo|dinh dưỡng|bữa tối|bữa sáng|bữa trưa|protein)/.test(lower)) {
    return {
      reply:
        'Navi gợi ý 2 lựa chọn giàu dinh dưỡng & dễ chuẩn bị:\n• **Giàu đạm tăng cơ:** Cơm gạo lứt cá hồi áp chảo & bông cải xanh (~590 kcal, 42g Protein)\n• **Thanh nhẹ buổi tối:** Salad tôm sú nướng bơ tỏi & hạt quinoa (~450 kcal, 38g Protein)\n\nBạn cũng có thể bấm nút **"Navi, đổi gợi ý khác"** ngay trong bất kỳ thẻ Ăn uống nào trên Timeline để xem thêm thực đơn mới mỗi ngày!',
      quickActions: ['Thêm 19h ăn tối', 'Tóm tắt lịch hôm nay'],
    };
  }

  // Gym / Workout advice
  if (/(gym|tập|giáo án|chạy bộ|cơ|vai|ngực|lưng|chân|cardio)/.test(lower)) {
    return {
      reply:
        'Navi luôn thiết kế **giáo án xoay vòng 7 ngày** (Ngực/Lưng/Chân/Cardio/Vai/HIIT/Phục hồi) để các nhóm cơ có đủ 48 giờ phục hồi mà bạn vẫn duy trì thói quen vận động mỗi ngày.\n\nMẹo nhỏ: Mở thẻ **Tập Gym** trên Timeline, bạn có thể bấm chuyển giữa các tab **T2 → CN** để xem trước toàn bộ bài tập và số Sets/Reps!',
      quickActions: ['Thêm 17h30 tập gym', 'Gợi ý bữa ăn sau tập'],
    };
  }

  // Study / Japanese advice
  if (/(học|tiếng nhật|pomodoro|kanji|ngữ pháp|tập trung)/.test(lower)) {
    return {
      reply:
        'Để học tiếng Nhật hiệu quả không bị nản, Navi áp dụng công thức **Pomodoro 45 phút vàng**:\n1. **15 phút Từ vựng & Kanji** (Active Recall)\n2. **20 phút Ngữ pháp trọng tâm** (Tự đặt câu)\n3. **10 phút Luyện nghe Shadowing**\n\nBấm mở thẻ **Học tiếng Nhật** để xem chi tiết từng chặng và bật bộ đếm Pomodoro trực tiếp nhé!',
      quickActions: ['Thêm 20h30 học tiếng Nhật', 'Tóm tắt lịch hôm nay'],
    };
  }

  // Default warm & helpful response
  return {
    reply:
      'Mình là **Navi** — trợ lý lịch trình AI của riêng bạn! Bạn có thể nhờ mình:\n• Lên lịch nhanh bằng ngôn ngữ tự nhiên (VD: *"Mai 6h chạy bộ, 7h ăn sáng"*)\n• Xem tóm tắt tiến độ hôm nay\n• Thiết kế giáo án tập luyện, thực đơn tính calo hoặc lộ trình Pomodoro học ngoại ngữ.\n\nBạn muốn Navi hỗ trợ gì tiếp theo nào?',
    quickActions: [
      'Tóm tắt lịch hôm nay',
      'Mai 6h chạy bộ, 7h ăn sáng',
      'Gợi ý thực đơn giàu protein',
    ],
  };
}
