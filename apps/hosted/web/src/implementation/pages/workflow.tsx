import { Option } from "effect";
import type { AppId } from "@executor-js/sdk";
import { Link } from "@tanstack/react-router";
import { HugeiconsIcon } from "@hugeicons/react";
import {
  ArrowLeft02Icon,
  GridViewIcon,
  PackageIcon,
  Settings05Icon,
  SourceCodeIcon,
} from "@hugeicons/core-free-icons";
import { Skeleton } from "@executor-js/ui/components/skeleton";
import { AppIcon } from "@executor-js/ui/dashboard/common";
import { WorkflowRuns } from "@executor-js/ui/dashboard/app-workflows";
import { WorkflowStart, WorkflowTerminate } from "@executor-js/ui/dashboard/workflow-actions";
import { WorkflowRunsLoading } from "@executor-js/ui/dashboard/app-browser-loading";
import { EmptyStatePanel } from "@executor-js/ui/dashboard/empty-state";
import { useDashboard, useQuery, usePreload } from "@executor-js/ui/dashboard/context";
import { productTitle, useDocumentTitle } from "@executor-js/ui/hooks/document-title";
import { HostedFailure, useDashboardAtoms } from "../components/dashboard-bindings.tsx";
import { workflowBindings } from "../../contracts/resources.ts";
import { useOrganizationRoute } from "../components/organization.tsx";
import { WorkflowIcon, workflowApps, workflowsPageReads } from "./workflows.tsx";

export const workflowPageReads = workflowsPageReads;

const tabBase =
  "relative flex min-h-11 shrink-0 items-center gap-2 rounded-t-lg border px-4 text-[13px] transition-colors max-[740px]:px-3";
const tab = `${tabBase} border-transparent text-muted-foreground hover:bg-muted/30 hover:text-foreground`;
const current = `${tabBase} border-border border-b-background bg-background font-medium text-foreground`;
const cell = "border-b border-border px-3 py-4";

export function WorkflowPage({
  appId,
  workflow,
}: {
  readonly appId: AppId;
  readonly workflow: string;
}) {
  const { organization, slug: organizationSlug } = useOrganizationRoute();
  const { AppLink } = useDashboard();
  const atoms = useDashboardAtoms();
  usePreload(...workflowPageReads(organization, {}));
  useDocumentTitle(productTitle(workflow));
  const inventory = useQuery(atoms.inventory);
  const apps = Option.isSome(inventory.data) ? inventory.data.value.apps : [];
  const app = apps.find((item) => item.id === appId);
  const bindings = workflowBindings({
    organization,
    app: appId,
    version: app?.activeVersion ?? undefined,
  });
  const definitions = useQuery(bindings.workflows);
  const workflows = Option.isSome(definitions.data) ? definitions.data.value : [];
  const definition = workflows.find((item) => item.name === workflow);
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <header className="shrink-0 px-7 pb-7 pt-5 max-[740px]:px-4">
        <div className="mb-5 w-fit text-xs text-muted-foreground [&_a]:inline-flex [&_a]:min-h-7 [&_a]:items-center [&_a]:gap-2 [&_a:hover]:text-foreground">
          <Link
            to="/org/$organizationSlug/workflows"
            params={{ organizationSlug }}
            aria-label="Back to workflows"
          >
            <HugeiconsIcon icon={ArrowLeft02Icon} size={15} aria-hidden />
            Workflows
          </Link>
        </div>
        <div className="flex min-w-0 items-center gap-4 max-[740px]:gap-2.5">
          <WorkflowIcon large />
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight max-[740px]:text-lg">
              {workflow}
            </h1>
            {definition?.description && (
              <p className="mt-1 text-[13px] text-muted-foreground">{definition.description}</p>
            )}
          </div>
        </div>
      </header>
      <div className="shrink-0 border-b">
        <nav
          aria-label="Workflow navigation"
          className="-mb-px flex gap-1 overflow-x-auto px-7 max-[740px]:px-4"
        >
          <span className={current} aria-current="page">
            <HugeiconsIcon icon={GridViewIcon} size={16} strokeWidth={1.7} aria-hidden />
            Overview
          </span>
          {app &&
            (
              [
                { view: "source", label: "Source", icon: SourceCodeIcon },
                { view: "versions", label: "Versions", icon: PackageIcon },
                { view: "settings", label: "Settings", icon: Settings05Icon },
              ] as const
            ).map((section) => (
              <AppLink key={section.view} app={app.id} view={section.view} className={tab}>
                <HugeiconsIcon icon={section.icon} size={16} strokeWidth={1.7} aria-hidden />
                {section.label}
              </AppLink>
            ))}
        </nav>
      </div>
      <div className="min-h-0 min-w-0 flex-1 overflow-auto">
        <div className="flex max-w-245 flex-col gap-9 px-7 py-7 max-[740px]:px-4">
          <section aria-labelledby="workflow-apps" className="space-y-2.5">
            <h2 id="workflow-apps" className="text-lg font-semibold tracking-tight">
              Apps
            </h2>
            {app === undefined ? (
              <Skeleton className="h-28 w-full" />
            ) : (
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th scope="col" className="border-b border-border px-3 pb-3 font-normal">
                      App
                    </th>
                    <th scope="col" className="border-b border-border px-3 pb-3 font-normal">
                      Reached as
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {workflowApps(app, apps).map((item) => (
                    <tr key={item.id}>
                      <td className={cell}>
                        <AppLink
                          app={item.id}
                          className="flex min-w-0 items-center gap-3 font-medium hover:underline"
                        >
                          <AppIcon app={item} />
                          <span className="truncate">{item.name}</span>
                        </AppLink>
                      </td>
                      <td className={`${cell} text-muted-foreground`}>
                        {item.id === app.id ? (
                          "Its own app"
                        ) : (
                          <code className="font-mono text-xs">ctx.tools.{item.slug}</code>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
          <section aria-labelledby="workflow-runs" className="space-y-2.5">
            <h2 id="workflow-runs" className="text-lg font-semibold tracking-tight">
              Recent runs
            </h2>
            {app?.activeVersion === null ? (
              <EmptyStatePanel title="No version yet">
                Deploy this app to run its workflows.
              </EmptyStatePanel>
            ) : app === undefined || !Option.isSome(definitions.data) ? (
              <WorkflowRunsLoading />
            ) : definition === undefined ? (
              <EmptyStatePanel title="No such workflow">
                {app.name}’s active version doesn’t declare {workflow}.
              </EmptyStatePanel>
            ) : (
              <WorkflowRuns
                workflow={workflow}
                workflows={workflows}
                bindings={bindings}
                Failure={HostedFailure}
                start={(selected, onStarted) => (
                  <WorkflowStart
                    key={selected.name}
                    definition={selected}
                    start={bindings.start(selected.name)}
                    editable
                    onStarted={onStarted}
                    Failure={HostedFailure}
                  />
                )}
                runAction={(run, name, cursor) => (
                  <WorkflowTerminate
                    run={run}
                    terminate={bindings.terminate(run.id, name, cursor)}
                    editable
                    Failure={HostedFailure}
                  />
                )}
              />
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
