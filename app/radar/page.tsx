'use client';
import dynamic from 'next/dynamic';
const Stage = dynamic(() => import('@/components/radar').then((m) => m.Stage), { ssr: false });
export default function P() { return <div className="fullstage"><h1 className="vh">Global radar</h1><Stage full /><p className="disc">Shows publicly reported intelligence. It does not detect intrusions, and marker positions are listed jurisdictions, not attack origins.</p></div>; }
