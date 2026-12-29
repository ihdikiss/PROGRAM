import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';

export type CouponTaskType =
  | 'reach_mad_10'
  | 'reach_mad_20'
  | 'complete_first_week'
  | 'complete_week'
  | 'complete_sessions'
  | 'reach_month_pct'
  | 'custom';

export interface RewardCoupon {
  id: string;
  code: string;
  discountLabel: string;
  taskType: CouponTaskType;
  taskValue: number | null;
  rewardTitle: string;
  rewardDescription: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CouponInput {
  code: string;
  discountLabel: string;
  taskType: CouponTaskType;
  taskValue: number | null;
  rewardTitle: string;
  rewardDescription: string;
  isActive: boolean;
}

const VALID_TASK_TYPES = new Set<CouponTaskType>([
  'reach_mad_10',
  'reach_mad_20',
  'complete_first_week',
  'complete_week',
  'complete_sessions',
  'reach_month_pct',
  'custom',
]);

const PRIMARY_ADMIN_ID = 'primary_admin';
const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours
const TOKEN_SECRET =
  process.env.ADMIN_SESSION_SECRET?.trim() ||
  crypto.randomBytes(32).toString('hex');

interface StoredAdminCredential {
  username: string;
  passwordHash: string;
  updatedAt: string;
}

// In-memory store used when Supabase service role key is not yet configured
let memoryAdminCredential: StoredAdminCredential | null = null;
const revokedTokenIds = new Set<string>();
const nowIso = () => new Date().toISOString();

let memoryCoupons: RewardCoupon[] = [
  {
    id: 'default-milestone-10',
    code: 'MOFIT10',
    discountLabel: '10 دراهم',
    taskType: 'reach_mad_10',
    taskValue: 10,
    rewardTitle: 'كود الكوبون الأول (المحطة 1)',
    rewardDescription:
      'وصلت إلى 10 دراهم في رصيدك! استخدم الكود للطلبات فوق 200 درهم في متجر MOFIT.',
    isActive: true,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
  {
    id: 'default-milestone-20',
    code: 'MOFIT20',
    discountLabel: '10 دراهم',
    taskType: 'reach_mad_20',
    taskValue: 20,
    rewardTitle: 'كود الكوبون الثاني (المحطة الأخيرة)',
    rewardDescription:
      'أتممت الـ3 أشهر ووصلت إلى 20 درهماً! هذا كوبونك الثاني بقيمة 10 دراهم.',
    isActive: true,
    createdAt: nowIso(),
    updatedAt: nowIso(),
  },
];

// Simple sliding-window login throttle per IP
const loginAttempts = new Map<string, number[]>();
const MAX_LOGIN_ATTEMPTS = 8;
const LOGIN_WINDOW_MS = 10 * 60 * 1000;

export function checkLoginRateLimit(ip: string): boolean {
  const key = ip || 'unknown';
  const now = Date.now();
  const timestamps = (loginAttempts.get(key) ?? []).filter(
    (t) => now - t < LOGIN_WINDOW_MS
  );
  if (timestamps.length >= MAX_LOGIN_ATTEMPTS) {
    loginAttempts.set(key, timestamps);
    return false;
  }
  return true;
}

export function recordFailedLogin(ip: string): void {
  const key = ip || 'unknown';
  const now = Date.now();
  const timestamps = (loginAttempts.get(key) ?? []).filter(
    (t) => now - t < LOGIN_WINDOW_MS
  );
  timestamps.push(now);
  loginAttempts.set(key, timestamps);
}

export function clearFailedLogins(ip: string): void {
  loginAttempts.delete(ip || 'unknown');
}

function getServiceSupabase(): SupabaseClient | null {
  const rawUrl = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    ''
  ).trim();
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!rawUrl || !serviceKey) return null;

  const cleanUrl = rawUrl.replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  return createClient(cleanUrl, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function isPersistentDbEnabled(): boolean {
  return Boolean(getServiceSupabase());
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasswordHash(password: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const expected = Buffer.from(keyHex, 'hex');
    const actual = crypto.scryptSync(password, salt, expected.length);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  if (username.length >= 3 && password.length >= 6) {
    return { username, password };
  }
  return null;
}

async function readStoredAdminCredential(): Promise<StoredAdminCredential | null> {
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('admin_credentials')
        .select('username, password_hash, updated_at')
        .eq('id', PRIMARY_ADMIN_ID)
        .maybeSingle();

      if (!error && data?.username && data?.password_hash) {
        return {
          username: String(data.username),
          passwordHash: String(data.password_hash),
          updatedAt: String(data.updated_at || nowIso()),
        };
      }
      if (!error) return null;
    } catch {
      // Fall back to in-memory only if table doesn't exist yet
    }
  }
  return memoryAdminCredential;
}

export async function getAdminSetupStatus(): Promise<{
  configured: boolean;
  source: 'env' | 'claimed' | 'setup_needed';
  persistent: boolean;
}> {
  const persistent = isPersistentDbEnabled();
  if (getEnvAdminCredentials()) {
    return { configured: true, source: 'env', persistent };
  }
  const stored = await readStoredAdminCredential();
  if (stored) {
    return { configured: true, source: 'claimed', persistent };
  }
  return { configured: false, source: 'setup_needed', persistent };
}

export async function setupInitialAdmin(
  usernameRaw: unknown,
  passwordRaw: unknown
): Promise<{ ok: true; username: string } | { ok: false; status: number; error: string }> {
  const status = await getAdminSetupStatus();
  if (status.configured) {
    return {
      ok: false,
      status: 409,
      error: 'تم إعداد حساب الأدمن مسبقاً. يرجى تسجيل الدخول مباشرةً.',
    };
  }

  const username = typeof usernameRaw === 'string' ? usernameRaw.trim() : '';
  const password = typeof passwordRaw === 'string' ? passwordRaw : '';

  if (username.length < 3 || username.length > 40) {
    return {
      ok: false,
      status: 400,
      error: 'يجب أن يكون اسم المستخدم بين 3 و40 حرفاً.',
    };
  }
  if (!/^[a-zA-Z0-9_.\u0600-\u06FF-]+$/.test(username)) {
    return {
      ok: false,
      status: 400,
      error: 'استخدم حروفاً أو أرقاماً فقط في اسم المستخدم بدون مسافات.',
    };
  }
  if (password.length < 8 || password.length > 128) {
    return {
      ok: false,
      status: 400,
      error: 'يجب أن تكون كلمة السر 8 أحرف على الأقل.',
    };
  }

  const passwordHash = hashPassword(password);
  const updatedAt = nowIso();

  const sb = getServiceSupabase();
  if (sb) {
    const { error } = await sb.from('admin_credentials').insert({
      id: PRIMARY_ADMIN_ID,
      username,
      password_hash: passwordHash,
      created_at: updatedAt,
      updated_at: updatedAt,
    });
    if (!error) {
      return { ok: true, username };
    }
    // If table already contains a row (race condition), reject cleanly
    if (error.code === '23505') {
      return {
        ok: false,
        status: 409,
        error: 'تم إعداد حساب الأدمن مسبقاً.',
      };
    }
    // Otherwise fall through to memory only if table missing in preview
  }

  if (memoryAdminCredential) {
    return {
      ok: false,
      status: 409,
      error: 'تم إعداد حساب الأدمن مسبقاً.',
    };
  }

  memoryAdminCredential = { username, passwordHash, updatedAt };
  return { ok: true, username };
}

export async function verifyAdminLogin(
  usernameRaw: unknown,
  passwordRaw: unknown
): Promise<{ ok: true; username: string } | { ok: false; status: number; error: string }> {
  const username = typeof usernameRaw === 'string' ? usernameRaw.trim() : '';
  const password = typeof passwordRaw === 'string' ? passwordRaw : '';

  if (!username || !password) {
    return {
      ok: false,
      status: 400,
      error: 'يرجى إدخال اسم المستخدم وكلمة السر.',
    };
  }

  // Env credentials always take priority over any claimed fallback
  const envCreds = getEnvAdminCredentials();
  if (envCreds) {
    const userOk = safeEqualText(
      username.toLowerCase(),
      envCreds.username.toLowerCase()
    );
    const passOk = safeEqualText(password, envCreds.password);
    if (userOk && passOk) {
      return { ok: true, username: envCreds.username };
    }
    return {
      ok: false,
      status: 401,
      error: 'اسم المستخدم أو كلمة السر غير صحيحة.',
    };
  }

  const stored = await readStoredAdminCredential();
  if (!stored) {
    return {
      ok: false,
      status: 409,
      error: 'لم يتم إعداد حساب الأدمن بعد. أنشئ حسابك الأول أولاً.',
    };
  }

  const userOk = safeEqualText(
    username.toLowerCase(),
    stored.username.toLowerCase()
  );
  const passOk = verifyPasswordHash(password, stored.passwordHash);
  if (userOk && passOk) {
    return { ok: true, username: stored.username };
  }

  return {
    ok: false,
    status: 401,
    error: 'اسم المستخدم أو كلمة السر غير صحيحة.',
  };
}

interface TokenPayload {
  sub: string;
  jti: string;
  exp: number;
}

export function issueAdminToken(username: string): string {
  const payload: TokenPayload = {
    sub: username,
    jti: crypto.randomBytes(16).toString('hex'),
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const signature = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${signature}`;
}

export function verifyAdminToken(
  authHeader: string | undefined
): { username: string; jti: string } | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice('Bearer '.length).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [encoded, signature] = parts;
  if (!encoded || !signature) return null;

  const expectedSig = crypto
    .createHmac('sha256', TOKEN_SECRET)
    .update(encoded)
    .digest('base64url');

  if (!safeEqualText(signature, expectedSig)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (
      !parsed?.sub ||
      !parsed?.jti ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp ||
      revokedTokenIds.has(parsed.jti)
    ) {
      return null;
    }
    return { username: parsed.sub, jti: parsed.jti };
  } catch {
    return null;
  }
}

export function revokeAdminToken(jti: string): void {
  revokedTokenIds.add(jti);
}

function mapDbCoupon(row: Record<string, unknown>): RewardCoupon {
  const rawTask = String(row.task_type || 'complete_first_week');
  const taskType: CouponTaskType = VALID_TASK_TYPES.has(rawTask as CouponTaskType)
    ? (rawTask as CouponTaskType)
    : 'custom';

  return {
    id: String(row.id),
    code: String(row.code),
    discountLabel: String(row.discount_label || 'خصم 10%'),
    taskType,
    taskValue:
      row.task_value === null || row.task_value === undefined
        ? null
        : Number(row.task_value),
    rewardTitle: String(row.reward_title || ''),
    rewardDescription: String(row.reward_description || ''),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at || nowIso()),
    updatedAt: String(row.updated_at || nowIso()),
  };
}

export function validateCouponInput(
  raw: unknown
): { ok: true; data: CouponInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'بيانات الكوبون غير صالحة.' };
  }
  const body = raw as Record<string, unknown>;

  const code =
    typeof body.code === 'string'
      ? body.code.trim().toUpperCase().replace(/\s+/g, '')
      : '';
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) {
    return {
      ok: false,
      error: 'كود الكوبون يجب أن يتكون من 3 إلى 24 حرفاً إنجليزياً أو رقماً.',
    };
  }

  const discountLabel =
    typeof body.discountLabel === 'string' ? body.discountLabel.trim() : '';
  if (discountLabel.length < 1 || discountLabel.length > 40) {
    return {
      ok: false,
      error: 'أدخل قيمة أو وصف الخصم (مثلاً: خصم 15%).',
    };
  }

  const taskTypeRaw = typeof body.taskType === 'string' ? body.taskType : '';
  if (!VALID_TASK_TYPES.has(taskTypeRaw as CouponTaskType)) {
    return { ok: false, error: 'طبيعة المهمة المحددة غير صالحة.' };
  }
  const taskType = taskTypeRaw as CouponTaskType;

  let taskValue: number | null = null;
  if (taskType === 'reach_mad_10') {
    taskValue = 10;
  } else if (taskType === 'reach_mad_20') {
    taskValue = 20;
  } else if (taskType === 'complete_sessions') {
    const n = Number(body.taskValue);
    if (!Number.isInteger(n) || n < 1 || n > 100) {
      return {
        ok: false,
        error: 'أدخل عدد حصص صحيح بين 1 و100.',
      };
    }
    taskValue = n;
  } else if (taskType === 'reach_month_pct') {
    const n = Number(body.taskValue);
    if (!Number.isInteger(n) || n < 10 || n > 100) {
      return {
        ok: false,
        error: 'أدخل نسبة شهر صحيحة بين 10% و100%.',
      };
    }
    taskValue = n;
  }

  const rewardTitle =
    typeof body.rewardTitle === 'string' ? body.rewardTitle.trim() : '';
  if (rewardTitle.length < 2 || rewardTitle.length > 80) {
    return {
      ok: false,
      error: 'أدخل عنواناً واضحاً للهدية أو المهمة (2–80 حرفاً).',
    };
  }

  const rewardDescription =
    typeof body.rewardDescription === 'string'
      ? body.rewardDescription.trim().slice(0, 280)
      : '';

  const isActive = body.isActive !== false;

  return {
    ok: true,
    data: {
      code,
      discountLabel,
      taskType,
      taskValue,
      rewardTitle,
      rewardDescription,
      isActive,
    },
  };
}

export async function listCoupons(onlyActive = false): Promise<RewardCoupon[]> {
  const sb = getServiceSupabase();
  if (sb) {
    try {
      let query = sb
        .from('reward_coupons')
        .select('*')
        .order('created_at', { ascending: false });
      if (onlyActive) {
        query = query.eq('is_active', true);
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return data.map((row) => mapDbCoupon(row as Record<string, unknown>));
      }
    } catch {
      // Fallback to in-memory list
    }
  }
  const items = onlyActive
    ? memoryCoupons.filter((c) => c.isActive)
    : memoryCoupons;
  return [...items].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createCoupon(input: CouponInput): Promise<RewardCoupon> {
  const ts = nowIso();
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('reward_coupons')
        .insert({
          code: input.code,
          discount_label: input.discountLabel,
          task_type: input.taskType,
          task_value: input.taskValue,
          reward_title: input.rewardTitle,
          reward_description: input.rewardDescription,
          is_active: input.isActive,
          created_at: ts,
          updated_at: ts,
        })
        .select('*')
        .single();

      if (!error && data) {
        return mapDbCoupon(data as Record<string, unknown>);
      }
    } catch {
      // Fallback to in-memory
    }
  }

  const coupon: RewardCoupon = {
    id: crypto.randomUUID(),
    ...input,
    createdAt: ts,
    updatedAt: ts,
  };
  memoryCoupons = [coupon, ...memoryCoupons];
  return coupon;
}

export async function updateCoupon(
  id: string,
  input: CouponInput
): Promise<RewardCoupon | null> {
  const ts = nowIso();
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('reward_coupons')
        .update({
          code: input.code,
          discount_label: input.discountLabel,
          task_type: input.taskType,
          task_value: input.taskValue,
          reward_title: input.rewardTitle,
          reward_description: input.rewardDescription,
          is_active: input.isActive,
          updated_at: ts,
        })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (!error && data) {
        return mapDbCoupon(data as Record<string, unknown>);
      }
      if (!error && !data) {
        return null;
      }
    } catch {
      // Fallback to in-memory
    }
  }

  const idx = memoryCoupons.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const updated: RewardCoupon = {
    ...memoryCoupons[idx],
    ...input,
    updatedAt: ts,
  };
  memoryCoupons[idx] = updated;
  return updated;
}

export async function toggleCouponActive(
  id: string,
  isActive: boolean
): Promise<RewardCoupon | null> {
  const ts = nowIso();
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('reward_coupons')
        .update({ is_active: isActive, updated_at: ts })
        .eq('id', id)
        .select('*')
        .maybeSingle();

      if (!error && data) {
        return mapDbCoupon(data as Record<string, unknown>);
      }
      if (!error && !data) {
        return null;
      }
    } catch {
      // Fallback to in-memory
    }
  }

  const idx = memoryCoupons.findIndex((c) => c.id === id);
  if (idx === -1) return null;
  const updated: RewardCoupon = {
    ...memoryCoupons[idx],
    isActive,
    updatedAt: ts,
  };
  memoryCoupons[idx] = updated;
  return updated;
}

export async function deleteCoupon(id: string): Promise<boolean> {
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { error, count } = await sb
        .from('reward_coupons')
        .delete({ count: 'exact' })
        .eq('id', id);

      if (!error) {
        return (count ?? 0) > 0;
      }
    } catch {
      // Fallback to in-memory
    }
  }

  const before = memoryCoupons.length;
  memoryCoupons = memoryCoupons.filter((c) => c.id !== id);
  return memoryCoupons.length < before;
}

export interface WalletRewardConfig {
  firstWeekMad: number;
  middleWeekMad: number;
  finalWeekMad: number;
  totalCapMad: number;
  pointsPerMad: number;
  minOrderMad: number;
  storeNote: string;
  updatedAt: string;
}

const DEFAULT_WALLET_ID = 'default';

let memoryWalletConfig: WalletRewardConfig = {
  firstWeekMad: 2,
  middleWeekMad: 1.5,
  finalWeekMad: 3,
  totalCapMad: 20,
  pointsPerMad: 10,
  minOrderMad: 200,
  storeNote: 'رصيدك يُستخدم للطلبات فوق 200 درهم في متجر MOFIT.',
  updatedAt: nowIso(),
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function mapDbWalletConfig(row: Record<string, unknown>): WalletRewardConfig {
  const firstWeekMad = round2(Number(row.first_week_mad ?? 2));
  const middleWeekMad = round2(Number(row.middle_week_mad ?? 1.5));
  const finalWeekMad = round2(Number(row.final_week_mad ?? 3));
  const totalCapMad = round2(
    Number(row.total_cap_mad ?? firstWeekMad + middleWeekMad * 10 + finalWeekMad)
  );
  return {
    firstWeekMad,
    middleWeekMad,
    finalWeekMad,
    totalCapMad,
    pointsPerMad: Math.max(1, Math.round(Number(row.points_per_mad ?? 10))),
    minOrderMad: Math.max(0, Math.round(Number(row.min_order_mad ?? 200))),
    storeNote: String(
      row.store_note || 'رصيدك يُستخدم للطلبات فوق 200 درهم في متجر MOFIT.'
    ),
    updatedAt: String(row.updated_at || nowIso()),
  };
}

export function validateWalletRewardConfig(
  raw: unknown
):
  | { ok: true; data: Omit<WalletRewardConfig, 'updatedAt'> }
  | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') {
    return { ok: false, error: 'بيانات إعدادات النقاط غير صالحة.' };
  }
  const body = raw as Record<string, unknown>;

  const firstWeekMad = round2(Number(body.firstWeekMad));
  const middleWeekMad = round2(Number(body.middleWeekMad));
  const finalWeekMad = round2(Number(body.finalWeekMad));
  const pointsPerMad = Number(body.pointsPerMad);
  const minOrderMad = Number(body.minOrderMad);

  if (
    !Number.isFinite(firstWeekMad) ||
    firstWeekMad < 0 ||
    firstWeekMad > 500
  ) {
    return { ok: false, error: 'قيمة الأسبوع الأول غير صالحة (0–500 درهم).' };
  }
  if (
    !Number.isFinite(middleWeekMad) ||
    middleWeekMad < 0 ||
    middleWeekMad > 500
  ) {
    return {
      ok: false,
      error: 'قيمة الأسابيع 2 إلى 11 غير صالحة (0–500 درهم).',
    };
  }
  if (
    !Number.isFinite(finalWeekMad) ||
    finalWeekMad < 0 ||
    finalWeekMad > 500
  ) {
    return { ok: false, error: 'قيمة الأسبوع 12 غير صالحة (0–500 درهم).' };
  }
  if (!Number.isInteger(pointsPerMad) || pointsPerMad < 1 || pointsPerMad > 100) {
    return { ok: false, error: 'عدد النقاط لكل درهم يجب أن يكون بين 1 و100.' };
  }
  if (!Number.isFinite(minOrderMad) || minOrderMad < 0 || minOrderMad > 50000) {
    return { ok: false, error: 'الحد الأدنى للطلب غير صالح.' };
  }

  const totalCapMad = round2(firstWeekMad + middleWeekMad * 10 + finalWeekMad);
  const storeNote =
    typeof body.storeNote === 'string' && body.storeNote.trim()
      ? body.storeNote.trim().slice(0, 180)
      : `رصيدك يُستخدم للطلبات فوق ${Math.round(minOrderMad)} درهم في متجر MOFIT.`;

  return {
    ok: true,
    data: {
      firstWeekMad,
      middleWeekMad,
      finalWeekMad,
      totalCapMad,
      pointsPerMad,
      minOrderMad: Math.round(minOrderMad),
      storeNote,
    },
  };
}

export async function getWalletRewardConfig(): Promise<WalletRewardConfig> {
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('reward_wallet_settings')
        .select('*')
        .eq('id', DEFAULT_WALLET_ID)
        .maybeSingle();

      if (!error && data) {
        return mapDbWalletConfig(data as Record<string, unknown>);
      }
    } catch {
      // Fallback to in-memory settings
    }
  }
  return memoryWalletConfig;
}

export async function updateWalletRewardConfig(
  input: Omit<WalletRewardConfig, 'updatedAt'>
): Promise<WalletRewardConfig> {
  const updatedAt = nowIso();
  const sb = getServiceSupabase();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('reward_wallet_settings')
        .upsert(
          {
            id: DEFAULT_WALLET_ID,
            first_week_mad: input.firstWeekMad,
            middle_week_mad: input.middleWeekMad,
            final_week_mad: input.finalWeekMad,
            total_cap_mad: input.totalCapMad,
            points_per_mad: input.pointsPerMad,
            min_order_mad: input.minOrderMad,
            store_note: input.storeNote,
            updated_at: updatedAt,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single();

      if (!error && data) {
        return mapDbWalletConfig(data as Record<string, unknown>);
      }
    } catch {
      // Fallback to in-memory settings
    }
  }

  memoryWalletConfig = { ...input, updatedAt };
  return memoryWalletConfig;
}
