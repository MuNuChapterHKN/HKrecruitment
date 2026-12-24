export function isActiveAnalysisRequest(
  controller: AbortController,
  activeController: AbortController | null,
  requestIdentity: string,
  activeIdentity: string
): boolean {
  return (
    !controller.signal.aborted &&
    activeController === controller &&
    requestIdentity === activeIdentity
  );
}
