import { createFileRoute } from "@tanstack/react-router";
import { WorkflowsPage, workflowsPageReads } from "@executor-js/hosted-web/pages/workflows";

export const Route = createFileRoute("/org/$organizationSlug/workflows/")({
  staticData: { organizationReads: workflowsPageReads },
  component: WorkflowsPage,
});
