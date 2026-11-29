import { expect, layer } from "@effect/vitest";
import { Clock, Effect } from "effect";
import { randomUUID } from "node:crypto";
import { scenarios } from "../test-plan.ts";
import { Api, body } from "../support/api.ts";
import { Actors } from "../support/actors.ts";
import { Browser } from "../support/browser.ts";
import { HostedLive, withHostedCase } from "../support/case.ts";
import { App, Resource } from "../support/contracts.ts";
import { appsManifest } from "../support/apps-release.ts";
import { WorkflowRun } from "../support/workflow-app.ts";

const target = `import { defineApp, mutation, query, number, object, router } from "apps";
const double = query({ input: object({ n: number() }) }, async (_ctx, input) => ({ doubled: input.n * 2 }));
const add = mutation({ input: object({ a: number(), b: number() }) }, async (_ctx, input) => ({ sum: input.a + input.b }));
export default defineApp({}, { tools: router({ double, add }) });`;

const pipeline = (
  slug: string,
) => `import { defineApp, query, workflow, number, object, router } from "apps";
export default defineApp({ uses: [${JSON.stringify(slug)}] }, async () => ({
  tools: router({ ping: query({ input: object({}) }, async () => "pong") }),
  workflows: {
    combine: workflow({ description: "Doubles a number and adds one", input: object({ n: number() }) }, async (ctx, input) => {
      const doubled = await ctx.step.do("double", (step) => step.tools[${JSON.stringify(slug)}].double({ n: input.n }));
      const added = await ctx.step.do("add", (step) => step.tools[${JSON.stringify(slug)}].add({ a: doubled.doubled, b: 1 }));
      return added.sum;
    }),
  },
}));`;

layer(HostedLive, { excludeTestServices: true })("Workflows section", (it) => {
  it.effect(scenarios.workflowsSection.title, (context) =>
    withHostedCase(
      context,
      Effect.gen(function* () {
        const api = yield* Api,
          actors = yield* Actors,
          browser = yield* Browser;
        const prefix = `/api/organizations/${actors.organization.id}`;
        const apps: string[] = [];
        yield* Effect.addFinalizer(() =>
          Effect.gen(function* () {
            for (const app of apps.toReversed())
              yield* api.request(actors.owner, "DELETE", `${prefix}/apps/${app}`);
          }).pipe(Effect.orDie),
        );
        const deploy = (label: string, content: string) =>
          Effect.gen(function* () {
            const deployed = yield* api.request(actors.owner, "POST", `${prefix}/apps/deploy`, {
              name: `${label} ${randomUUID().slice(0, 8)}`,
              files: [{ path: "index.ts", content }, appsManifest],
            });
            expect(deployed.status, JSON.stringify(deployed.body)).toBe(200);
            const app = yield* body(App, deployed);
            apps.push(app.id);
            return app;
          });

        const math = yield* deploy("Section math", target);
        const flow = yield* deploy("Section flow", pipeline(math.slug));
        const path = `${prefix}/apps/${flow.id}`;
        const started = yield* api.request(actors.owner, "POST", `${path}/workflow-runs`, {
          workflow: "combine",
          input: { n: 20 },
        });
        expect(started.status, JSON.stringify(started.body)).toBe(200);
        const run = (yield* body(Resource, started)).id;
        const deadline = (yield* Clock.currentTimeMillis) + 30_000;
        for (;;) {
          const read = yield* api.request(actors.owner, "GET", `${path}/workflow-runs/${run}`);
          expect(read.status, JSON.stringify(read.body)).toBe(200);
          const state = yield* body(WorkflowRun, read);
          if (state.status === "complete") {
            expect(state.output).toBe(41);
            break;
          }
          expect(state.status, JSON.stringify(state)).not.toBe("errored");
          expect(yield* Clock.currentTimeMillis, JSON.stringify(state)).toBeLessThan(deadline);
          yield* Effect.sleep("200 millis");
        }

        yield* browser.login(actors.owner);
        yield* browser.use("Open Workflows from the sidebar", (page) =>
          page
            .goto(`/org/${actors.organization.slug}/apps`)
            .then(() =>
              page
                .getByRole("navigation", { name: "Main navigation" })
                .first()
                .getByRole("link", { name: "Workflows", exact: true })
                .click(),
            )
            .then(() => page.getByRole("heading", { name: "Workflows", level: 1 }).waitFor()),
        );
        const card = yield* browser.use("The workflow is listed with the apps it uses", (page) => {
          const link = page.getByRole("link").filter({ hasText: "Doubles a number and adds one" });
          return link
            .waitFor()
            .then(() => link.innerText())
            .then((text) => ({ text }));
        });
        expect(card.text).toContain("combine");
        expect(card.text).toContain(`Uses ${flow.name}, ${math.name}`);
        yield* browser.checkpoint("Workflows beside Apps");
        yield* browser.use("Open the workflow", (page) =>
          page
            .getByRole("link")
            .filter({ hasText: "Doubles a number and adds one" })
            .click()
            .then(() => page.getByRole("heading", { name: "combine", level: 1 }).waitFor()),
        );
        const shown = yield* browser.use("Its page lists the apps it reaches and its run", (page) =>
          page
            .getByRole("button", { name: "View combine run: Complete" })
            .waitFor()
            .then(() => page.getByRole("region", { name: "Apps" }).innerText())
            .then((apps) => ({ apps })),
        );
        expect(shown.apps).toContain(flow.name);
        expect(shown.apps).toContain(math.name);
        expect(shown.apps).toContain(`ctx.tools.${math.slug}`);
        yield* browser.checkpoint("Workflow page");
      }),
    ),
  );
});
