import { createFileRoute } from "@tanstack/react-router";
import { WorkflowPage, workflowPageReads } from "@executor-js/hosted-web/pages/workflow";
import { parseAppParams } from "@executor-js/hosted-web/route-params";

export const Route = createFileRoute("/org/$organizationSlug/workflows/$appId/$workflow")({
  params: {
    parse: (params: { readonly appId: string; readonly workflow: string }) => ({
      ...parseAppParams(params),
      workflow: params.workflow,
    }),
  },
  staticData: { organizationReads: workflowPageReads },
  component: Page,
});

function Page() {
  const { appId, workflow } = Route.useParams();
  return <WorkflowPage appId={appId} workflow={workflow} />;
}
