import React from "react";
import { Appear, C, Cover, Frame, MONO, prog, Typed, U, useNum, useT, useText, W } from "./house";
import { Dumbbells, Flow, Pairs, ShareBar, UnitChart } from "./forms";
import scriptData from "./data/script.json";

// The sample: the post about `my`, a personal CLI that stopped the agent writing one-off
// scripts to read files. Replace this file with the scenes of your own story; keep SCENES.
// Every number on screen is in the post or in facts.md with its source.
// Series: a = with my (blue), b = without my (claret).

const BENCH_RU = "Источник: собственный замер; Claude Sonnet 5.5, выдуманные файлы, 4 задачи по 3 прогона";
const BENCH_EN = "Source: own benchmark; Claude Sonnet 5.5, made-up files, 4 tasks, 3 runs each";

// 0. The cover: the topic in the post's words over the subject itself, a real one-off script the
// agent wrote; the command that replaced it types in under it. The findings start in scene 1.
const Intro: React.FC = () => {
  const t = useT();
  const tx = useText();
  const script = scriptData.script;
  const shown = Math.floor(script.length * prog(t, 0.2, 1.4));
  return (
    <Cover
      title={tx("Как я отучил Claude Code писать скрипт на каждый файл", "How I got Claude Code to stop writing a script for every file")}
      sub={tx("Личный CLI my: что он сэкономил и где экономии нет", "A personal CLI, my: what it saved, and where it saved nothing")}
      source={tx("Источник: скрипт, который Claude написал в задаче «сравнить две таблицы»", "Source: the script Claude wrote for the task “compare two workbooks”")}
    >
      <div style={{ position: "absolute", left: 72, top: 450, width: 936, borderLeft: `6px solid ${C.b}`, padding: "4px 0 4px 22px", fontFamily: MONO, fontSize: 17, lineHeight: 1.5, color: C.code, whiteSpace: "pre", height: 11 * 17 * 1.5 + 8, overflow: "hidden", opacity: 0.75, WebkitMaskImage: "linear-gradient(to bottom, black 65%, transparent)" }} data-check-skip="" data-texture="">
        {script.slice(0, shown)}
      </div>
      <div style={{ position: "absolute", left: 72, top: 790, padding: "14px 28px", background: C.bg, border: `4px solid ${C.a}`, borderRadius: 12, opacity: prog(t, 1.6, 0.3) }}>
        <Typed text={tx("my text отчёт.docx", "my text report.docx")} at={1.8} cps={16} style={{ fontSize: 56, fontWeight: 700, color: C.a }} />
      </div>
    </Cover>
  );
};

// 1. The finding from the logs: 97 sessions as dots; the 50 with reading scripts turn claret.
const Logs: React.FC = () => {
  const tx = useText();
  return (
    <Frame
      title={tx("Чтобы прочитать файл, Claude Code 1058 раз писал разовый скрипт", "To read a file, Claude Code wrote a one-off script 1,058 times")}
      sub={tx("Мои логи за 34 дня: 97 сессий с терминалом, около 40 тысяч команд", "My logs for 34 days: 97 sessions with the shell, about 40,000 commands")}
      source={tx("Источник: логи сессий Claude Code за 34 дня", "Source: Claude Code session logs, 34 days")}
    >
      <UnitChart total={97} on={50} legendOn={tx("50 сессий с такими скриптами", "50 sessions with such scripts")} legendOff={tx("47 без них", "47 without")} />
    </Frame>
  );
};

// 1 символ, 2 символа, 5 символов; 1 character, 2 characters
const useChars = () => {
  const tx = useText();
  return (n: number) => {
    const a = n % 10,
      b = n % 100;
    const ru = a === 1 && b !== 11 ? "символ" : a >= 2 && a <= 4 && (b < 12 || b > 14) ? "символа" : "символов";
    return `${n} ${tx(ru, n === 1 ? "character" : "characters")}`;
  };
};

// 2. One such script as the agent wrote it, against the command now. The counter is the data.
const Script: React.FC = () => {
  const t = useT();
  const tx = useText();
  const chars = useChars();
  const script = scriptData.script;
  const shown = Math.floor(script.length * prog(t, 0.3, 1.3));
  const cmd = tx("my text отчёт.docx", "my text report.docx");
  const nc = Math.max(0, Math.min(cmd.length, Math.floor((t - 2.2) * 16)));
  return (
    <Frame
      title={tx("Каждый раз Claude пишет такой скрипт заново. Теперь вместо него одна команда", "Claude writes a script like this every time. Now one command does it")}
      sub={tx("Типичный такой скрипт в логах длиной около 640 символов", "The typical one in the logs is about 640 characters long")}
      source={tx("Источник: прогон задачи «сравнить две таблицы» без my", "Source: a run of the task “compare two workbooks” without my")}
    >
      <div style={{ position: "absolute", left: 72, top: 360, width: 936 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 26, color: C.grey }}>
          <span>{tx("один такой скрипт из замера", "one such script from the benchmark")}</span>
          <span style={{ color: C.b, fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{chars(shown)}</span>
        </div>
        <div style={{ marginTop: 10, borderLeft: `6px solid ${C.b}`, padding: "4px 0 4px 22px", fontFamily: MONO, fontSize: 15.5, lineHeight: 1.5, color: C.code, whiteSpace: "pre", height: 13 * 15.5 * 1.5 + 8, overflow: "hidden" }} data-check-skip="" data-texture="">
          {script.slice(0, shown)}
        </div>
        <div style={{ marginTop: 44, display: "flex", justifyContent: "space-between", fontSize: 26, color: C.grey, opacity: prog(t, 1.9, 0.3) }}>
          <span>{tx("теперь", "now")}</span>
          <span style={{ color: C.a, fontWeight: 600 }}>{nc > 0 ? chars(nc) : ""}</span>
        </div>
        <div style={{ marginTop: 10, borderLeft: `6px solid ${C.a}`, padding: "6px 0 6px 22px", height: 90, opacity: prog(t, 1.9, 0.3) }}>
          <Typed text={cmd} at={2.2} cps={16} style={{ fontSize: 62, fontWeight: 700 }} />
        </div>
      </div>
    </Frame>
  );
};

// 3. Why the agent uses the tool: one section in CLAUDE.md, drawn as what calls what.
const Tool: React.FC = () => {
  const tx = useText();
  return (
    <Frame
      title={tx("Без раздела в CLAUDE.md Claude про my не узнает", "Without a section in CLAUDE.md, Claude would not know about my")}
      sub={tx("my: личный CLI, собран за день, около 3000 строк кода и 75 тестов", "my: a personal CLI built in a day, about 3,000 lines and 75 tests")}
      source={tx("Источник: собственный CLI my и общий CLAUDE.md", "Source: my own CLI and my global CLAUDE.md")}
    >
      <Flow
        nodes={[{ text: tx("CLAUDE.md: раздел про my", "CLAUDE.md: a section on my") }, { text: "Claude Code" }, { text: tx("my text отчёт.docx", "my text report.docx"), mono: true, c: C.a }]}
        instead={{ after: 1, text: "python3 - <<'E' …", note: tx("594 символа заново", "594 characters, again") }}
      />
    </Frame>
  );
};

// 4. Per task: the "with my" dot slides down from "without" to its value.
const TASKS: { ru: string; en: string; b: number; a: number }[] = [
  { ru: "Сравнить две таблицы", en: "Compare two workbooks", b: 3714, a: 2334 },
  { ru: "Посчитать в таблице", en: "Calculate in a sheet", b: 1858, a: 522 },
  { ru: "Проверить договор", en: "Review a contract", b: 1526, a: 1118 },
  { ru: "Прочитать презентацию", en: "Read a deck", b: 1115, a: 350 },
];
const PerTask: React.FC = () => {
  const tx = useText();
  return (
    <Frame
      title={
        <>
          <W c={C.a}>{tx("С my", "With my")}</W>
          {tx(" агент пишет почти вдвое меньше: 4325 выходных токенов вместо 8214", ", the agent writes almost half as much: 4,325 output tokens instead of 8,214")}
        </>
      }
      sub={
        <>
          {tx("Выходные токены на задачу, ", "Output tokens per task, ")}
          <U c={C.a}>{tx("с my", "with my")}</U>
          {tx(" и ", " and ")}
          <U c={C.b}>{tx("без my", "without")}</U>
          {tx(", среднее из трёх прогонов", ", mean of three runs")}
        </>
      }
      source={tx(BENCH_RU, BENCH_EN)}
    >
      <Dumbbells max={4000} ticks={[0, 1000, 2000, 3000, 4000]} rows={TASKS.map((k) => ({ label: tx(k.ru, k.en), from: k.b, to: k.a }))} />
    </Frame>
  );
};

// 5. The whole set: a pair of bars per measure, each in its own units, the change above.
const Totals: React.FC = () => {
  const tx = useText();
  const num = useNum();
  return (
    <Frame
      title={
        <>
          <W c={C.a}>{tx("С my", "With my")}</W>
          {tx(" 15 центов вместо 24, и все 54 факта на месте", ", $0.15 instead of $0.24, and all 54 facts still right")}
        </>
      }
      sub={
        <>
          {tx("Весь набор из четырёх задач, ", "The whole set of four tasks, ")}
          <U c={C.b}>{tx("без my", "without")}</U>
          {tx(" и ", " and ")}
          <U c={C.a}>{tx("с my", "with my")}</U>
          {tx(", среднее из трёх прогонов", ", mean of three runs")}
        </>
      }
      source={tx(BENCH_RU, BENCH_EN)}
    >
      <Pairs
        fromLabel={tx("без my", "without")}
        toLabel={tx("с my", "with my")}
        panels={[
          { label: tx("выходные токены", "output tokens"), from: 8214, to: 4325, fromText: num(8214), toText: num(4325), delta: tx("−47 %", "−47%") },
          { label: tx("цена, центы", "cost, $"), from: 24, to: 15, fromText: tx("24", "0.24"), toText: tx("15", "0.15"), delta: tx("−9", "−0.09") },
          { label: tx("фактов из 54", "facts of 54"), from: 54, to: 54, fromText: "54", toText: "54", delta: tx("все", "all"), deltaC: C.grey },
        ]}
      />
    </Frame>
  );
};

// 6. The honest part: those commands are at most 2.6 % of output tokens in the logs.
const Share: React.FC = () => {
  const tx = useText();
  const pct = tx("2,6 %", "2.6%");
  return (
    <Frame
      title={
        <>
          {tx("Но счёт вдвое не упадёт: на такие команды приходится максимум ", "But my bill won't halve: those commands are at most ")}
          <W c={C.b}>{pct}</W>
          {tx(" выходных токенов", " of output tokens")}
        </>
      }
      sub={tx("Все выходные токены в логах за 34 дня и доля сообщений с командами для чтения файлов", "All output tokens in 34 days of logs, and the share in messages with file-reading commands")}
      source={tx("Источник: логи сессий за 34 дня; 1,32 млн из 51,4 млн выходных токенов, верхняя оценка", "Source: session logs, 34 days; 1.32M of 51.4M output tokens, an upper bound")}
    >
      <ShareBar share={0.026} label={pct} whole={tx("100 %", "100%")} />
      <Appear at={1.7} style={{ position: "absolute", left: 72, top: 700, width: 936, fontSize: 36, lineHeight: 1.4 }}>
        {tx("Зато чтение документа теперь работает одинаково каждый раз: команду один раз проверили тестами.", "But reading a document now works the same way every time: the command was tested once.")}
      </Appear>
    </Frame>
  );
};

// 7. The recipe; the loop ends here.
const Recipe: React.FC = () => {
  const tx = useText();
  const steps = [
    tx("Загляните в логи и найдите, что агент всё время делает руками", "Look in your logs for what the agent keeps doing by hand"),
    tx("Сделайте из этого команду", "Make it a command"),
    tx("Впишите её в CLAUDE.md", "Tell the agent about it in CLAUDE.md"),
    tx("Померьте на тех же задачах", "Measure on the same tasks"),
  ];
  return (
    <Frame title={tx("Если хочется попробовать", "If you want to try it")}>
      <div style={{ position: "absolute", left: 72, top: 260, width: 936 }}>
        {steps.map((s, i) => (
          <Appear key={s} at={0.2 + i * 0.4} style={{ display: "flex", gap: 30, alignItems: "baseline", marginBottom: 44 }}>
            <span data-check-skip="" style={{ fontSize: 64, fontWeight: 600, color: C.b, width: 50, flex: "none" }}>
              {i + 1}
            </span>
            <span style={{ fontSize: 42, lineHeight: 1.25 }}>{s}</span>
          </Appear>
        ))}
      </div>
    </Frame>
  );
};

// timeline.json lists these ids in order with their lengths.
export const SCENES: Record<string, React.FC> = {
  cover: Intro,
  logs: Logs,
  script: Script,
  tool: Tool,
  "per-task": PerTask,
  totals: Totals,
  share: Share,
  recipe: Recipe,
};
