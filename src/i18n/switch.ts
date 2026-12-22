/** Зміна мови: запам’ятати вибір і місце, перезавантажити сторінку, повернути користувача туди, де він був. */
import { useJourney } from '../journey/store';
import { useApp } from '../store/app';
import { useRun } from '../store/run';
import { EXAMPLES } from '../ui/SamplingControls';
import { LANG, LANG_KEY, type Lang } from './lang';

const SNAPSHOT = 'inside-ai-view';

const snapshot = () => {
  const { intro, mode, explore, journey, flat } = useApp.getState(), { frames, layer, head } = useJourney.getState(), { prompt, params, seed } = useRun.getState();
  const at = frames[Math.min(journey.frame, frames.length - 1)];
  // Власний текст запиту не переносимо: модель іншої мови його не зрозуміє. Приклад міняємо на його переклад.
  return { app: { intro, mode, explore, flat }, journey, stage: at.stage.id, gen: at.gen, layer, head, params, seed, example: EXAMPLES.indexOf(prompt) };
};

export function switchLang(lang: Lang) {
  if (lang === LANG) return;
  const url = new URL(location.href);
  url.searchParams.delete('lang');
  try {
    localStorage.setItem(LANG_KEY, lang);
    sessionStorage.setItem(SNAPSHOT, JSON.stringify(snapshot()));
  } catch { url.searchParams.set('lang', lang); /* сховище вимкнено: передаємо мову в адресі */ }
  history.replaceState(null, '', url);
  location.reload();
}

export function restoreView() {
  let saved: ReturnType<typeof snapshot>;
  try {
    const raw = sessionStorage.getItem(SNAPSHOT);
    if (!raw) return;
    sessionStorage.removeItem(SNAPSHOT);
    saved = JSON.parse(raw);
  } catch { return; }
  useApp.setState({ ...saved.app, journey: { ...saved.journey, frame: 0 } });
  useJourney.setState({ layer: saved.layer, head: saved.head });
  useRun.setState({ params: saved.params, seed: saved.seed, ...(saved.example >= 0 && { prompt: EXAMPLES[saved.example] }) });
  // Кадри циклу з’являться лише після першого запуску моделі: відповідь іншою мовою має іншу довжину
  const stop = useRun.subscribe(({ run }) => {
    if (!run) return;
    stop();
    const { frames } = useJourney.getState(), same = frames.map((f, i) => ({ f, i })).filter(({ f }) => f.stage.id === saved.stage);
    const frame = (same.find(({ f }) => f.gen === saved.gen) ?? same.at(-1))?.i ?? 0;
    useApp.setState((s) => ({ journey: { ...s.journey, frame } }));
  });
}
