import type { DigestContent } from '../api/schemas.js';
import { audienceAccepts, newsAudience } from './news-audience.js';
export async function filterDigestStories(content: DigestContent, userId: string) {
  const audience = await newsAudience(userId);
  return content.stories.flatMap((story) => {
    const articles = story.articles.filter((article) =>
      audienceAccepts(
        { ...article, sourceId: article.source, publishedAt: new Date(article.publishedAt) },
        audience,
      ),
    );
    return articles.length
      ? [{ ...story, lead: articles[0]!, title: articles[0]!.title, articles }]
      : [];
  });
}
export function digestText(content: DigestContent, date: string, timezone: string) {
  const lang = content.language,
    number = (value: number) =>
      new Intl.NumberFormat({ et: 'et-EE', en: 'en-GB' }[lang], {
        maximumFractionDigits: 2,
      }).format(value);
  const clock = (value: string) =>
    new Intl.DateTimeFormat({ et: 'et-EE', en: 'en-GB' }[lang], {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date(value));
  const labels = {
    et: {
      news: 'Uudised',
      weather: 'Ilm',
      electricity: 'Soodsaim elektriaeg',
      portfolio: 'Portfelli päevamuutus',
      calendar: 'Kalender',
    },
    en: {
      news: 'News',
      weather: 'Weather',
      electricity: 'Cheapest electricity window',
      portfolio: 'Portfolio daily change',
      calendar: 'Calendar',
    },
  }[lang];
  const lines = [`Hommik · ${date}`];
  if (content.stories.length)
    lines.push(`${labels.news}:`, ...content.stories.map((story) => story.title));
  if (content.weather)
    lines.push(
      `${labels.weather}: ${content.weather.city.name}, ${number(content.weather.current.tempC)} °C, ${content.weather.current.description}.`,
    );
  if (content.electricity?.avgFinalCentsKwh !== undefined)
    lines.push(
      `${labels.electricity}: ${clock(content.electricity.from)}–${clock(content.electricity.to)}, ${number(content.electricity.avgFinalCentsKwh)} c/kWh.`,
    );
  if (content.forecast?.available)
    lines.push(...content.forecast.days.slice(0, 3).map((day) => day.text));
  if (content.portfolioChangeEur !== null)
    lines.push(`${labels.portfolio}: ${number(content.portfolioChangeEur)} €.`);
  if (content.agenda?.available)
    lines.push(
      `${labels.calendar}: ${content.agenda.items.length}.`,
      ...content.agenda.items.map(
        (event) => `${event.allDay ? '' : clock(event.from) + ' '}${event.title}`,
      ),
    );
  return lines.join('\n');
}
