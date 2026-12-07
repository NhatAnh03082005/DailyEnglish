export type Part5Test = {
  id: string;
  title: string;
  collection: string;
  questions: number;
  suggestedMinutes: number;
  status: "new" | "in_progress" | "completed";
  latestResult?: string;
};

export const part5Tests: Part5Test[] = [
  {
    id: "11111111-1111-4111-8111-111111111111",
    title: "TOEIC Part 5 · Business Travel",
    collection: "ETS",
    questions: 30,
    suggestedMinutes: 18,
    status: "completed",
    latestResult: "26/30 câu đúng",
  },
  {
    id: "22222222-2222-4222-8222-222222222222",
    title: "TOEIC Part 5 · Office Policy",
    collection: "YBM",
    questions: 25,
    suggestedMinutes: 15,
    status: "new",
  },
  {
    id: "33333333-3333-4333-8333-333333333333",
    title: "TOEIC Part 5 · Recruitment",
    collection: "ETS",
    questions: 30,
    suggestedMinutes: 18,
    status: "in_progress",
    latestResult: "12/30 câu đã làm",
  },
];
