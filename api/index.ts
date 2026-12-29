import express from 'express';
import {
  checkLoginRateLimit,
  clearFailedLogins,
  createCoupon,
  deleteCoupon,
  getAdminSetupStatus,
  getWalletRewardConfig,
  issueAdminToken,
  listCoupons,
  recordFailedLogin,
  revokeAdminToken,
  setupInitialAdmin,
  toggleCouponActive,
  updateCoupon,
  updateWalletRewardConfig,
  validateCouponInput,
  validateWalletRewardConfig,
  verifyAdminLogin,
  verifyAdminToken,
} from './adminStore.ts';
import {
  fetchGroundedTrainingTips,
  generateInitialProgramWithAdapter,
  generateNextMonthWithAdapter,
} from './aiAdapter.ts';

function requireAdminAuth(
  req: express.Request,
  res: express.Response
): { username: string; jti: string } | null {
  const verified = verifyAdminToken(req.headers.authorization);
  if (!verified) {
    res.status(401).json({ error: 'جلسة الأدمن منتهية أو غير مصرح بها.' });
    return null;
  }
  return verified;
}

function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function mapApiError(error: unknown): { status: number; message: string } {
  const raw = error instanceof Error ? error.message : String(error ?? '');
  const statusProp =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: number }).status)
      : 0;

  if (
    raw.includes('API_KEY_INVALID') ||
    raw.includes('PERMISSION_DENIED') ||
    statusProp === 403
  ) {
    return {
      status: 403,
      message:
        'مفتاح خدمة الذكاء الاصطناعي غير صالح أو يفتقر للصلاحية. يرجى التحقق من إعدادات الخادم.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || statusProp === 429) {
    return {
      status: 429,
      message:
        'تم تجاوز حد الاستخدام المؤقت لخدمة الذكاء الاصطناعي. يرجى الانتظار قليلاً ثم إعادة المحاولة.',
    };
  }
  if (raw.includes('NOT_FOUND') || statusProp === 404) {
    return {
      status: 404,
      message: 'النموذج المحدد غير متاح حالياً. تحقق من قيمة GEMINI_MODEL على الخادم.',
    };
  }
  return {
    status: statusProp >= 400 && statusProp < 600 ? statusProp : 500,
    message: raw || 'حدث خطأ غير متوقع في الخادم أثناء توليد البرنامج.',
  };
}

export function createApiRouter() {
  const router = express.Router();

  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'MOFIT API',
      provider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    });
  });

  // Public read-only endpoint for active reward coupons displayed to runners
  router.get('/coupons/active', async (_req, res) => {
    try {
      const coupons = await listCoupons(true);
      res.json({ coupons });
    } catch {
      res.status(500).json({ error: 'تعذّر تحميل الكوبونات حالياً.' });
    }
  });

  // Public read-only endpoint for 12-week Moroccan Dirham wallet configuration
  router.get('/rewards/config', async (_req, res) => {
    try {
      const config = await getWalletRewardConfig();
      res.json({ config });
    } catch {
      res.status(500).json({ error: 'تعذّر تحميل إعدادات الرصيد حالياً.' });
    }
  });

  // Protected admin update for 12-week Moroccan Dirham wallet settings
  router.patch('/admin/rewards-config', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    const parsed = validateWalletRewardConfig(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    try {
      const config = await updateWalletRewardConfig(parsed.data);
      res.json({ config });
    } catch {
      res.status(500).json({ error: 'تعذّر حفظ إعدادات الرصيد.' });
    }
  });

  // Admin auth status (checks if env creds or claimed credential exist)
  router.get('/admin/status', async (_req, res) => {
    try {
      const status = await getAdminSetupStatus();
      res.json(status);
    } catch {
      res.status(500).json({ error: 'تعذّر فحص حالة لوحة الأدمن.' });
    }
  });

  // One-time first-run admin setup (locks permanently once claimed or if env creds exist)
  router.post('/admin/setup', async (req, res) => {
    try {
      const result = await setupInitialAdmin(
        req.body?.username,
        req.body?.password
      );
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      const token = issueAdminToken(result.username);
      res.status(201).json({ token, username: result.username });
    } catch {
      res.status(500).json({ error: 'تعذّر حفظ حساب الأدمن.' });
    }
  });

  // Admin login with username + password
  router.post('/admin/login', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkLoginRateLimit(ip)) {
      res.status(429).json({
        error: 'تم تجاوز عدد محاولات الدخول المسموح بها. حاول بعد 10 دقائق.',
      });
      return;
    }

    try {
      const result = await verifyAdminLogin(
        req.body?.username,
        req.body?.password
      );
      if (!result.ok) {
        if (result.status === 401) {
          recordFailedLogin(ip);
        }
        res.status(result.status).json({ error: result.error });
        return;
      }
      clearFailedLogins(ip);
      const token = issueAdminToken(result.username);
      res.json({ token, username: result.username });
    } catch {
      res.status(500).json({ error: 'تعذّر التحقق من بيانات الدخول.' });
    }
  });

  // Admin logout (revokes bearer token server-side)
  router.post('/admin/logout', (req, res) => {
    const verified = verifyAdminToken(req.headers.authorization);
    if (verified) {
      revokeAdminToken(verified.jti);
    }
    res.json({ ok: true });
  });

  // Protected admin coupon list
  router.get('/admin/coupons', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    try {
      const coupons = await listCoupons(false);
      res.json({ coupons });
    } catch {
      res.status(500).json({ error: 'تعذّر جلب قائمة الكوبونات.' });
    }
  });

  // Protected admin create coupon + task
  router.post('/admin/coupons', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    const parsed = validateCouponInput(req.body);
    if (!parsed.ok) {
      res.status(400).json({ error: parsed.error });
      return;
    }
    try {
      const coupon = await createCoupon(parsed.data);
      res.status(201).json({ coupon });
    } catch {
      res.status(500).json({ error: 'تعذّر إنشاء الكوبون.' });
    }
  });

  // Protected admin update coupon or toggle active state
  router.patch('/admin/coupons/:id', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'معرّف الكوبون غير صالح.' });
      return;
    }

    try {
      // Allow lightweight active/paused toggle
      if (
        req.body &&
        typeof req.body === 'object' &&
        Object.keys(req.body).length === 1 &&
        typeof req.body.isActive === 'boolean'
      ) {
        const updated = await toggleCouponActive(id, req.body.isActive);
        if (!updated) {
          res.status(404).json({ error: 'الكوبون غير موجود.' });
          return;
        }
        res.json({ coupon: updated });
        return;
      }

      const parsed = validateCouponInput(req.body);
      if (!parsed.ok) {
        res.status(400).json({ error: parsed.error });
        return;
      }
      const updated = await updateCoupon(id, parsed.data);
      if (!updated) {
        res.status(404).json({ error: 'الكوبون غير موجود.' });
        return;
      }
      res.json({ coupon: updated });
    } catch {
      res.status(500).json({ error: 'تعذّر تحديث الكوبون.' });
    }
  });

  // Protected admin delete coupon
  router.delete('/admin/coupons/:id', async (req, res) => {
    if (!requireAdminAuth(req, res)) return;
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : '';
    if (!id || id.length > 80 || !/^[a-zA-Z0-9_-]+$/.test(id)) {
      res.status(400).json({ error: 'معرّف الكوبون غير صالح.' });
      return;
    }
    try {
      const deleted = await deleteCoupon(id);
      if (!deleted) {
        res.status(404).json({ error: 'الكوبون غير موجود.' });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(500).json({ error: 'تعذّر حذف الكوبون.' });
    }
  });

  router.post('/gemini/generate-initial', async (req, res) => {
    try {
      const profile = req.body?.profile ?? req.body;
      if (!profile || typeof profile !== 'object') {
        res.status(400).json({ error: 'بيانات المتدرب غير صالحة.' });
        return;
      }

      const program = await generateInitialProgramWithAdapter(profile);
      res.json({ program });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.post('/gemini/generate-month', async (req, res) => {
    try {
      const profile = req.body?.profile;
      const monthNumber = Number(req.body?.monthNumber);
      const previousTitle =
        typeof req.body?.previousTitle === 'string'
          ? req.body.previousTitle
          : undefined;

      if (!profile || typeof profile !== 'object') {
        res.status(400).json({ error: 'بيانات المتدرب غير صالحة.' });
        return;
      }
      if (!Number.isFinite(monthNumber) || monthNumber < 2 || monthNumber > 12) {
        res.status(400).json({ error: 'رقم الشهر المطلوب غير صالح.' });
        return;
      }

      const month = await generateNextMonthWithAdapter(
        profile,
        monthNumber,
        previousTitle
      );
      res.json({ month });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  router.post('/gemini/research-update', async (req, res) => {
    try {
      const profile = req.body?.profile ?? req.body;
      if (!profile || typeof profile !== 'object') {
        res.status(400).json({ error: 'بيانات المتدرب غير صالحة.' });
        return;
      }
      const tip = await fetchGroundedTrainingTips(profile);
      res.json({ tip });
    } catch (error) {
      const mapped = mapApiError(error);
      res.status(mapped.status).json({ error: mapped.message });
    }
  });

  return router;
}

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use('/api', createApiRouter());

export default app;
