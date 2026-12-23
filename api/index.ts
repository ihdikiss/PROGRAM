import express from 'express';
import {
  fetchGroundedTrainingTips,
  generateInitialProgramWithAdapter,
  generateNextMonthWithAdapter,
} from './aiAdapter.ts';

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
        'مفتاح خدمة الذكاء الاصطناعي غير صالح أو يفتقر للصلاحية. يرجى التحقق من Settings > Secrets أو تجربة وضع الأدمن التجريبي.',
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
      service: 'RUNZ API',
      provider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
    });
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
