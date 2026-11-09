// Sandbox entry for a look pass: renders only src/videos/<name>_<owner> (an isolated copy of the short).
// Copy to src/sandboxes/<n>/index.tsx and fix the import path. Render with:
//   PIXEL_ENTRY=src/sandboxes/<n>/index.tsx node scripts/pixel-stills.mjs out/<name>/<n>/x_ 0,75 0.5 PixelTest
import React from "react";
import { Composition, registerRoot } from "remotion";
import { PixelTest, PIXEL_TEST_FRAMES } from "../../videos/pixeltest/PixelTest";

const Root: React.FC = () => <Composition id="PixelTest" component={PixelTest} durationInFrames={PIXEL_TEST_FRAMES} fps={30} width={1080} height={1920} />;
registerRoot(Root);
