import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { db } from '../db/client.js';
import { databaseWrite } from '../db/write.js';
import { AppError } from '../lib/errors.js';
import { categorySchema, uniqueStrings, symbolSchema } from '../validation.js';
import {
  questionIds,
  answersSchema,
  answerInputSchema,
  questionnaireSchema,
  loanSettingsSchema,
  questionSchema,
  type QuestionId,
  type QuestionValue,
} from '../api/finalisation-types.js';
import {
  getPreferences,
  normalizePreferences,
  persistPreferencesTransaction,
} from './preferences.js';
import { getLoan } from './loans.js';
import { invalidateDeviceFeeds } from './device-feed-updates.js';
import { stopIdSchema } from './transport.js';
import type { PreferencesDocument } from '../api/preferences-types.js';

const text = (et: string, en: string) => ({ et, en });
const definitions: Record<
  QuestionId,
  {
    title: ReturnType<typeof text>;
    kind: z.infer<typeof questionSchema>['kind'];
    help?: ReturnType<typeof text>;
  }
> = {
  name: { title: text('Kuidas sind kutsuda?', 'What should we call you?'), kind: 'text' },
  city: { title: text('Millises linnas elad?', 'Which city do you live in?'), kind: 'choice' },
  'nearby-stops': {
    title: text('Millised peatused on lähedal?', 'Which stops are nearby?'),
    kind: 'multi',
    help: text(
      'Vali lähedane peatus. Kodust aadressi ei pea salvestama.',
      'Choose a nearby stop. Saving your home address is optional.',
    ),
  },
  interests: { title: text('Mis sind huvitab?', 'What interests you?'), kind: 'multi' },
  'news-balance': {
    title: text('Eesti või maailma uudised?', 'Estonian or world news?'),
    kind: 'number',
  },
  electricity: {
    title: text('Kas maksad elektri eest?', 'Do you pay for electricity?'),
    kind: 'boolean',
  },
  'network-operator': {
    title: text('Kes on sinu võrguettevõtja?', 'Who operates your electricity network?'),
    kind: 'choice',
    help: text(
      'Võrguettevõtja on kirjas elektriarve võrguteenuse osas ja võrgulepingus.',
      'Find the operator in the network service section of your electricity bill or network contract.',
    ),
  },
  'network-package': {
    title: text('Milline võrgupakett sul on?', 'Which network package do you use?'),
    kind: 'choice',
    help: text(
      'Paketi nime leiad võrguettevõtja iseteenindusest või võrguteenuse arvelt.',
      'Find the package name in your network operator’s portal or network service bill.',
    ),
  },
  'energy-contract': {
    title: text('Börsi- või fikseeritud leping?', 'Spot or fixed electricity contract?'),
    kind: 'choice',
  },
  'fixed-price': {
    title: text(
      'Mis on fikseeritud energiahind ilma käibemaksuta?',
      'What is the fixed energy price excluding VAT?',
    ),
    kind: 'number',
    help: text(
      'Sisesta ainult energiahind sentides kWh kohta. Teadmata hinnaga ei näidata väljamõeldud lõpphinda.',
      'Enter only the energy price in cents per kWh. An unknown price leaves final pricing unavailable.',
    ),
  },
  consumption: {
    title: text('Kui palju elektrit kuus kulub?', 'How much electricity do you use monthly?'),
    kind: 'choice',
  },
  stocks: { title: text('Kas jälgid aktsiaid?', 'Do you follow stocks?'), kind: 'boolean' },
  markets: {
    title: text('Milliseid turge jälgid?', 'Which markets do you follow?'),
    kind: 'multi',
  },
  watchlist: { title: text('Lisa oma aktsiad', 'Add your stocks'), kind: 'multi' },
  loan: {
    title: text('Kas sul on Euriboriga kodulaen?', 'Do you have a Euribor home loan?'),
    kind: 'loan',
  },
  transport: { title: text('Kuidas ringi liigud?', 'How do you get around?'), kind: 'multi' },
  'favourite-stops': {
    title: text('Vali lemmikpeatused', 'Choose favourite stops'),
    kind: 'multi',
  },
  screen: { title: text('Millist ekraani kasutad?', 'Which screen will you use?'), kind: 'choice' },
  orientation: { title: text('Püsti või laiuti?', 'Portrait or landscape?'), kind: 'choice' },
};
const option = (value: string | number | boolean, et: string, en = et) => ({
  value,
  label: text(et, en),
});
const terminal = (status: string) => ['completed', 'skipped'].includes(status);
async function state(userId: string) {
  const [user, row, prefs, loan, cities, networks] = await Promise.all([
    db.user.findUniqueOrThrow({
      where: { id: userId },
      select: { displayName: true, onboardingStatus: true },
    }),
    db.questionnaire.findUnique({ where: { userId } }),
    getPreferences(userId),
    getLoan(userId),
    db.city.findMany({ orderBy: { name: 'asc' } }),
    db.networkTariff.findMany({
      where: {
        validFrom: { lte: new Date() },
        OR: [{ validTo: null }, { validTo: { gt: new Date() } }],
      },
      orderBy: { validFrom: 'desc' },
    }),
  ]);
  const answers = answersSchema.parse(row?.answers ?? {});
  const defaults: Record<QuestionId, QuestionValue> = {
    name: user.displayName,
    city: prefs.city.id,
    'nearby-stops': [],
    interests: [],
    'news-balance': 50,
    electricity: prefs.energy.paysForElectricity,
    'network-operator': prefs.energy.operator,
    'network-package': prefs.energy.package,
    'energy-contract': prefs.energy.contract,
    'fixed-price': prefs.energy.fixedPriceCentsKwh,
    consumption: prefs.energy.monthlyConsumptionKwh ?? 150,
    stocks: false,
    markets: [],
    watchlist: [],
    loan,
    transport: [],
    'favourite-stops': [],
    screen: 'computer',
    orientation: 'landscape',
  };
  const value = (id: QuestionId) => answers[id]?.answer ?? defaults[id];
  const publicTransport =
    z
      .array(z.string())
      .safeParse(value('transport'))
      .data?.some((v) => ['bus', 'tram', 'train'].includes(v)) ?? false;
  const options: Partial<Record<QuestionId, z.infer<typeof questionSchema>['options']>> = {
    city: cities.map((c) => option(c.id, c.name)),
    interests: categorySchema.options.map((c) => option(c, c)),
    'network-operator': [
      ...new Map(networks.map((n) => [n.operator, option(n.operator, n.operatorName)])).values(),
    ],
    'network-package': [
      ...new Map(
        networks
          .filter((n) => n.operator === value('network-operator'))
          .map((n) => [n.package, option(n.package, n.operatorName + ' ' + n.packageName)]),
      ).values(),
    ],
    'energy-contract': [option('spot', 'Börs', 'Spot'), option('fixed', 'Fikseeritud', 'Fixed')],
    consumption: [
      option(150, 'Korter · 150 kWh', 'Flat · 150 kWh'),
      option(600, 'Maja · 600 kWh', 'House · 600 kWh'),
      option(1500, 'Maja ja elektriküte · 1500 kWh', 'House with electric heating · 1500 kWh'),
    ],
    markets: [
      option('sp500', 'USA · S&P 500'),
      option('eurostoxx50', 'Euroopa · EURO STOXX 50', 'Europe · EURO STOXX 50'),
      option('omxt', 'Tallinn · OMX Tallinn'),
    ],
    transport: [
      option('bus', 'Buss', 'Bus'),
      option('tram', 'Tramm', 'Tram'),
      option('train', 'Rong', 'Train'),
      option('car', 'Auto', 'Car'),
      option('bike', 'Jalgratas', 'Bike'),
    ],
    screen: [
      option('computer', 'Arvuti', 'Computer'),
      option('wall-tablet', 'Seinatahvel', 'Wall tablet'),
      option('tv', 'Teler', 'TV'),
      option('phone', 'Telefon', 'Phone'),
    ],
    orientation: [
      option('landscape', 'Laiuti', 'Landscape'),
      option('portrait', 'Püsti', 'Portrait'),
    ],
  };
  const questions = questionIds.map((id) =>
    questionSchema.parse({
      id,
      ...definitions[id],
      help: definitions[id].help ?? null,
      options: options[id] ?? [],
      defaultAnswer: defaults[id],
      optional: true,
      visible: ['network-operator', 'network-package', 'energy-contract', 'consumption'].includes(
        id,
      )
        ? value('electricity') === true
        : id === 'fixed-price'
          ? value('electricity') === true && value('energy-contract') === 'fixed'
          : ['markets', 'watchlist'].includes(id)
            ? value('stocks') === true
            : id === 'favourite-stops'
              ? publicTransport
              : true,
    }),
  );
  return { user, row, prefs, answers, questions, networks };
}
export async function questionnaire(userId: string) {
  const { user, row, answers, questions } = await state(userId);
  return questionnaireSchema.parse({
    revision: row?.revision ?? 0,
    status: user.onboardingStatus,
    currentQuestionId: terminal(user.onboardingStatus)
      ? null
      : (questions.find((q) => q.visible && !answers[q.id])?.id ?? null),
    questions,
    answers,
    startedAt: row?.startedAt?.toISOString() ?? null,
    completedAt: row?.completedAt?.toISOString() ?? null,
    updatedAt: new Date().toISOString(),
    stale: false,
  });
}
export async function answerQuestion(
  userId: string,
  id: QuestionId,
  raw: unknown,
  addressLocation?: Pick<PreferencesDocument['location'], 'homeAddress' | 'addressStorageConsent'>,
) {
  const input = answerInputSchema.parse(raw),
    current = await state(userId),
    question = current.questions.find((q) => q.id === id)!;
  if (terminal(current.user.onboardingStatus))
    throw new AppError(409, 'ONBOARDING_FINISHED', 'Onboarding is already finished.');
  if (!question.visible)
    throw new AppError(
      400,
      'INVALID_PREFERENCES',
      'This question does not apply to the current answers.',
    );
  let answer = input.skipped ? question.defaultAnswer : input.answer;
  const patch: Record<string, unknown> = {};
  const toggle = (panel: 'markets' | 'electricity' | 'transport', enabled: boolean) => {
    patch.features = {
      enabled: enabled
        ? [...new Set([...current.prefs.features.enabled, panel])]
        : current.prefs.features.enabled.filter((p) => p !== panel),
      hidden: current.prefs.features.hidden.filter((p) => p !== panel),
    };
  };
  switch (id) {
    case 'name':
      answer = z.string().trim().min(1).max(80).parse(answer);
      break;
    case 'city':
      patch.city = await db.city.findUnique({ where: { id: z.string().parse(answer) } });
      if (!patch.city) throw new AppError(400, 'INVALID_CITY', 'Choose a supported city.');
      break;
    case 'interests':
      answer = uniqueStrings(categorySchema, 20).parse(answer);
      patch.news = { categories: answer };
      break;
    case 'news-balance':
      answer = z.number().min(0).max(100).parse(answer);
      patch.news = { regionBalance: answer };
      break;
    case 'electricity':
      answer = z.boolean().parse(answer);
      patch.energy = { paysForElectricity: answer };
      toggle('electricity', answer);
      break;
    case 'stocks':
      answer = z.boolean().parse(answer);
      toggle('markets', answer);
      break;
    case 'network-operator': {
      answer = z.string().parse(answer);
      const network = current.networks.find((n) => n.operator === answer);
      if (!network)
        throw new AppError(400, 'INVALID_NETWORK_PACKAGE', 'Choose an active network operator.');
      patch.energy = { operator: network.operator, package: network.package };
      break;
    }
    case 'network-package':
      if (!question.options.some((o) => o.value === answer))
        throw new AppError(
          400,
          'INVALID_NETWORK_PACKAGE',
          'Choose an active package for the selected operator.',
        );
      patch.energy = { package: answer };
      break;
    case 'energy-contract':
      answer = z.enum(['spot', 'fixed']).parse(answer);
      patch.energy = { contract: answer };
      break;
    case 'fixed-price':
      answer = z.number().min(-100).max(1000).nullable().parse(answer);
      patch.energy = { fixedPriceCentsKwh: answer };
      break;
    case 'consumption':
      answer = z.number().min(1).max(100000).parse(answer);
      patch.energy = { monthlyConsumptionKwh: answer };
      break;
    case 'markets':
      answer = uniqueStrings(z.enum(['sp500', 'eurostoxx50', 'omxt']), 3).parse(answer);
      patch.markets = { presets: answer };
      break;
    case 'watchlist':
      answer = uniqueStrings(symbolSchema, 100).parse(answer);
      patch.markets = { watchlist: answer };
      break;
    case 'loan':
      answer = loanSettingsSchema.parse(answer);
      break;
    case 'transport':
      answer = uniqueStrings(z.enum(['bus', 'tram', 'train', 'car', 'bike']), 5).parse(answer);
      toggle(
        'transport',
        answer.some((v) => ['bus', 'tram', 'train'].includes(v)),
      );
      break;
    case 'nearby-stops':
    case 'favourite-stops': {
      answer = uniqueStrings(stopIdSchema, 20).parse(answer);
      if ((await db.transportStop.count({ where: { id: { in: answer } } })) !== answer.length)
        throw new AppError(404, 'STOP_NOT_FOUND', 'Choose known transport stops.');
      patch.transport = { favouriteStops: answer };
      break;
    }
    case 'screen':
      answer = z.enum(['computer', 'wall-tablet', 'tv', 'phone']).parse(answer);
      break;
    case 'orientation':
      answer = z.enum(['portrait', 'landscape']).parse(answer);
      break;
  }
  if (addressLocation) patch.location = addressLocation;
  const preferences = await normalizePreferences(current.prefs, patch, true),
    now = new Date();
  const answers = {
    ...current.answers,
    [id]: { answer, skipped: input.skipped, answeredAt: now.toISOString() },
  };
  await databaseWrite(() =>
    db.$transaction(async (tx) => {
      // Row lock serializes answer saves and completion across Node processes.
      const user = await tx.user.update({
        where: { id: userId },
        data: { id: userId },
        select: { onboardingStatus: true },
      });
      if (terminal(user.onboardingStatus))
        throw new AppError(409, 'ONBOARDING_FINISHED', 'Onboarding is already finished.');
      const row = await tx.questionnaire.findUnique({ where: { userId } });
      if ((row?.revision ?? 0) !== input.revision)
        throw new AppError(
          409,
          'ONBOARDING_CONFLICT',
          'Reload the questionnaire before saving this answer.',
        );
      await tx.questionnaire.upsert({
        where: { userId },
        create: { userId, revision: 1, answers: answers as Prisma.InputJsonValue, startedAt: now },
        update: { revision: { increment: 1 }, answers: answers as Prisma.InputJsonValue },
      });
      await persistPreferencesTransaction(tx, userId, preferences);
      await tx.user.update({
        where: { id: userId },
        data: {
          onboardingStatus: 'in_progress',
          ...(id === 'name' ? { displayName: z.string().parse(answer) } : {}),
        },
      });
      if (id === 'loan')
        await tx.loanSettings.upsert({
          where: { userId },
          create: { userId, value: answer as Prisma.InputJsonValue },
          update: { value: answer as Prisma.InputJsonValue },
        });
    }),
  );
  await invalidateDeviceFeeds('preferences', userId);
  return questionnaire(userId);
}
