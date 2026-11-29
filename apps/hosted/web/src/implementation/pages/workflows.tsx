import { useState } from "react";
import { Option } from "effect";
import type { App } from "@executor-js/sdk";
import { Link } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import { ArrowRight02Icon, WorkflowSquare01Icon } from "@hugeicons/core-free-icons";
import { Card } from "@executor-js/ui/components/card";
import { Skeleton } from "@executor-js/ui/components/skeleton";
import { PageFrame, PageHeader } from "@executor-js/ui/dashboard/page";
import { Empty, SearchInput } from "@executor-js/ui/dashboard/common";
import { QueryResult, useQuery, usePreload } from "@executor-js/ui/dashboard/context";
import { productTitle, useDocumentTitle } from "@executor-js/ui/hooks/document-title";
import { HostedFailure, useDashboardAtoms } from "../components/dashboard-bindings.tsx";
import { dashboardAtoms } from "../../contracts/dashboard-bindings.ts";
import { workflowBindings } from "../../contracts/resources.ts";
import { type OrganizationPageReads, useOrganizationRoute } from "../components/organization.tsx";

export const workflowsPageReads: OrganizationPageReads = (organization) => [
  dashboardAtoms(organization).inventory,
];

export const workflowApps = (app: App, apps: readonly App[]): readonly App[] => [
  app,
  ...(app.requirements.uses ?? []).flatMap((slug) => {
    const used = apps.find((item) => item.slug === slug && item.id !== app.id);
    return used === undefined ? [] : [used];
  }),
];

export function WorkflowsPage() {
  const { organization } = useOrganizationRoute();
  const atoms = useDashboardAtoms();
  usePreload(...workflowsPageReads(organization, {}));
  const inventory = useQuery(atoms.inventory);
  const [search, setSearch] = useState("");
  useDocumentTitle(productTitle("Workflows"));
  const apps = Option.isSome(inventory.data)
    ? inventory.data.value.apps.filter((app) => app.activeVersion !== null)
    : [];
  return (
    <PageFrame>
      <PageHeader
        title="Workflows"
        description="Steps across your apps, run on a schedule or by hand."
      />
      <div className="list-toolbar mb-4 flex flex-wrap items-center gap-4 max-[600px]:mb-3">
        <div className="w-[calc((100%_-_2rem)/3)] shrink-0 max-[1100px]:w-[calc((100%_-_1rem)/2)] max-[600px]:w-full">
          <SearchInput value={search} onChange={setSearch} placeholder="Search workflows…" />
        </div>
      </div>
      <QueryResult
        result={inventory.result}
        Failure={HostedFailure}
        retry={inventory.refresh}
        pending={<WorkflowCardsLoading />}
      >
        {() =>
          apps.length === 0 ? (
            <Empty title="No workflows yet">
              Deploy an app that declares a workflow to see it here.
            </Empty>
          ) : (
            <div className="workflow-cards grid grid-cols-3 [grid-auto-rows:1fr] gap-4 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1 max-[600px]:gap-2">
              {apps.map((app) => (
                <AppWorkflowCards
                  key={`${app.id}:${app.activeVersion}`}
                  app={app}
                  apps={apps}
                  search={search}
                />
              ))}
            </div>
          )
        }
      </QueryResult>
    </PageFrame>
  );
}

function AppWorkflowCards({
  app,
  apps,
  search,
}: {
  readonly app: App;
  readonly apps: readonly App[];
  readonly search: string;
}) {
  const { organization, slug: organizationSlug } = useOrganizationRoute();
  const bindings = workflowBindings({
    organization,
    app: app.id,
    version: app.activeVersion ?? undefined,
  });
  const definitions = useQuery(bindings.workflows);
  if (!Option.isSome(definitions.data)) return null;
  const needle = search.trim().toLowerCase();
  const uses = workflowApps(app, apps)
    .map((item) => item.name)
    .join(", ");
  return definitions.data.value
    .filter(
      (workflow) =>
        needle.length === 0 ||
        workflow.name.toLowerCase().includes(needle) ||
        uses.toLowerCase().includes(needle),
    )
    .map((workflow) => (
      <Card asChild key={workflow.name} className="gap-0 rounded-lg p-4 shadow-none">
        <Link
          to="/org/$organizationSlug/workflows/$appId/$workflow"
          params={{ organizationSlug, appId: app.id, workflow: workflow.name }}
          className="workflow-card flex min-h-[137px] min-w-0 flex-col justify-between rounded-[8px] border border-border bg-background p-[16px] [transition:border-color_120ms,_background-color_120ms] hover:border-input hover:bg-muted focus-visible:[outline:2px_solid_var(--ring)] focus-visible:outline-offset-[3px] max-[600px]:min-h-0 max-[600px]:gap-3 max-[600px]:px-3.5 max-[600px]:py-3"
        >
          <span className="flex min-w-0 items-center gap-3">
            <WorkflowIcon />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-medium">{workflow.name}</span>
              {workflow.description && (
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                  {workflow.description}
                </span>
              )}
            </span>
            <HugeiconsIcon
              icon={ArrowRight02Icon}
              size={16}
              className="shrink-0 text-muted-foreground"
              aria-hidden
            />
          </span>
          <span className="block truncate text-xs text-muted-foreground">
            Uses <span className="font-medium text-foreground">{uses}</span>
          </span>
        </Link>
      </Card>
    ));
}

export function WorkflowIcon({ large = false }: { readonly large?: boolean }) {
  return (
    <span
      className={
        large
          ? "inline-flex size-11 shrink-0 items-center justify-center rounded-[10px] border border-border bg-background text-foreground max-[740px]:size-8 max-[740px]:rounded-[7px]"
          : "inline-flex size-8.5 shrink-0 items-center justify-center rounded-[8px] border border-border bg-background text-foreground"
      }
      aria-hidden
    >
      <HugeiconsIcon icon={WorkflowSquare01Icon} size={large ? 20 : 17} />
    </span>
  );
}

function WorkflowCardsLoading() {
  return (
    <div
      role="status"
      aria-label="Loading workflows"
      className="grid grid-cols-3 gap-4 max-[1100px]:grid-cols-2 max-[600px]:grid-cols-1 max-[600px]:gap-2"
    >
      {[0, 1, 2].map((index) => (
        <Skeleton key={index} className="h-[137px] rounded-[8px]" />
      ))}
    </div>
  );
}
