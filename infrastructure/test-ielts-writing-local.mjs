import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const origin = process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3000";

async function request(path, status, { cookie, body } = {}) {
  const method = body === undefined ? "GET" : "POST";
  const response = await fetch(`${origin}/api/backend${path}`, {
    method,
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }) },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(response.status, status, `${method} ${path}`);
  return response;
}

async function register() {
  const response = await request("/auth/register", 201, {
    body: { email: `writing-${randomUUID()}@example.test`, displayName: "Kiểm thử IELTS Writing", password: randomUUID() },
  });
  return response.headers.get("set-cookie").split(";")[0];
}

const [cookie, other] = await Promise.all([register(), register()]);
const promptsPath = "/writing/prompts";
await request(promptsPath, 401);
await request(`${promptsPath}?task=3`, 400, { cookie });
const prompts = await (await request(promptsPath, 200, { cookie })).json();
assert.deepEqual(prompts.map(({ track, task }) => [track, task]), [
  ["academic", 1], ["general", 1], ["academic", 2], ["general", 2],
]);

const partOne = `The table compares the ways people travelled to work in Brookfield between 2012 and 2022. Overall, cars remained the most common mode of transport throughout the period, although their share fell considerably. Meanwhile, cycling gained the most ground, and walking showed almost no change.

In 2012, 52 percent of commuters used a car, more than twice the share travelling by bus. By 2017, the car figure had fallen to 46 percent, and it dropped to 38 percent in 2022. Bus use rose gradually from 24 to 27 percent over the same decade, narrowing the gap between the two modes.

The percentage travelling by bicycle doubled from 10 to 20 percent. This made cycling more popular than walking in the final year. Walking accounted for 14 percent in 2012, rose slightly to 15 percent in 2017, and remained at that level in 2022. By the end of the period, the bus still carried a larger share than either cycling or walking.`;

const partTwo = `Cities have to choose how to spend limited public funds. Supporters of parks argue that outdoor spaces improve daily life, while others believe that faster journeys should come first. In my view, the priority depends on whether residents already have reliable transport to work and essential services.

Public spaces provide places to exercise and meet neighbours without paying an entrance fee. This matters in dense areas where few families have a garden. For example, a small park beside several apartment buildings can provide children with somewhere safe to play after school. Trees and shaded paths can also make walking more comfortable on hot days, especially for older residents.

Investment in public transport can benefit an even larger population when the existing network is unreliable. A bus lane and more frequent services can shorten commutes for workers who cannot afford a car. If passengers trust the timetable, more people may choose the bus instead of driving, which could reduce congestion. The benefits are strongest on busy routes where crowded buses currently lose time in traffic. Improving the service can also help people reach hospitals or colleges beyond their immediate neighbourhood.

I believe that cities with serious transport gaps should first fund improvements on the routes people depend on most. However, once essential journeys are reliable, the next investment should address the shortage of public space in neighbourhoods that lack parks. Both goals support a better quality of life, and a city can decide between them by examining which needs its residents cannot currently meet.`;

for (const [task, essay] of [[1, partOne], [2, partTwo]]) {
  const [prompt] = await (await request(`${promptsPath}?track=academic&task=${task}`, 200, { cookie })).json();
  const start = () => request("/writing/attempts", 201, { cookie, body: { promptId: prompt.id } }).then(response => response.json());
  const [attempt, duplicate] = await Promise.all([start(), start()]);
  assert.equal(attempt.id, duplicate.id);
  assert.equal(attempt.revision, 0);
  assert.equal(Boolean(attempt.prompt.table), task === 1);
  assert.equal(attempt.prompt.minimumWords, task === 1 ? 150 : 250);
  assert.equal(attempt.prompt.suggestedMinutes, task === 1 ? 20 : 40);
  assert.ok(!("signals" in attempt.prompt));
  const path = `/writing/attempts/${attempt.id}`;
  const save = (draft, revision, status = 200) => request(`${path}/draft`, status, { cookie, body: { essay: draft, revision } }).then(response => response.json());
  const submit = (revision, status = 200) => request(`${path}/submit`, status, { cookie, body: { revision } }).then(response => response.json());
  await request(path, 401);
  await request(path, 404, { cookie: other });
  await request(`${path}/draft`, 404, { cookie: other, body: { essay, revision: 0 } });
  await request(`${path}/submit`, 404, { cookie: other, body: { revision: 0 } });
  assert.equal((await submit(0, 400)).code, "empty_essay");

  const longDraft = "Draft paragraph. ".repeat(400);
  const draft = await save(longDraft, 0);
  assert.deepEqual(await (await request(path, 200, { cookie })).json(), draft);
  assert.equal(draft.essay, longDraft);
  assert.equal((await save(longDraft, 0)).revision, draft.revision);
  const updated = await save(essay, draft.revision);
  const conflict = await save("Edit from another tab", draft.revision, 409);
  assert.equal(conflict.code, "revision_conflict");
  assert.equal(conflict.current.essay, essay);
  assert.equal((await submit(draft.revision, 409)).current.revision, updated.revision);

  const [result, retry] = await Promise.all([submit(updated.revision), submit(updated.revision)]);
  assert.deepEqual(retry, result);
  assert.deepEqual(await (await request(path, 200, { cookie })).json(), result);
  assert.equal(result.essay, essay);
  assert.ok(result.submittedAt);
  assert.equal(result.feedback.method, "local-signals-v1");
  assert.equal(result.feedback.criteria.length, 4);
  assert.ok(result.feedback.criteria.every(item => item.observation && item.nextStep));
  assert.ok(result.feedback.wordCount >= prompt.minimumWords);
  assert.ok(result.feedback.estimatedBand > 4 && result.feedback.estimatedBand <= 9);
  assert.equal((await save("Edit after submission", updated.revision, 409)).code, "submitted");
  const [listed] = await (await request(`${promptsPath}?track=academic&task=${task}`, 200, { cookie })).json();
  assert.equal(listed.latestAttemptId, attempt.id);
  assert.equal(listed.activeAttemptId ?? null, null);
  assert.notEqual((await start()).id, attempt.id);
}

const [letter] = await (await request(`${promptsPath}?track=general&task=1`, 200, { cookie })).json();
const letterAttempt = await (await request("/writing/attempts", 201, { cookie, body: { promptId: letter.id } })).json();
assert.match(letterAttempt.prompt.instructions[0], /letter/i);
const briefDraft = await (await request(`/writing/attempts/${letterAttempt.id}/draft`, 200, {
  cookie, body: { essay: "I like drawing.", revision: 0 },
})).json();
const briefResult = await (await request(`/writing/attempts/${letterAttempt.id}/submit`, 200, {
  cookie, body: { revision: briefDraft.revision },
})).json();
assert.equal(briefResult.feedback.wordCount, 3);
assert.ok(briefResult.feedback.estimatedBand <= 4);
console.log("IELTS Writing Task 1 and Task 2 passed: catalogue, ownership, save/reload, conflicts, submit, feedback and band.");
