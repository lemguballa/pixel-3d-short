// Sandbox entry: cozy voxel interior look test (pixel-3d-short skill, templates/pixel/InteriorTest.tsx)
import React from "react";
import { Composition, registerRoot } from "remotion";
import { InteriorTest, INTERIOR_TEST_FRAMES } from "../../videos/pixeltest/InteriorTest";

const Root: React.FC = () => <Composition id="InteriorTest" component={InteriorTest} durationInFrames={INTERIOR_TEST_FRAMES} fps={30} width={1080} height={1080} />;
registerRoot(Root);
