export const NEWS_STOPWORDS = new Set(
  `a an the and or but for from with without into onto over under after before about as at by in of on to up out off than then that this these those it its it's is are was were be been being have has had do does did will would can could should may might must not no nor so if when where who whom whose what which why how all any both each few more most other some such only own same very just now today yesterday tomorrow says said say tells told reports report according also again new first last latest live news former ex president minister government country countries people world international us u s un n nbc bbc reuters afp ap err
ja ning või aga et kui siis sest sestap nagu ehk see selle seda sellest sellele sellega need nende neid kes kelle mida mis miks kus kuhu kust millal kuidas on oli olid olla olnud ole pole ei ega kas ka veel juba alles just nüüd täna eile homme üks ühe üht aasta aastal aastat oma tema nende meie teie sina sinu mina minu ise pärast enne üle alla läbi kohta tõttu koos ilma juures eest poolt vahel uus uue uued esimene esimest esimese viimane viimase endine endise endiselt ütles ütleb teatas teatab uudised uudis maailma riik riigi valitsus president minister
и а но или либо что чтобы как так это этот эта эти того тому тем тех его её ее их мы вы они он она оно я ты у в во на из от до по под над при для без за о об со с к ко через между после перед когда где куда кто кого кому чем почему уже ещё еще только также более менее самый все всех очень первый первая первые последняя новый новая новые бывший бывшая сказал заявила сообщает новости мир страна правительство президент министр`.split(
    /\s+/u,
  ),
);
NEWS_STOPWORDS.add('against');
NEWS_STOPWORDS.add('не');

export function normalizeNewsText(text: string) {
  return text
    .normalize('NFKC')
    .toLocaleLowerCase('et')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const concepts: Record<string, string> = {};
const groups: Record<string, string> = {
  trial:
    'trial trials court courts hearing hearings courtroom defence defense charges accusations lawyer lawyers kohtus kohus kohtu kohtuistung kohtuistungil kohtuprotsess kohtuprotsessi süüdistus süüdistused süüdistuspunkti advokaat advokaadid kaitsjad суд суда суде судом судебный процесс слушания',
  execution:
    'execution executions hukkamine hukkamise hukkamist hukkamisele hukamine казнь казни расстрел',
  pause:
    'pause pauses paused halt halts halted stay stays delay delays delayed postpone postponed temporarily ajutiselt peatab peatas peatati edasi lükkas lükati приостановил отложил',
  crime:
    'crime crimes kuritegu kuriteod kuritegude kuritegudes kuritegudele преступление преступления преступлений',
  humanity: 'humanity inimsusvastane inimsusvastased inimsusvastaste inimsusvastastes человечности',
  kill: 'kill killed kills killing killings murder murders murdered mõrv mõrva mõrvad mõrvas mõrvasid mõrvakatse mõrvakatset tapmine tapmised tapmis тапmine убийство убийства',
  shoot:
    'shoot shooter shooting shootings tulistaja tulistamise tulistamine tulistamises стрельба стрелок',
  guilty: 'guilty innocent innocence süüdi süütus невиновным виновным',
  deny: 'deny denies denied plead pleads не признал tunnistanud tunnistab eitas eitab',
  election:
    'election elections voting ballot valimine valimised valimistel valimiste hääletus выборы выборов голосование',
  arrest:
    'arrest arrests arrested detention detained vahistas vahistati vahistamine vahistatud arreteeriti задержан арестован',
  obituary: 'died dies obituary suri surnud некролог умер умерла',
  israel: 'israel israeli iisrael iisraeli израиль израиля израильский',
  lebanon: 'lebanon lebanese liibanon liibanoni liibanonis ливан ливана ливане',
  philippines:
    'philippine philippines philippino filipiinid filipiinide filipiinidel филиппины филиппин',
  hague: 'hague haag haagi haagis гаага гааге',
  russia: 'russia russian venemaa venemaal venemaa россия россии российский',
  ukraine: 'ukraine ukrainian ukraina ukrainas украина украины',
  estonia: 'estonia estonian eesti эстония эстонии',
  congress: 'congress congressional capitol kongress kongressi kongressis конгресс конгресса',
  tariff: 'tariff tariffs toll tollid tollimaks tollimaksud пошлина пошлины',
  earthquake: 'earthquake earthquakes maavärin maavärina землетрясение',
  flood: 'flood floods flooding üleujutus üleujutused наводнение',
  storm: 'storm hurricane typhoon torm tormi ураган шторм',
};
for (const [canonical, aliases] of Object.entries(groups))
  for (const alias of `${canonical} ${aliases}`.split(/\s+/u)) concepts[alias] = canonical;
const cyrillic: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'zh',
  з: 'z',
  и: 'i',
  й: 'i',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'kh',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'shch',
  ъ: '',
  ы: 'y',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
};
export function semanticStem(word: string) {
  const lower = word.toLocaleLowerCase('et');
  if (concepts[lower]) return concepts[lower];
  let value = lower
    .replace(/[а-яёъь]/gu, (c) => cyrillic[c] ?? c)
    .normalize('NFD')
    .replace(/\p{M}/gu, '');
  if (value.length > 6) value = value.replace(/(?:isse|sse|ile|ilt|iga|ing|ed|ga|le|lt|st)$/u, '');
  if (value.length > 5) value = value.replace(/(?:s|i)$/u, '');
  return concepts[value] ?? value;
}
export function semanticWords(text: string) {
  return (normalizeNewsText(text.replace(/['’]s\b/gu, '')).match(/[\p{L}\p{N}]+/gu) ?? [])
    .filter((word) => word.length >= 3 && !NEWS_STOPWORDS.has(word) && !/^[0-9]+$/u.test(word))
    .map(semanticStem);
}
