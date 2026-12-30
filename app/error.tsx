'use client';
export default function Err({ reset }: { reset: () => void }) { return <div className="page"><header className="head"><div><h1>This section stopped working</h1><p>The rest of the app is still running.</p></div></header><button className="btn" onClick={reset}>Reload section</button></div>; }
