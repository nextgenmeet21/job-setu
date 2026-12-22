/**
 * Clean neutral background behind the candidate portal using Job Setu's light
 * slate surface and subtle architectural grid without ambient color blobs.
 */
export function AmbientBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F5F7FA]"
    >
      <span className="grid-bg absolute inset-0 opacity-55" />
    </div>
  );
}
