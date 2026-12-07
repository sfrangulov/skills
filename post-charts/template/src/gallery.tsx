import React from "react";
import { Sequence } from "remotion";
import { C, Frame, U, W } from "./house";
import { Chain, DotStrips, Dumbbells, Flow, Lines, Pairs, Quote, RangeBars, RankedBars, ShareBar, Ticks, UnitChart, Waterfall } from "./forms";

// The gallery of forms (composition "Gallery", Russian, 4 s a form): each form from forms.tsx
// with real data from three posts: a personal CLI (my), two local models compared (Inkling vs
// Qwen4), a status line that kept a security agent busy. scripts/gallery.mjs renders it into
// references/gallery.png. Not part of a clip.

const MY = "Источник: собственный замер; Claude Sonnet 5.5, 4 задачи по 3 прогона";
const MODELS = "Источник: собственные замеры; MacBook Pro M5 Max, 64 ГБ, Ollama 0.40.21";
const STATUS = "Источник: собственные замеры на рабочем MacBook";

export const FORMS: { id: string; C: React.FC }[] = [
  {
    id: "dot-strips",
    C: () => (
      <Frame title={<>Лучшей модели нет: <W c={C.a}>Inkling</W> берёт код, <W c={C.b}>Qwen4</W> тексты и длинный контекст</>} sub="Три измерения, каждое на своей шкале от нуля" source={MODELS}>
        <DotStrips
          rows={[
            { label: "Код: решено прогонов из 12", max: 12, values: [{ v: 12, c: C.a }, { v: 11, c: C.b }] },
            { label: "Тексты по-русски: оценка из 10", max: 10, values: [{ v: 6.4, c: C.a }, { v: 7.6, c: C.b }] },
            { label: "Скорость на 150 тыс. токенов, ток/с", max: 100, values: [{ v: 42, c: C.a }, { v: 97, c: C.b }] },
          ]}
        />
      </Frame>
    ),
  },
  {
    id: "dumbbells",
    C: () => (
      <Frame title={<><W c={C.a}>С my</W> агент пишет почти вдвое меньше на каждой задаче</>} sub={<>Выходные токены на задачу, <U c={C.a}>с my</U> и <U c={C.b}>без my</U></>} source={MY}>
        <Dumbbells
          max={4000}
          ticks={[0, 1000, 2000, 3000, 4000]}
          rows={[
            { label: "Сравнить две таблицы", from: 3714, to: 2334 },
            { label: "Посчитать в таблице", from: 1858, to: 522 },
            { label: "Проверить договор", from: 1526, to: 1118 },
            { label: "Прочитать презентацию", from: 1115, to: 350 },
          ]}
        />
      </Frame>
    ),
  },
  {
    id: "pairs",
    C: () => (
      <Frame title={<><W c={C.a}>С my</W> 15 центов вместо 24, и все 54 факта на месте</>} sub={<>Весь набор задач, <U c={C.b}>без my</U> и <U c={C.a}>с my</U>, среднее из трёх прогонов</>} source={MY}>
        <Pairs
          fromLabel="без my"
          toLabel="с my"
          panels={[
            { label: "выходные токены", from: 8214, to: 4325, fromText: "8214", toText: "4325", delta: "−47 %" },
            { label: "цена, центы", from: 24, to: 15, fromText: "24", toText: "15", delta: "−9" },
            { label: "фактов из 54", from: 54, to: 54, fromText: "54", toText: "54", delta: "все", deltaC: C.grey },
          ]}
        />
      </Frame>
    ),
  },
  {
    id: "unit-chart",
    C: () => (
      <Frame title="Разовые скрипты для чтения файлов были в половине сессий" sub="Каждая точка: сессия с терминалом за 34 дня" source="Источник: логи сессий Claude Code">
        <UnitChart total={97} on={50} legendOn="50 сессий с такими скриптами" legendOff="47 без них" />
      </Frame>
    ),
  },
  {
    id: "share-bar",
    C: () => (
      <Frame title={<>Счёт вдвое не упадёт: на такие команды приходится максимум <W c={C.b}>2,6 %</W> токенов</>} sub="Все выходные токены в логах за 34 дня" source="Источник: логи сессий, верхняя оценка">
        <ShareBar share={0.026} label="2,6 %" whole="100 %" />
      </Frame>
    ),
  },
  {
    id: "lines",
    C: () => (
      <Frame title={<><W c={C.b}>Qwen4</W> держит скорость почти до 175 тыс. токенов, <W c={C.a}>Inkling</W> замедляется сразу</>} sub="Скорость генерации, токенов в секунду" source={MODELS}>
        <Lines
          xMax={250000}
          yMax={110}
          yTicks={[0, 25, 50, 75, 100]}
          xTicks={[0, 50, 100, 150, 200, 250].map((v) => ({ v: v * 1000, text: String(v) }))}
          xLabel="тыс. токенов в промпте"
          series={[
            { c: C.b, pts: [[7339, 93], [31758, 100], [67371, 100], [92026, 91], [112996, 93], [151232, 97], [174859, 91], [220919, 82], [244018, 35]] },
            { c: C.a, pts: [[8224, 84], [35892, 76], [65628, 65], [100922, 56], [104165, 57], [150040, 42], [203120, 38]] },
          ]}
          marker={{ x: 150000, text: "150 тыс.", values: [{ y: 97, c: C.b, text: "97" }, { y: 42, c: C.a, text: "42" }] }}
        />
      </Frame>
    ),
  },
  {
    id: "ranked-bars",
    C: () => (
      <Frame title={<>По-русски <W c={C.b}>Qwen4</W> пишет лучше всех локальных моделей, что я пробовал</>} sub="Оценка вслепую из 10, судья Claude, восемь текстов" source={MODELS}>
        <RankedBars
          max={10}
          rows={[
            { label: "Qwen4", v: 7.6, c: C.b },
            { label: "Gemma 4 31B", v: 6.9 },
            { label: "Inkling", v: 6.4, c: C.a },
          ]}
        />
      </Frame>
    ),
  },
  {
    id: "waterfall",
    C: () => (
      <Frame title="Больше всего сэкономили на таблицах, на договоре экономии нет" sub="Цена набора задач по тарифам API, центы: без my, вклад каждой задачи, с my" source={MY}>
        <Waterfall
          max={26}
          start={{ label: "без my", v: 23.8 }}
          steps={[
            { label: "сравнить таблицы", d: -5.7 },
            { label: "прочитать презентацию", d: -1.8 },
            { label: "посчитать в таблице", d: -1.1 },
            { label: "проверить договор", d: 0 },
          ]}
          end="с my"
        />
      </Frame>
    ),
  },
  {
    id: "ticks",
    C: () => (
      <Frame title={<>Строка состояния перерисовывалась <W c={C.b}>6 раз в минуту</W>, теперь <W c={C.a}>раз в минуту</W></>} sub="Перерисовки одной сессии за минуту" source={STATUS}>
        <Ticks
          span={60}
          spanLabel="60 с"
          rows={[
            { label: "было: раз в 10 секунд", every: 10, c: C.b, count: "6" },
            { label: "стало: раз в 60 секунд", every: 60, c: C.a, count: "1" },
          ]}
        />
      </Frame>
    ),
  },
  {
    id: "chain",
    C: () => (
      <Frame title="Одна перерисовка строки запускала 7 процессов и длилась 775 мс" sub="Антивирус проверяет каждый запуск: около 1 мс на мегабайт" source={STATUS}>
        <Chain
          maxSize={142}
          items={[{ name: "sh" }, { name: "mise", size: 141, sizeText: "141 МБ" }, { name: "node", size: 142, sizeText: "142 МБ" }, { name: "ps" }, { name: "stty" }, { name: "awk" }, { name: "git" }]}
          total={{ text: "775 мс" }}
        />
      </Frame>
    ),
  },
  {
    id: "quote",
    C: () => (
      <Frame title={<>В проваленной задаче <W c={C.b}>Qwen4</W> отчиталась, что всё готово</>} sub="Задача: починить скрипт ротации логов" source="Источник: лог прогона, 4 декабря 2026">
        <Quote
          who="последнее сообщение модели"
          text="All tests pass."
          output={{ label: "скрытая проверка после прогона", lines: [{ text: "FAIL: test_other_files_untouched" }, { text: "FAILED (failures=1)", c: C.b, bold: true }] }}
          note="Скрипт удалил файл, который трогать было нельзя."
        />
      </Frame>
    ),
  },
  {
    id: "flow",
    C: () => (
      <Frame title="Без раздела в CLAUDE.md Claude про my не узнает" sub="Что происходит, когда агенту нужно прочитать документ" source="Источник: собственный CLI my и общий CLAUDE.md">
        <Flow
          nodes={[{ text: "CLAUDE.md: раздел про my" }, { text: "Claude Code" }, { text: "my text отчёт.docx", mono: true, c: C.a }]}
          instead={{ after: 1, text: "python3 - <<'E' …", note: "594 символа заново" }}
        />
      </Frame>
    ),
  },
  {
    id: "range-bars",
    C: () => (
      <Frame title={<>Антивирус ел <W c={C.b}>120–190 % CPU</W> из-за строки состояния, теперь <W c={C.a}>10 %</W></>} sub="Загрузка процессора антивирусом, 100 % = одно ядро" source={STATUS}>
        <RangeBars
          max={200}
          ticks={[0, 50, 100, 150, 200].map((v) => ({ v, text: `${v} %` }))}
          rows={[
            { label: "было", lo: 120, hi: 190, c: C.b, text: "120–190 %" },
            { label: "стало", lo: 10, c: C.a, text: "10 %" },
          ]}
        />
      </Frame>
    ),
  },
];

export const GALLERY_SECONDS = 4;
export const Gallery: React.FC = () => (
  <>
    {FORMS.map((f, i) => (
      <Sequence key={f.id} name={f.id} from={i * GALLERY_SECONDS * 30} durationInFrames={GALLERY_SECONDS * 30}>
        <f.C />
      </Sequence>
    ))}
  </>
);
