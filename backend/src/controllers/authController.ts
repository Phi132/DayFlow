import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db';
import { AuthRequest, UserPreferences } from '../types';
import { seedStarterTasksForNewUser } from '../services/scheduleService';

const JWT_SECRET =
  process.env.JWT_SECRET || 'dayflow_super_secret_jwt_key_change_in_prod_2026';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const VALID_AI_TEMPLATES = new Set([
  'checklist',
  'workout',
  'diet',
  'pomodoro',
  'custom',
]);

const DEFAULT_CATEGORIES = [
  { id: 'work', name: 'Công việc', color: '#3B82F6', icon: 'Briefcase', aiTemplate: 'checklist' as const },
  { id: 'health', name: 'Sức khỏe', color: '#10B981', icon: 'Heart', aiTemplate: 'workout' as const },
  { id: 'diet', name: 'Ăn uống', color: '#F59E0B', icon: 'Utensils', aiTemplate: 'diet' as const },
  { id: 'study', name: 'Học tập', color: '#8B5CF6', icon: 'BookOpen', aiTemplate: 'pomodoro' as const },
];

const DEFAULT_PREFERENCES: UserPreferences = {
  workStart: '08:30',
  workEnd: '18:00',
  interests: ['Tập thể dục', 'Đọc sách', 'Học tiếng Nhật'],
  bio: '',
  categories: DEFAULT_CATEGORIES,
};

function signToken(payload: { id: string; email: string; name: string }): string {
  return jwt.sign(payload, JWT_SECRET, {
    expiresIn: JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

export async function register(req: Request, res: Response): Promise<void> {
  try {
    const { name, email, password } = req.body as {
      name?: string;
      email?: string;
      password?: string;
    };

    if (!name?.trim() || !email?.trim() || !password) {
      res.status(400).json({
        error: 'Vui lòng nhập đầy đủ họ tên, email và mật khẩu.',
      });
      return;
    }

    if (password.length < 6) {
      res.status(400).json({
        error: 'Mật khẩu phải có ít nhất 6 ký tự.',
      });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      res.status(409).json({
        error: 'Email này đã được đăng ký. Vui lòng đăng nhập.',
      });
      return;
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const inserted = await query<{
      id: string;
      email: string;
      name: string;
      preferences: UserPreferences;
    }>(
      `INSERT INTO users (name, email, password_hash, preferences)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING id, email, name, preferences`,
      [
        name.trim(),
        normalizedEmail,
        passwordHash,
        JSON.stringify(DEFAULT_PREFERENCES),
      ]
    );

    const user = inserted.rows[0];
    await seedStarterTasksForNewUser(user.id);

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    res.status(201).json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        preferences: user.preferences || DEFAULT_PREFERENCES,
      },
    });
  } catch (err) {
    console.error('[Auth Register Error]:', err);
    res.status(500).json({ error: 'Không thể tạo tài khoản. Vui lòng thử lại.' });
  }
}

export async function login(req: Request, res: Response): Promise<void> {
  try {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email?.trim() || !password) {
      res.status(400).json({ error: 'Vui lòng nhập email và mật khẩu.' });
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();

    const result = await query<{
      id: string;
      email: string;
      name: string;
      password_hash: string;
      preferences: UserPreferences | null;
    }>(
      'SELECT id, email, name, password_hash, preferences FROM users WHERE email = $1',
      [normalizedEmail]
    );

    const user = result.rows[0];
    if (!user) {
      res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
      return;
    }

    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      res.status(401).json({ error: 'Email hoặc mật khẩu không chính xác.' });
      return;
    }

    const token = signToken({
      id: user.id,
      email: user.email,
      name: user.name,
    });

    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        preferences: user.preferences || DEFAULT_PREFERENCES,
      },
    });
  } catch (err) {
    console.error('[Auth Login Error]:', err);
    res.status(500).json({ error: 'Lỗi đăng nhập. Vui lòng kiểm tra kết nối DB.' });
  }
}

export async function getMe(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Chưa xác thực.' });
      return;
    }

    const result = await query<{
      id: string;
      email: string;
      name: string;
      preferences: UserPreferences | null;
      created_at: Date;
    }>(
      'SELECT id, email, name, preferences, created_at FROM users WHERE id = $1',
      [req.user.id]
    );

    const user = result.rows[0];
    if (!user) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        preferences: user.preferences || DEFAULT_PREFERENCES,
        createdAt: user.created_at,
      },
    });
  } catch (err) {
    console.error('[Auth getMe Error]:', err);
    res.status(500).json({ error: 'Không thể tải hồ sơ cá nhân.' });
  }
}

export async function updateProfile(
  req: AuthRequest,
  res: Response
): Promise<void> {
  try {
    if (!req.user) {
      res.status(401).json({ error: 'Chưa xác thực.' });
      return;
    }

    const { name, preferences } = req.body as {
      name?: string;
      preferences?: Partial<UserPreferences>;
    };

    if (!name?.trim()) {
      res.status(400).json({ error: 'Tên hiển thị không được để trống.' });
      return;
    }

    const normalizedCategories =
      Array.isArray(preferences?.categories) && preferences.categories.length > 0
        ? preferences.categories
            .filter((c) => c && typeof c.name === 'string' && c.name.trim())
            .map((c) => {
              const aiTemplate = VALID_AI_TEMPLATES.has(c.aiTemplate)
                ? c.aiTemplate
                : 'checklist';
              return {
                id: (c.id || `cat-${Date.now()}`).trim().slice(0, 48),
                name: c.name.trim().slice(0, 40),
                color: /^#[0-9A-Fa-f]{6}$/.test(c.color || '')
                  ? c.color
                  : '#3B82F6',
                icon: (c.icon || 'Sparkles').trim(),
                aiTemplate,
                customPrompt:
                  aiTemplate === 'custom' && typeof c.customPrompt === 'string'
                    ? c.customPrompt.trim().slice(0, 600)
                    : undefined,
              };
            })
        : DEFAULT_CATEGORIES;

    const normalizedPrefs: UserPreferences = {
      workStart: preferences?.workStart || '08:30',
      workEnd: preferences?.workEnd || '18:00',
      interests: Array.isArray(preferences?.interests)
        ? preferences.interests.map((s) => s.trim()).filter(Boolean)
        : [],
      bio: preferences?.bio?.trim() || '',
      categories: normalizedCategories,
    };

    const updated = await query<{
      id: string;
      email: string;
      name: string;
      preferences: UserPreferences;
    }>(
      `UPDATE users
       SET name = $1, preferences = $2::jsonb
       WHERE id = $3
       RETURNING id, email, name, preferences`,
      [name.trim(), JSON.stringify(normalizedPrefs), req.user.id]
    );

    if (!updated.rows[0]) {
      res.status(404).json({ error: 'Không tìm thấy tài khoản.' });
      return;
    }

    res.json({ user: updated.rows[0] });
  } catch (err) {
    console.error('[Auth updateProfile Error]:', err);
    res.status(500).json({ error: 'Không thể cập nhật hồ sơ cá nhân.' });
  }
}
