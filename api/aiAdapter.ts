import { GoogleGenAI } from '@google/genai';
import type {
  CoachingProgram,
  GroundedTip,
  MonthlyPlan,
  UserProfileInput,
} from '../src/types/runz.ts';
import {
  buildAllawiConstraintsText,
  sanitizeUserProfile,
} from '../src/lib/allawiEngine.ts';
import {
  generateDemoInitialProgram,
  generateDemoMonth,
} from '../src/lib/demoProgramGenerator.ts';

export type AiProviderName = 'gemini' | 'openai' | 'claude' | 'local';

const sessionSchema = {
  type: 'object',
  properties: {
    day: { type: 'string' },
    activity: { type: 'string' },
    type: { type: 'string' },
    sessionGoal: { type: 'string' },
    warmup: { type: 'string' },
    mainWorkout: { type: 'string' },
    description: { type: 'string' },
    intensity: { type: 'string', enum: ['low', 'medium', 'high', 'rest'] },
    duration: { type: 'string' },
  },
  required: [
    'day',
    'activity',
    'type',
    'sessionGoal',
    'warmup',
    'mainWorkout',
    'description',
    'intensity',
    'duration',
  ],
};

const monthSchema = {
  type: 'object',
  properties: {
    month: { type: 'integer' },
    title: { type: 'string' },
    weeks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          week: { type: 'integer' },
          focus: { type: 'string' },
          sessions: {
            type: 'array',
            items: sessionSchema,
          },
        },
        required: ['week', 'focus', 'sessions'],
      },
    },
  },
  required: ['month', 'title', 'weeks'],
};

const initialProgramSchema = {
  type: 'object',
  properties: {
    title: { type: 'string' },
    overview: { type: 'string' },
    safetyWarnings: {
      type: 'array',
      items: { type: 'string' },
    },
    months: {
      type: 'array',
      items: monthSchema,
    },
  },
  required: ['title', 'overview', 'safetyWarnings', 'months'],
};

function getProvider(): AiProviderName {
  const raw = (process.env.AI_PROVIDER || 'gemini').trim().toLowerCase();
  if (raw === 'openai' || raw === 'claude' || raw === 'local') {
    return raw;
  }
  return 'gemini';
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      'مفتاح الذكاء الاصطناعي (GEMINI_API_KEY) غير مضاف في إعدادات الخادم. يرجى إضافته والمحاولة مجدداً.'
    );
    (err as Error & { status?: number }).status = 500;
    throw err;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getGeminiModel(): string {
  const envModel = process.env.GEMINI_MODEL?.trim();
  return envModel || 'gemini-helium';
}

function enforceNoConsecutiveHigh(month: MonthlyPlan): MonthlyPlan {
  return {
    ...month,
    weeks: month.weeks.map((week) => {
      let prevHigh = false;
      const sessions = week.sessions.map((session) => {
        if (session.intensity === 'high' && prevHigh) {
          prevHigh = false;
          return {
            ...session,
            intensity: 'low' as const,
            description: `${session.description} (خُفضت الشدة تلقائياً لمنع حصتين عاليتي الشدة متتاليتين)`,
          };
        }
        prevHigh = session.intensity === 'high';
        return session;
      });
      return { ...week, sessions };
    }),
  };
}

export async function generateInitialProgramWithAdapter(
  rawProfile: Partial<UserProfileInput>
): Promise<CoachingProgram> {
  const profile = sanitizeUserProfile(rawProfile);
  const provider = getProvider();

  if (provider === 'local') {
    return generateDemoInitialProgram(profile);
  }

  if (provider === 'openai' || provider === 'claude') {
    const err = new Error(
      `المزوّد (${provider}) جاهز للربط عبر المحوّل، يرجى ضبط AI_PROVIDER=gemini أو توفير محول المزود المطلوب.`
    );
    (err as Error & { status?: number }).status = 501;
    throw err;
  }

  const ai = getGeminiClient();
  const model = getGeminiModel();
  const constraints = buildAllawiConstraintsText(profile, 1);

  const interaction = await ai.interactions.create({
    model,
    system_instruction: constraints,
    input:
      profile.programType === 'three_day_condensed'
        ? 'ولّد برنامج الشهر الأول فقط (months بطول 1 يحتوي على month=1 وأربعة أسابيع كاملة weeks من 1 إلى 4، وفي كل أسبوع أرجع فقط 3 أيام تدريب: الثلاثاء، الخميس، الأحد — ولا تُضف أيام الراحة الأربعة). املأ كل الحقول بدقة عملية عربية دون حشو، ولا تذكر أي أسماء كتب أو فصول أو مؤلفين في أي حقل ظاهر (title, overview, safetyWarnings, sessionGoal, description) بل ركّز على هدف العداء وتدرّجه. حدد في حصص التكرارات مدة الراحة بين كل تكرار بالدقائق أو الثواني، واجعل الثلاثاء تقوية تحمل الأرجل بوزن الجسم أو وزن خفيف وبتكرارات عالية دون فشل عضلي بالتمارين الخمسة المحددة (القرفصاء، الطعنات، جسر الورك برجل واحدة، صعود الدرج، مشية السلطعون)، والخميس فارتلك/سرعة مقسّمة، والأحد تحمل طويل قوي (فوق 15 كم للمتوسط والمحترف، ومسافة تقديرية آمنة للمبتدئ).'
        : 'ولّد برنامج الشهر الأول فقط (months بطول 1 يحتوي على month=1 وأربعة أسابيع كاملة weeks من 1 إلى 4، وكل أسبوع يحتوي على 7 أيام بالترتيب الاثنين إلى الأحد). املأ كل الحقول بدقة عملية عربية دون حشو، ولا تذكر أي أسماء كتب أو فصول أو مؤلفين في أي حقل ظاهر (title, overview, safetyWarnings, sessionGoal, description) بل ركّز على هدف العداء وتدرّجه. حدد في حصص التكرارات مدة الراحة بين كل تكرار بالدقائق أو الثواني داخل mainWorkout، واجعل الثلاثاء تقوية تحمل الأرجل بوزن الجسم أو وزن خفيف وبتكرارات عالية دون فشل عضلي بالتمارين الخمسة المحددة (القرفصاء، الطعنات، جسر الورك برجل واحدة، صعود الدرج، مشية السلطعون) يتبعه الأربعاء فارتلك أو سرعة مقسّمة، والأحد تحمل طويل قوي (فوق 15 كم للمتوسط والمحترف، ومسافة تقديرية آمنة للمبتدئ).',
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: initialProgramSchema,
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    const err = new Error('لم يصل رد مكتمل من محرك الذكاء الاصطناعي.');
    (err as Error & { status?: number }).status = 502;
    throw err;
  }

  const parsed = JSON.parse(text) as CoachingProgram;
  if (!Array.isArray(parsed.months) || parsed.months.length === 0) {
    const err = new Error('البرنامج المولّد غير مكتمل، يرجى المحاولة مرة أخرى.');
    (err as Error & { status?: number }).status = 502;
    throw err;
  }

  return {
    ...parsed,
    months: parsed.months.map((m) => {
      const safe = enforceNoConsecutiveHigh(m);
      if (profile.programType !== 'three_day_condensed') return safe;
      return {
        ...safe,
        weeks: safe.weeks.map((wk) => ({
          ...wk,
          sessions: wk.sessions.filter((s) => s.intensity !== 'rest').slice(0, 3),
        })),
      };
    }),
  };
}

export async function generateNextMonthWithAdapter(
  rawProfile: Partial<UserProfileInput>,
  monthNumber: number,
  previousTitle?: string
): Promise<MonthlyPlan> {
  const profile = sanitizeUserProfile(rawProfile);
  const safeMonth = Math.min(12, Math.max(2, Math.round(monthNumber || 2)));
  const provider = getProvider();

  if (provider === 'local') {
    return generateDemoMonth(profile, safeMonth);
  }

  if (provider === 'openai' || provider === 'claude') {
    const err = new Error(
      `المزوّد (${provider}) غير مفعّل بعد، يرجى استخدام AI_PROVIDER=gemini.`
    );
    (err as Error & { status?: number }).status = 501;
    throw err;
  }

  const ai = getGeminiClient();
  const model = getGeminiModel();
  const constraints = buildAllawiConstraintsText(profile, safeMonth);

  const interaction = await ai.interactions.create({
    model,
    system_instruction: constraints,
    input: [
      profile.programType === 'three_day_condensed'
        ? `ولّد خطة الشهر رقم ${safeMonth} بالكامل (month=${safeMonth} مع 4 أسابيع كاملة من 1 إلى 4، وفي كل أسبوع أرجع فقط 3 أيام تدريب: الثلاثاء، الخميس، الأحد — ولا تُضف أيام الراحة).`
        : `ولّد خطة الشهر رقم ${safeMonth} بالكامل (month=${safeMonth} مع 4 أسابيع كاملة من 1 إلى 4، وكل أسبوع 7 أيام من الاثنين إلى الأحد).`,
      previousTitle ? `عنوان الشهر السابق كان: ${previousTitle}. طوّر الحمل (+5 دقائق للأساس) وفق قاعدة التموج.` : '',
      profile.programType === 'three_day_condensed'
        ? 'املأ جميع الحقول بدقة عملية دون حشو ولا تذكر أي أسماء كتب أو فصول أو مؤلفين في النص الظاهر: sessionGoal، warmup، mainWorkout، description، intensity، duration. حدد في حصص التكرارات مدة الراحة بين كل تكرار بالدقائق أو الثواني، واجعل الثلاثاء تقوية تحمل الأرجل بوزن الجسم أو وزن خفيف وبتكرارات عالية دون فشل عضلي بالتمارين الخمسة المحددة (القرفصاء، الطعنات، جسر الورك برجل واحدة، صعود الدرج، مشية السلطعون)، والخميس فارتلك/سرعة مقسّمة، والأحد تحمل طويل قوي (فوق 15 كم للمتوسط والمحترف، ومسافة تقديرية آمنة للمبتدئ).'
        : 'املأ جميع الحقول بدقة عملية دون حشو ولا تذكر أي أسماء كتب أو فصول أو مؤلفين في النص الظاهر: sessionGoal، warmup، mainWorkout، description، intensity، duration. حدد في حصص التكرارات مدة الراحة بين كل تكرار بالدقائق أو الثواني، واجعل الثلاثاء تقوية تحمل الأرجل بوزن الجسم أو وزن خفيف وبتكرارات عالية دون فشل عضلي بالتمارين الخمسة المحددة (القرفصاء، الطعنات، جسر الورك برجل واحدة، صعود الدرج، مشية السلطعون) يتبعه الأربعاء فارتلك أو سرعة مقسّمة، والأحد تحمل طويل قوي (فوق 15 كم للمتوسط والمحترف، ومسافة تقديرية آمنة للمبتدئ).',
    ]
      .filter(Boolean)
      .join('\n'),
    generation_config: { thinking_level: 'low' },
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: monthSchema,
    },
    store: false,
  });

  const text = interaction.output_text?.trim();
  if (!text) {
    const err = new Error('لم يصل رد مكتمل لخطة الشهر التالي.');
    (err as Error & { status?: number }).status = 502;
    throw err;
  }

  const parsed = JSON.parse(text) as MonthlyPlan;
  if (!Array.isArray(parsed.weeks) || parsed.weeks.length === 0) {
    const err = new Error('بيانات الشهر التالي غير مكتملة.');
    (err as Error & { status?: number }).status = 502;
    throw err;
  }

  const safe = enforceNoConsecutiveHigh(parsed);
  if (profile.programType !== 'three_day_condensed') return safe;
  return {
    ...safe,
    weeks: safe.weeks.map((wk) => ({
      ...wk,
      sessions: wk.sessions.filter((s) => s.intensity !== 'rest').slice(0, 3),
    })),
  };
}

export async function fetchGroundedTrainingTips(
  rawProfile: Partial<UserProfileInput>
): Promise<GroundedTip> {
  const profile = sanitizeUserProfile(rawProfile);
  const ai = getGeminiClient();
  const model = getGeminiModel();

  const goalLabel =
    profile.goal === 'weight_loss'
      ? 'تخسيس الوزن عبر الجري'
      : profile.goal === 'race'
      ? 'التحضير للسباق'
      : 'تحسين اللياقة البدنية';

  const interaction = await ai.interactions.create({
    model,
    system_instruction:
      'أنت باحث علوم رياضية عربي. قدم تحديثاً عملياً موجزاً (3 نقاط مختصرة فقط) مستنداً إلى أبحاث الجري الحديثة دون ذكر أسماء كتب أو مؤلفين وبما يحفظ التدرج الآمن وحماية المفاصل.',
    input: `ما أحدث التوصيات العلمية العملية في الإحماء والاستشفاء لهدف «${goalLabel}» ومستوى «${profile.skillLevel}»؟`,
    tools: [{ type: 'google_search' }],
    store: false,
  });

  const sources: Array<{ title?: string; url: string }> = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === 'model_output') {
      for (const block of step.content ?? []) {
        if (block.type === 'text') {
          for (const ann of block.annotations ?? []) {
            if (ann.type === 'url_citation' && ann.url) {
              sources.push({ url: ann.url, title: ann.title });
            }
          }
        }
      }
    }
  }

  return {
    summary: interaction.output_text?.trim() || 'لا توجد تحديثات إضافية حالياً.',
    sources: sources.slice(0, 4),
  };
}
