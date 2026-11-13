'use client';
import {useId} from 'react';
/** Original implementation of the soft spotlight treatment demonstrated by
 * Aceternity UI: https://ui.aceternity.com/components/spotlight
 * The upstream registry was unavailable; this is not copied upstream code.
 */
export function GardenSpotlight(){const id=useId();return <svg aria-hidden="true" className="garden-spotlight" viewBox="0 0 900 400" preserveAspectRatio="none"><defs><radialGradient id={id}><stop stopColor="#fffde1" stopOpacity=".7"/><stop offset="1" stopColor="#fffde1" stopOpacity="0"/></radialGradient></defs><ellipse cx="560" cy="150" rx="420" ry="210" fill={`url(#${id})`} transform="rotate(-20 560 150)"/></svg>;}
