// Decorative scanlines and film grain overlay (pure CSS).
export default function HudFrame() {
  return (
    <div
      aria-hidden="true"
      className="hud pointer-events-none fixed inset-0 z-40"
    >
      <div className="hud-scan" />
      <div className="hud-noise" />
    </div>
  );
}
