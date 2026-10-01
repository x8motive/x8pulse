export function OpeningSplash() {
  return (
    <div className="opening-splash" role="status" aria-label="Opening Pulse">
      <div className="opening-splash__content">
        <img className="opening-splash__logo" src="/icon-192.png" alt="Pulse" width="112" height="112" />
        <div className="opening-splash__progress" aria-hidden="true">
          <span className="opening-splash__light" />
        </div>
        <span className="opening-splash__caption">OPENING PULSE...</span>
      </div>
    </div>
  );
}