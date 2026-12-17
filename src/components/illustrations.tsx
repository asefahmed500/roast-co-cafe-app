/** Hand-drawn menu art ported from the reference sheet. */
import React from "react";
import Svg, { Ellipse, Path, Rect, Circle } from "react-native-svg";

const ART: Record<string, React.ReactNode> = {
  cup: (
    <>
      <Ellipse cx="50" cy="87" rx="40" ry="7" fill="#e3cfae" />
      <Path d="M72 42h6a9 9 0 010 18h-7" fill="none" stroke="#fffaf2" strokeWidth={6} strokeLinecap="round" />
      <Path d="M20 36h52v18c0 17-12 28-26 28S20 71 20 54z" fill="#fffaf2" />
      <Ellipse cx="46" cy="36" rx="26" ry="6" fill="#6b4129" />
      <Path d="M46 32c-4 0-6 2-6 4 0 3 6 5 6 5s6-2 6-5c0-2-2-4-6-4z" fill="#ecdcc2" />
      <Path d="M38 24c-4-5 4-8 0-13M52 24c-4-5 4-8 0-13" stroke="#c8873f" strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.75} />
    </>
  ),
  iced: (
    <>
      <Path d="M26 24h48l-6 62H32z" fill="#f6e9d3" />
      <Path d="M29 44h42l-3 42H32z" fill="#8a5a36" />
      <Path d="M29 44h42l-1.2 14H30.2z" fill="#ecdcc2" />
      <Rect x="35" y="28" width="15" height="15" rx="3" fill="#fff" opacity={0.75} />
      <Rect x="53" y="34" width="12" height="12" rx="3" fill="#fff" opacity={0.65} />
      <Path d="M62 8l-6 44" stroke="#c8873f" strokeWidth={5} strokeLinecap="round" />
    </>
  ),
  croi: (
    <>
      <Path d="M8 66c4-28 24-40 42-40s38 12 42 40c-8 10-20 8-27-3-4 7-11 7-15 0-7 11-19 13-27 3z" fill="#d9a05b" />
      <Path d="M34 38l8 26M50 30v34M66 38l-8 26" stroke="#b87c3c" strokeWidth={3.5} strokeLinecap="round" fill="none" />
    </>
  ),
  cake: (
    <>
      <Path d="M10 68h80v16a4 4 0 01-4 4H14a4 4 0 01-4-4z" fill="#c8873f" />
      <Path d="M10 52h80v16H10z" fill="#fffaf2" />
      <Path d="M10 38a4 4 0 014-4h72a4 4 0 014 4v14H10z" fill="#6b4129" />
      <Circle cx="50" cy="28" r="6.5" fill="#b5483a" />
    </>
  ),
  bean: (
    <>
      <Ellipse cx="50" cy="50" rx="24" ry="35" transform="rotate(30 50 50)" fill="#6b4129" />
      <Path d="M45 18c15 20-9 42 6 64" stroke="#2f1f17" strokeWidth={4.5} fill="none" strokeLinecap="round" transform="rotate(30 50 50)" />
    </>
  ),
};

export function Illustration({ name, size = 96 }: { name: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      {ART[name] ?? ART.cup}
    </Svg>
  );
}
