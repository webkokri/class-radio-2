/* The animated-logo loading state (styles live in index.html so it also shows before the app loads). */
export default function LogoLoader({ inline = true, label = 'Loading' }) {
  return (
    <div className={`c-loader ${inline ? 'c-loader--inline' : ''}`} role="status" aria-live="polite" aria-busy="true">
      <div className="c-loader__logo">
        <span className="c-loader__ring" />
        <span className="c-loader__ring" />
        <img src="/images/classic-new-logo.png" alt="" width="84" height="84" />
      </div>
      <div className="c-loader__eq" aria-hidden="true"><i /><i /><i /><i /><i /></div>
      <div className="c-loader__label">{label}</div>
    </div>
  );
}
